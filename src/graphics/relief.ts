/** Share of the full width and height the hall is drawn at, one step after the other */
const STEPS = [1, 0.87, 0.76, 0.67];
/** Longer than this, and a picture came later than sixty a second would have it (ms) */
const LATE = 17.4;
/** A stop longer than this is something else: a map being built, a window in the background */
const STOP = 90;
/** Late pictures until the card gets relief. A punctual one makes up for a twentieth of a late one. */
const PATIENCE = 10;
/** What a picture may take at the next larger size before that is dared again (ms) */
const ROOM = 13.5;
/** About a third of the card's time goes into things that do not depend on the size of the picture */
const FIXED = 0.35;
/** Seconds before a step up, doubled every time it turns out to have been too early */
const WAIT = 2.5;

/** How much longer a picture takes at size `to` than at size `from` */
const grows = (from: number, to: number): number => FIXED + (1 - FIXED) * (to / from) ** 2;

/**
 * Takes work off the graphics card when it cannot do sixty pictures a second any more: the hall is drawn a little
 * smaller, and `CinematicPass` brings it back to full size along the edges it finds, so that hardly anybody will see
 * it. As soon as there is room again it goes back to full size. The interface is never touched, and a change costs
 * nothing: only the size of the picture is another one, no shader and no material.
 */
export class Relief {
  /** 1 as long as the card keeps up */
  scale = 1;
  private step = 0;
  private late = 0;
  /** What a picture takes the card at the present size, as long as it has no time to rest */
  private cost = 0;
  /** Seconds since the last change, and how long to wait before the next step up */
  private since = 0;
  private wait = WAIT;
  /** The last step was one up */
  private risen = false;

  /** Once per picture. `busy`: the card was still at the last ones when this one was begun. True if `scale` has changed. */
  update(ms: number, busy: boolean): boolean {
    if (ms > STOP) return false;
    this.since += ms / 1000;
    if (busy) this.cost += (ms - this.cost) * (this.cost > 0 ? 0.08 : 1);
    else this.cost *= 0.98;
    this.late = Math.max(0, this.late + (busy && ms > LATE ? 1 : -1 / 20));
    if (this.late >= PATIENCE && this.step < STEPS.length - 1) {
      this.wait = this.risen && this.since < 8 ? Math.min(60, this.wait * 2) : WAIT;
      this.risen = false;
      return this.go(this.step + 1);
    }
    if (this.step === 0 || this.since < this.wait || this.late > 1) return false;
    if (this.cost * grows(this.scale, STEPS[this.step - 1]) > ROOM) return false;
    this.risen = true;
    return this.go(this.step - 1);
  }

  /** Full size again, whatever was before */
  reset(): boolean {
    return this.step > 0 && this.go(0);
  }

  private go(step: number): boolean {
    this.cost *= grows(this.scale, STEPS[step]);
    this.step = step;
    this.scale = STEPS[step];
    this.late = 0;
    this.since = 0;
    return true;
  }
}
