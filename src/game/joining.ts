import * as THREE from 'three';
import type { PlayerVisualRig } from '../entities/player';
import type { SectorTerrain } from '../world/terrain';
import { CHARACTER_MAP, type CharacterId } from './characters/roster';
import { type CineHost, type Cutscene, type Shot, clearSpot, says } from './cinematics';
import { FILM_TALK } from './filmTalk';

/**
 * Somebody new takes the watch: a short film after the first victory in a sector, on the map that has just been held.
 * They come walking across the deck to Patch, say who they are and what woke them, and Patch has something to say to it.
 * The words are in `FILM_TALK`, and who is in the picture follows from who speaks.
 */

export type Newcomer = Exclude<CharacterId, 'patch'>;

export interface JoinHost {
  cine: CineHost;
  terrain(): SectorTerrain;
  /** Near here, if there is room */
  near: THREE.Vector3;
  /** Nothing of this may stand in the way: what the player has built */
  built: Array<{ x: number; z: number }>;
  newcomer: PlayerVisualRig;
  patch: PlayerVisualRig;
  /** He has a gun in his hand, and no mop */
  armed: boolean;
  step(at: THREE.Vector3, left: boolean, weight: number): void;
  slam(at: THREE.Vector3): void;
}

/** How tall they are, how far from Patch they stop, and metres in a second */
const BODY: Record<Newcomer, { tall: number; gap: number; pace: number }> = {
  mags: { tall: 2.6, gap: 3.1, pace: 2.5 },
  oona: { tall: 1.75, gap: 2, pace: 2.6 },
  hunter: { tall: 2.2, gap: 2.3, pace: 2.9 },
};
const PATCH_TALL = 1.5;

interface Stage {
  /** Where they come from and where they stop */
  from: THREE.Vector3;
  at: THREE.Vector3;
  patch: THREE.Vector3;
  /** The way they walk, and to which side there is room for a camera */
  ahead: THREE.Vector3;
  side: THREE.Vector3;
}

const dir = new THREE.Vector3();
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

function sees(terrain: SectorTerrain, a: THREE.Vector3, b: THREE.Vector3): boolean {
  dir.subVectors(b, a);
  const d = dir.length();
  dir.divideScalar(d);
  return terrain.raycast(a.x, a.y, a.z, dir.x, dir.y, dir.z, d) === null && terrain.raycastProps(a.x, a.y, a.z, dir.x, dir.y, dir.z, d, true) === null;
}

/** A free lane on one deck, with room on one side of it */
function findStage(host: JoinHost, gap: number): Stage | null {
  const terrain = host.terrain();
  const free = (x: number, z: number, y: number, room: number): boolean => {
    if (!terrain.isWalkable(x, z) || terrain.edgeDistance(x, z) < 0.9 || terrain.wallDistance(x, z) < room) return false;
    const h = terrain.heightAt(x, z);
    return Math.abs(h - y) < 0.3 && terrain.propDistance(x, z, h, h + 2.4, room + 0.4) >= room && host.built.every((b) => Math.hypot(b.x - x, b.z - z) > room + 1);
  };
  const put = (x: number, z: number, up = 0): THREE.Vector3 => new THREE.Vector3(x, terrain.heightAt(x, z) + up, z);
  // First a long way with plenty of room, then whatever there is
  for (const [long, room] of [[8.5, 1.5], [6, 1.25], [4, 1]]) {
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996;
      const r = 2 + 34 * Math.sqrt(i / 260);
      const x = host.near.x + Math.cos(a) * r;
      const z = host.near.z + Math.sin(a) * r;
      if (!terrain.isWalkable(x, z)) continue;
      const y = terrain.heightAt(x, z);
      if (!free(x, z, y, room)) continue;
      for (let turn = 0; turn < 10; turn++) {
        const b = a + (turn * Math.PI) / 5;
        const [dx, dz] = [Math.sin(b), Math.cos(b)];
        let clear = true;
        for (let s = -gap; s <= long && clear; s += 0.7) clear = free(x - dx * s, z - dz * s, y, s < 0 ? 0.8 : room);
        if (!clear) continue;
        for (const way of [1, -1]) {
          const side = new THREE.Vector3(dz * way, 0, -dx * way);
          const eye = put(x, z, 1.5).addScaledVector(side, 3.6);
          const at = put(x, z);
          const patch = put(x + dx * gap, z + dz * gap);
          if (!sees(terrain, put(x, z, 1.5), eye) || !sees(terrain, put(patch.x, patch.z, 1.2), eye) || !sees(terrain, put(x - dx * long * 0.7, z - dz * long * 0.7, 1.5), eye)) continue;
          return { from: put(x - dx * long, z - dz * long), at, patch, ahead: new THREE.Vector3(dx, 0, dz), side };
        }
      }
    }
  }
  return null;
}

/** What the hunter does not wear yet */
const badge = (rig: PlayerVisualRig, on: boolean): void => rig.root.traverse((o) => void (o.name === 'badge' && (o.visible = on)));

/** With `strike`, which puts the newcomer back as they were. Null if there is no room for it anywhere near: then only the report says it */
export function joiningScene(host: JoinHost, who: Newcomer, onEnd: () => void): { scene: Cutscene; strike: () => void } | null {
  const def = CHARACTER_MAP[who];
  const { tall, gap, pace } = BODY[who];
  const stage = findStage(host, gap);
  if (!stage) return null;
  const { from, at, patch, ahead, side } = stage;
  const { cine, newcomer, patch: patchRig } = host;
  const terrain = host.terrain();
  const yaw = Math.atan2(ahead.x, ahead.z);
  const talk = FILM_TALK[who];
  const walk = from.distanceTo(at) / pace;

  let gone = 0;
  let clock = 0;
  let face = yaw;
  /** Whoever talks is looked at, and nods along a little */
  const play = (_k: number, _t: number, dt: number): void => {
    clock += dt;
    const far = from.distanceTo(at);
    const was = gone;
    // Slows down for the last steps
    gone = Math.min(far, gone + Math.min(pace, 0.35 + (far - gone) * 2.4) * dt);
    const moving = dt > 0 ? (gone - was) / dt / 13.8 : 0;
    const pos = newcomer.root.position.copy(from).addScaledVector(ahead, gone);
    pos.y = terrain.heightAt(pos.x, pos.z);
    face += wrap(yaw - face) * Math.min(1, dt * 5);
    newcomer.root.rotation.set(0, face, 0);
    newcomer.updateAnim(clock, dt, moving, false, tall > 2.4 ? -0.1 : 0, true, 0);
    patchRig.root.position.copy(patch);
    patchRig.root.rotation.set(0, yaw + Math.PI, 0);
    patchRig.updateAnim(clock + 3, dt, 0, false, (tall - PATCH_TALL) * 0.22, true, 0);
  };
  const spot = (base: THREE.Vector3, along: number, aside: number, up: number): THREE.Vector3 => base.clone().addScaledVector(ahead, along).addScaledVector(side, aside).add(new THREE.Vector3(0, up, 0));
  /** From one place to another, and never with something in between */
  const move = (subject: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, look: THREE.Vector3, fov: number): Shot['cam'] => {
    const [p, q] = [clearSpot(terrain, subject, a), clearSpot(terrain, subject, b)];
    return (k) => ({ pos: p.clone().lerp(q, k * k * (3 - 2 * k)), look, fov });
  };
  const faceOf = spot(at, 0, 0, tall * 0.82);
  const faceOfPatch = spot(patch, 0, 0, PATCH_TALL * 0.78);
  const middle = at.clone().lerp(patch, 0.45).add(new THREE.Vector3(0, tall * 0.5, 0));

  let turn = 0;
  const shots: Shot[] = talk.map((line, i): Shot => {
    const [speaker] = line;
    const last = i === talk.length - 1;
    let cam: Shot['cam'];
    // Both forks down, so both of them have to be in the picture
    if (speaker === who && !(last && who === 'mags')) {
      // Now from this side, now from that, and always a little nearer
      const near = tall * (0.62 + 0.14 * (turn++ % 2));
      const aside = near * (turn % 2 ? 0.75 : 0.35);
      cam = move(faceOf, spot(faceOf, near * 1.15, aside, -tall * 0.05), spot(faceOf, near, aside * 0.8, 0), faceOf, 42);
    } else if (speaker === 'patch') cam = move(faceOfPatch, spot(faceOfPatch, -1.75, 0.95, 0.12), spot(faceOfPatch, -1.5, 0.75, 0.06), faceOfPatch, 40);
    else cam = move(middle, spot(middle, -0.4, 3.7, 0.3), spot(middle, 0.3, 3.3, 0.1), middle, 46);
    return {
      dur: 2.4 + line[1].length * 0.045,
      cam,
      tick: play,
      caption: says(line),
      fadeOut: last ? 0.8 : 0,
      enter: () => {
        newcomer.setMood?.(speaker === who ? 'combat' : 'idle');
        patchRig.setMood?.(line[2] ?? 'idle');
        if (line[2] === 'happy') patchRig.triggerHappyBounce?.();
        // Points a gun at a stranger until he is told not to
        if (host.armed && (who !== 'hunter' || i === 0)) patchRig.putAway();
        if (last) badge(newcomer, true);
        if (last && who === 'mags') {
          newcomer.playAct?.('slam', 0.6);
          host.slam(at);
        } else if (last) newcomer.triggerHappyBounce?.();
      },
    };
  });
  const low = spot(at, gap * 0.35, 1.5, 0.45);
  const { onFootPlant } = newcomer;
  const strike = (): void => {
    newcomer.onFootPlant = onFootPlant;
    badge(newcomer, true);
  };
  const scene: Cutscene = {
    id: `joins_${who}`,
    talk: `film_${who}`,
    simScale: 1,
    skippable: true,
    shots: [
      {
        dur: Math.max(4.6, walk + 1.4),
        fadeIn: 0.9,
        enter: () => {
          cine.setFade(1);
          cine.sting(who === 'mags' ? 'boom' : 'rumble');
          newcomer.root.visible = patchRig.root.visible = true;
          newcomer.setWeapon(def.weapon);
          newcomer.setMood?.('combat');
          newcomer.onFootPlant = (p, left, weight) => host.step(p, left, weight);
          badge(newcomer, false);
          if (host.armed && who === 'hunter') patchRig.setMood?.('combat');
        },
        tick: play,
        cam: (k) => ({ pos: low.clone().addScaledVector(side, k * 0.5), look: newcomer.root.position.clone().add(new THREE.Vector3(0, tall * (0.35 + 0.27 * k), 0)), fov: 50 }),
        caption: { kind: 'place', kicker: 'Joins the watch', title: def.name, lines: [def.job], color: def.color },
      },
      ...shots,
    ],
    onEnd,
  };
  return { scene, strike };
}
