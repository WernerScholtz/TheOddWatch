import type { SectorDef } from '../game/sectors';
import type { SectorDungeonVisuals } from './sectorDungeon';
import { clearShelves } from './stage/model';
import { type Steps, atOnce } from './steps';
import type { Obstacle } from './terrain';

/** Milliseconds of every picture that go into the next map: a menu that nobody touches may run slowly */
const AT_REST = 30;
const IN_USE = 9;
/** So long after the mouse has moved or a key was pressed (ms) */
const RESTS_AFTER = 250;

/** A finished map that nobody has moved into yet */
export interface RaisedMap {
  dungeon: SectorDungeonVisuals;
  /** What stands in the way on it. The ground learns of it only now: until then another game may stand on it */
  furniture: Obstacle[];
}

/**
 * The map that is chosen on the deck plan is built while the player still looks at it, a little in every picture, so
 * that "Deploy" finds it ready. Whoever is quicker than that waits for the rest of it only. One map at a time: another
 * choice throws away what has been done.
 */
export class BuildAhead {
  private key = '';
  private work: Steps<RaisedMap> | null = null;
  private done: RaisedMap | null = null;
  private stirred = 0;

  constructor(private readonly build: (map: SectorDef) => Steps<RaisedMap>) {
    const stir = (): void => void (this.stirred = performance.now());
    for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown']) window.addEventListener(type, stir, { capture: true, passive: true });
  }

  /** Goes on with a map. `key` says all that it is built from: when that changes it is begun anew */
  goOn(map: SectorDef, key: string): void {
    if (this.key !== key) {
      this.drop();
      this.key = key;
      this.work = this.build(map);
      return;
    }
    if (!this.work) return;
    const until = performance.now() + (performance.now() - this.stirred > RESTS_AFTER ? AT_REST : IN_USE);
    do {
      const step = this.work.next();
      if (!step.done) continue;
      this.done = step.value;
      this.work = null;
      return;
    } while (performance.now() < until);
  }

  /** The finished map, whatever there was of it before */
  take(map: SectorDef, key: string): RaisedMap {
    if (this.key !== key) this.drop();
    const raised = this.done ?? atOnce(this.work ?? this.build(map));
    this.key = '';
    this.work = this.done = null;
    return raised;
  }

  /** Nobody is going there after all */
  drop(): void {
    if (this.key === '') return;
    this.key = '';
    this.done?.dungeon.dispose();
    // Lets it put back what it had begun to change
    this.work?.return(undefined as never);
    this.work = this.done = null;
    clearShelves();
  }
}
