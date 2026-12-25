/** Chrome says no for this long after somebody freed the mouse with Escape */
const AFTER_ESCAPE_MS = 1300;
/** After this many refusals in a row the page may not have the mouse at all, and only a click asks again */
const GIVE_UP = 8;

/**
 * The mouse while somebody is played: out of sight, and held, so that turning never ends at the edge of the screen.
 * Browsers give it out only right after a key or a click, so it is asked for again whenever there has been one. Until
 * then it is at least never seen: that much needs nobody's leave.
 */
export class MouseHold {
  /** Out of sight: nothing on the screen can be pointed at */
  public away = false;
  /** Escape is still down. A mouse taken now is taken back by the browser for that same press */
  public escapeDown = false;
  private asked = false;
  private askAgainAt = 0;
  private refused = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  public get held(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Called in every picture. `away`: there is nothing to point at. `hold`: it is to be held as well */
  public tend(away: boolean, hold: boolean): void {
    // In a window that is not in front it belongs to somebody else
    const here = document.hasFocus();
    if (this.away !== (away && here)) {
      this.away = away && here;
      document.body.classList.toggle('mouse-away', this.away);
    }
    if (!hold || !here) {
      this.asked = false;
      this.refused = 0;
      return;
    }
    if (this.held) {
      this.refused = 0;
      return;
    }
    if (this.escapeDown) return;
    // Once without being touched, which is enough when the game itself let go of it, and then after every key or click
    const touched = navigator.userActivation?.isActive === true && this.refused < GIVE_UP;
    if (!this.asked || (touched && performance.now() >= this.askAgainAt)) this.ask();
  }

  public ask(): void {
    this.asked = true;
    this.askAgainAt = performance.now() + 400;
    try {
      const answer = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      answer?.catch((e: unknown) => {
        this.refused++;
        // Not touched yet: the next key will do. Anything else takes a moment
        const untouched = e instanceof DOMException && e.name === 'NotAllowedError';
        this.askAgainAt = performance.now() + (untouched ? 100 : AFTER_ESCAPE_MS);
      });
    } catch {
      // Embedded browsers may not have it: turning works without
    }
  }
}
