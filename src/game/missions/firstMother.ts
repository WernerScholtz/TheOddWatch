import type { WalkingId } from '../../types';
import type { AlienEntity } from '../combatTypes';
import type { MissionHost } from './host';
import { Growth } from './growths';

/** The First Mother. She cannot be killed, only made to hold still. */
export class FirstMother extends Growth {
  calm = false;

  constructor(
    host: MissionHost,
    a: AlienEntity,
    private readonly bear: (species: WalkingId, x: number, z: number) => AlienEntity | null
  ) {
    super(host, a);
    a.aimAt = 7;
  }

  get worth(): number {
    return this.calm ? 0 : 1;
  }

  /** Enough: she lies down. False, because nobody dies here. */
  kneel(): boolean {
    this.calm = true;
    return false;
  }

  protected live(): void {
    if (this.bear === undefined) this.calm = true;
  }
}
