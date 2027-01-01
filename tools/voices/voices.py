# /// script
# requires-python = "==3.12.*"
# dependencies = ["mlx-audio==0.6.13", "mlx==0.33.0", "transformers==5.27.1", "numpy", "soundfile", "scipy"]
# ///
"""
Records the voices of the game. How to work with it is in planning/voices.md. Needs a Mac with Apple silicon, uv, node
and ffmpeg; the models (about 7 GB) are fetched into ~/.cache/huggingface the first time.

  uv run tools/voices/voices.py make                 every line that has no recording yet, and throws away what nobody says any more
  uv run tools/voices/voices.py status               what is missing, what is left over, what the check was not sure about
  uv run tools/voices/voices.py find lost property   lines with these words in them, their keys and where they are said
  uv run tools/voices/voices.py redo <key or words>  another take of what is found; --say "spelt as it sounds", --seed 5, --slow 0.95
  uv run tools/voices/voices.py mix [patch]          the same takes again with the "fx" of cast.json, nothing is spoken anew
  uv run tools/voices/voices.py audition <who> [n]   n new voices from the description in cast.json, to choose from
  uv run tools/voices/voices.py choose <who> <n>     makes one of them the voice; every line of theirs is recorded again
"""

import argparse
import difflib
import json
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "public/voices"
INDEX = ROOT / "src/audio/voiceIndex.json"
SCRIPT = HERE / "script.json"
CACHE = ROOT / "node_modules/.cache/voices"
SPEAK = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-bf16"
DESIGN = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-bf16"
LISTEN = "mlx-community/whisper-large-v3-turbo-asr-fp16"
RATE = 24000
FIRST_SEED = 11
TAKES = 5
# From here on the check believes that every word was said
SURE = 0.955

cast = json.loads((HERE / "cast.json").read_text())
direction = json.loads((HERE / "direction.json").read_text())


def dump(path: Path, data, by_name=True) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False, sort_keys=by_name) + "\n")


def spoken_lines() -> dict[str, dict]:
    js = CACHE / "lines.cjs"
    js.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["npx", "esbuild", "tools/voices/lines.ts", "--bundle", "--platform=node", "--external:typescript", f"--outfile={js}", "--log-level=error"], cwd=ROOT, check=True)
    out = subprocess.run(["node", str(js)], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return {line["key"]: line for line in json.loads(out)}


def script() -> dict[str, dict]:
    return json.loads(SCRIPT.read_text()) if SCRIPT.exists() else {}


def mp3(key: str) -> Path:
    return OUT / f"{key}.mp3"


def raw(key: str) -> Path:
    """The take as it was spoken, so that `mix` can treat it again. Not in git"""
    return CACHE / "takes" / f"{key}.flac"


# ------------------------------------------------------------------ what was said

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def number(n: int) -> str:
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10 - 2] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000:
        return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " and " + number(n % 100))
    return number(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + number(n % 1000))


def heard_as(text: str) -> str:
    """Two ways to write the same words come out alike"""
    s = text.lower().replace("\u2019", "'").replace("-", " ")
    s = re.sub(r"(\d),(\d{3})", r"\1\2", s)
    s = re.sub(r"\d+", lambda m: number(int(m.group())), s)
    for a, b in (("won't", "will not"), ("can't", "can not"), ("cannot", "can not"), ("n't", " not"), ("'re", " are"), ("'ll", " will"), ("'ve", " have"), ("'m", " am"), ("'d", " would"), ("i'd", "i would"), ("okay", "ok")):
        s = s.replace(a, b)
    s = re.sub(r"\b(it|he|she|that|there|what|who|where|here|somebody|everybody|nobody|something|one|soup|dock|meter)'s\b", r"\1 is", s)
    for a, b in (("grey", "gray"), ("colour", "color"), ("favourite", "favorite"), ("neighbour", "neighbor"), ("armour", "armor"), ("metre", "meter"), ("honour", "honor"), ("harbour", "harbor"), ("programme", "program"), ("tonnes", "tons"), (" and ", " ")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z]", "", s)


def alike(said: str, heard: str) -> float:
    return difflib.SequenceMatcher(None, heard_as(said), heard_as(heard), autojunk=False).ratio()


def to_say(line: dict) -> str:
    said = direction["lines"].get(line["key"], {}).get("say") or line["text"]
    for a, b in direction["respell"].items():
        said = said.replace(a, b)
    return said


# ------------------------------------------------------------------ sound


def tidy(a, who: str):
    """No silence before and after, and no pause that sounds as if the radio had gone"""
    import numpy as np

    step = int(RATE * 0.02)
    n = len(a) // step
    if n < 5:
        return a
    level = np.sqrt((a[: n * step].reshape(n, step) ** 2).mean(axis=1))
    loud = level > max(0.004, level.max() * 0.02)
    first, last = int(np.argmax(loud)), n - 1 - int(np.argmax(loud[::-1]))
    longest = int((1.15 if who == "hunter" else 0.8) / 0.02)
    keep, quiet = [], 0
    for i in range(max(0, first - 2), min(n, last + 5)):
        quiet = 0 if loud[i] else quiet + 1
        if quiet <= longest:
            keep.append(a[i * step : (i + 1) * step])
    out = np.concatenate(keep)
    fade = min(len(out), int(RATE * 0.03))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def level_of(a) -> float:
    """Loudness of the words alone"""
    import numpy as np

    step = int(RATE * 0.05)
    n = max(1, len(a) // step)
    e = np.sqrt((a[: n * step].reshape(n, step) ** 2).mean(axis=1)) if len(a) >= step else np.abs(a[:1])
    return float(np.sqrt((e[e > e.max() * 0.12] ** 2).mean()))


def fx_for(who: str, key: str | None = None, profile: str | None = None) -> str:
    """Picks the ffmpeg filter for a line: recordings share the room filter so Mags and Oona keep their radio elsewhere"""
    if profile and profile in direction.get("fx", {}):
        return direction["fx"][profile]
    if key and "/reel_" in key and "reel" in direction.get("fx", {}):
        return direction["fx"]["reel"]
    return cast[who]["fx"]


def mixed(a, who: str, tempo: float, key: str | None = None, profile: str | None = None):
    """The radio or room of whoever talks, and everybody equally loud"""
    import numpy as np

    fx = fx_for(who, key, profile) + (f",atempo={tempo}" if tempo != 1 else "") + ",apad=pad_dur=0.16"
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", fx, "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-"], input=a.astype(np.float32).tobytes(), capture_output=True, check=True)
    b = np.frombuffer(p.stdout, dtype=np.float32).copy()
    b *= 0.13 / max(1e-4, level_of(b))
    knee = 0.72
    over = np.abs(b) > knee
    b[over] = np.sign(b[over]) * (knee + (0.95 - knee) * np.tanh((np.abs(b[over]) - knee) / (0.95 - knee)))
    return b


def write(key: str, a, who: str, tempo: float, profile: str | None = None) -> float:
    import numpy as np

    b = mixed(a, who, tempo, key=key, profile=profile)
    mp3(key).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "40k", "-map_metadata", "-1", str(mp3(key))], input=b.astype(np.float32).tobytes(), check=True)
    return round(len(b) / RATE, 2)


def pitch(a) -> float:
    import numpy as np

    w, got = int(0.04 * RATE), []
    for i in range(0, len(a) - 2 * w, w):
        x = a[i : i + 2 * w]
        if np.sqrt((x**2).mean()) < 0.02:
            continue
        x = x - x.mean()
        c = np.correlate(x, x, "full")[len(x) - 1 :]
        lo, hi = RATE // 400, RATE // 60
        k = lo + int(c[lo:hi].argmax())
        if c[k] > 0.5 * c[0]:
            got.append(RATE / k)
    return float(np.median(got)) if got else 0.0


class Studio:
    def __init__(self) -> None:
        import mlx.core as mx
        import soundfile as sf
        from mlx_audio.stt.utils import load_model as ears
        from mlx_audio.tts.utils import load_model as mouth

        self.mx, self.sf = mx, sf
        self.mouth, self.ears = mouth(SPEAK), ears(LISTEN)
        self.pitch = {}
        for who in cast:
            a, _ = sf.read(HERE / f"ref/{who}.flac", dtype="float32")
            self.pitch[who] = pitch(a)

    def speak(self, who: str, text: str, seed: int):
        import numpy as np

        self.mx.random.seed(seed)
        parts = self.mouth.generate(text=text, ref_audio=str(HERE / f"ref/{who}.flac"), ref_text=cast[who]["says"], lang_code="english")
        a = np.concatenate([np.array(p.audio, dtype=np.float32).reshape(-1) for p in parts])
        self.mx.clear_cache()
        return tidy(a, who)

    def judge(self, line: dict, said: str, a) -> tuple[float, str]:
        """0 to 1: the right words, in the right voice, in a sensible time"""
        tmp = CACHE / "judge.wav"
        self.sf.write(tmp, a, RATE)
        heard = self.ears.generate(str(tmp), language="en").text.strip()
        # Whatever is spelt as it sounds may be heard either way
        mark = max(alike(line["text"], heard), alike(said, heard))
        seconds, chars = len(a) / RATE, len(line["text"])
        if not chars * 0.03 + 0.1 < seconds < chars * 0.125 + 2.2:
            mark -= 0.2
        f, own = pitch(a), self.pitch[line["speaker"]]
        if f and own and not 0.72 < f / own < 1.4:
            mark -= 0.1
        return round(mark, 3), heard

    def record(self, line: dict, seeds: list[int]) -> dict:
        said, who = to_say(line), line["speaker"]
        best = None
        for seed in seeds:
            a = self.speak(who, said, seed)
            mark, heard = self.judge(line, said, a)
            if best is None or mark > best["mark"]:
                best = {"mark": mark, "heard": heard, "seed": seed, "a": a}
            if mark >= SURE:
                break
        raw(line["key"]).parent.mkdir(parents=True, exist_ok=True)
        a = best.pop("a")
        self.sf.write(raw(line["key"]), a, RATE)
        tempo = direction["lines"].get(line["key"], {}).get("slow", 1)
        entry = {"text": line["text"], "where": line["where"], "seconds": write(line["key"], a, who, tempo), "seed": best["seed"], "mark": best["mark"]}
        if best["mark"] < SURE:
            entry["heard"] = best["heard"]
        return entry


# ------------------------------------------------------------------ commands


def save(book: dict, lines: dict, ready=True) -> None:
    """The record of all takes, and what the game reads: which there are, and for how long. A game that is open loads itself again whenever that changes, so only when all are `ready`"""
    for key, e in book.items():
        if key in lines:
            e["where"] = lines[key]["where"]
    # In the order they are said, so that the listening page can play a talk from beginning to end
    said = [k for k in lines if k in book] + sorted(k for k in book if k not in lines)
    dump(SCRIPT, {k: dict(sorted(book[k].items())) for k in said}, by_name=False)
    if ready:
        INDEX.write_text(json.dumps({k: book[k]["seconds"] for k in sorted(book) if mp3(k).exists()}, separators=(",", ":")).replace(",", ",\n") + "\n")


def record_all(todo: list[dict], book: dict, lines: dict, seeds=None) -> None:
    if not todo:
        print("Nothing to record")
        return save(book, lines)
    studio, began, spoken = Studio(), time.time(), 0.0
    todo = sorted(todo, key=lambda l: l["speaker"])
    for i, line in enumerate(todo, 1):
        own = direction["lines"].get(line["key"], {}).get("seed")
        e = studio.record(line, seeds or ([own] if own else list(range(FIRST_SEED, FIRST_SEED + TAKES))))
        book[line["key"]] = e
        spoken += e["seconds"]
        left = (time.time() - began) / i * (len(todo) - i)
        print(f"{i}/{len(todo)} {'ok  ' if e['mark'] >= SURE else 'HEAR'} {e['mark']:.2f} {e['seconds']:5.1f}s {line['key']}  {line['text'][:70]}" + (f"  | {e['heard']}" if "heard" in e else "") + f"  ({left / 60:.0f} min left)", flush=True)
        if i % 10 == 0:
            save(book, lines, ready=False)
    save(book, lines)
    print(f"{spoken / 60:.1f} minutes of talk in {(time.time() - began) / 60:.1f} minutes")


def leave(book: dict, lines: dict) -> int:
    gone = [k for k in book if k not in lines]
    for k in gone:
        del book[k]
        mp3(k).unlink(missing_ok=True)
        raw(k).unlink(missing_ok=True)
    for f in OUT.glob("*/*.mp3"):
        if f"{f.parent.name}/{f.stem}" not in lines:
            f.unlink()
    stale = [k for k in direction["lines"] if k not in lines]
    for k in stale:
        del direction["lines"][k]
    if stale:
        dump(HERE / "direction.json", direction)
    return len(gone)


def find(lines: dict, words: list[str]) -> list[dict]:
    if len(words) == 1 and words[0] in lines:
        return [lines[words[0]]]
    many = [w for w in words if w in lines]
    if many and len(many) == len(words):
        return [lines[w] for w in many]
    want = " ".join(words).lower()
    return [l for l in lines.values() if want in l["text"].lower() or want == l["key"] or want in l["where"]]


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["make", "status", "find", "redo", "mix", "audition", "choose"])
    p.add_argument("words", nargs="*")
    p.add_argument("--say")
    p.add_argument("--seed", type=int)
    p.add_argument("--slow", type=float)
    p.add_argument("--only", help="make: just this speaker")
    o = p.parse_args()

    if o.command == "audition":
        return audition(o.words[0], int(o.words[1]) if len(o.words) > 1 else 3)

    lines, book = spoken_lines(), script()
    missing = [l for k, l in lines.items() if k not in book or not mp3(k).exists()]

    if o.command == "make":
        gone = leave(book, lines)
        print(f"{len(lines)} lines, {len(missing)} without a recording, {gone} thrown away")
        record_all([l for l in missing if not o.only or l["speaker"] == o.only], book, lines)
    elif o.command == "status":
        unsure = {k: e for k, e in book.items() if e["mark"] < SURE and k in lines}
        print(f"{len(lines)} lines, {len(missing)} without a recording, {len([k for k in book if k not in lines])} left over, {len(unsure)} unsure")
        print(f"{sum(e['seconds'] for e in book.values()) / 60:.1f} minutes, {sum(f.stat().st_size for f in OUT.glob('*/*.mp3')) / 1e6:.1f} MB")
        for l in missing[:40]:
            print("missing", l["key"], l["text"][:90])
        for k, e in sorted(unsure.items(), key=lambda x: x[1]["mark"]):
            print(f"unsure {e['mark']:.2f} {k}\n   said  {e['text']}\n   heard {e.get('heard')}")
    elif o.command == "find":
        for l in find(lines, o.words):
            e = book.get(l["key"])
            print(f"{l['key']}  {l['text']}\n   {', '.join(l['where'])}  " + (f"{e['seconds']} s, seed {e['seed']}" if e else "no recording"))
    elif o.command == "redo":
        found = find(lines, o.words)
        if not found:
            sys.exit("Nobody says that")
        if (o.say or o.seed) and len(found) > 1:
            sys.exit(f"{len(found)} lines have that in them. Say which one")
        if len(found) > 12:
            sys.exit(f"{len(found)} lines have that in them. Be more precise, or remove their files and run make")
        for l in found:
            d = direction["lines"].setdefault(l["key"], {})
            last = book.get(l["key"], {}).get("seed", FIRST_SEED - 1)
            if o.say:
                d["say"] = o.say
            if o.slow:
                d["slow"] = o.slow
            seeds = [o.seed] if o.seed else list(range(last + 1, last + 1 + TAKES))
            record_all([l], book, lines, seeds)
            # Kept, so that the same take comes out if everything is ever made anew
            d["seed"] = book[l["key"]]["seed"]
            d["text"] = l["text"]
            dump(HERE / "direction.json", direction)
    elif o.command == "mix":
        import soundfile as sf

        for k, e in book.items():
            who = k.split("/")[0]
            if o.words and who not in o.words:
                continue
            if not raw(k).exists():
                print("no take left of", k, "(it has to be made anew)")
                continue
            e["seconds"] = write(k, sf.read(raw(k), dtype="float32")[0], who, direction["lines"].get(k, {}).get("slow", 1))
        save(book, lines)
    elif o.command == "choose":
        who, n = o.words
        a = CACHE / f"audition/{who}_{n}.flac"
        (HERE / f"ref/{who}.flac").write_bytes(a.read_bytes())
        cast[who]["seed"] = int(n)
        (HERE / "cast.json").write_text(json.dumps(cast, indent=2, ensure_ascii=False) + "\n")
        for k in [k for k in book if k.startswith(f"{who}/")]:
            del book[k]
            mp3(k).unlink(missing_ok=True)
        for k in [k for k in direction["lines"] if k.startswith(f"{who}/")]:
            direction["lines"][k].pop("seed", None)
        dump(HERE / "direction.json", direction)
        save(book, lines)
        print(f"{who} has a new voice. Now run make")


def audition(who: str, n: int) -> None:
    import numpy as np
    import soundfile as sf
    import mlx.core as mx
    from mlx_audio.tts.utils import load_model

    model = load_model(DESIGN)
    (CACHE / "audition").mkdir(parents=True, exist_ok=True)
    first = cast[who]["seed"] + 1
    for seed in range(first, first + n):
        mx.random.seed(seed)
        got = list(model.generate_voice_design(text=cast[who]["says"], language="English", instruct=cast[who]["voice"]))
        a = np.concatenate([np.array(x.audio, dtype=np.float32).reshape(-1) for x in got])
        f = CACHE / f"audition/{who}_{seed}.flac"
        sf.write(f, a, RATE)
        print(f"{seed}: {f} ({len(a) / RATE:.1f} s, {pitch(a):.0f} Hz)", flush=True)


if __name__ == "__main__":
    main()
