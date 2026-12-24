/** The last pictures from the souvenir camera, small. Patch hangs them up over the charging nook of every map. */

const STORE = 'odd-watch-album';
const KEEP = 5;
const W = 384;
const H = 288;

interface Picture {
  src: string;
  caption: string;
}

const pictures: Array<Picture & { image: HTMLImageElement }> = [];

function hang(p: Picture): Promise<void> {
  const image = new Image();
  image.src = p.src;
  pictures.unshift({ src: p.src, caption: p.caption, image });
  pictures.length = Math.min(KEEP, pictures.length);
  return image.decode().catch(() => undefined);
}

/** Before the first map is built: a picture that is still being decoded is a white one */
export async function openAlbum(): Promise<void> {
  try {
    const kept = JSON.parse(localStorage.getItem(STORE) ?? '[]') as Picture[];
    await Promise.all([...kept].reverse().filter((p) => typeof p?.src === 'string' && p.src.startsWith('data:image/')).map(hang));
  } catch {
    // No album, or one that cannot be read
  }
}

/** The middle of a picture, small enough to be kept. It hangs there from the next map on. */
export function keepPicture(from: HTMLCanvasElement, caption: string): void {
  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const k = Math.max(W / from.width, H / from.height);
  const g = small.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, (W - from.width * k) / 2, (H - from.height * k) / 2, from.width * k, from.height * k);
  void hang({ src: small.toDataURL('image/jpeg', 0.82), caption });
  try {
    localStorage.setItem(STORE, JSON.stringify(pictures.map(({ src, caption: c }) => ({ src, caption: c }))));
  } catch {
    // Full: it hangs until the game is closed
  }
}

/** Newest first */
export const pictureAt = (i: number): { image: HTMLImageElement; caption: string } | undefined => pictures[i];
