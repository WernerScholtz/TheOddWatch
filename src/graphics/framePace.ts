/** Pictures the graphics card may have in hand when the next one is begun */
const IN_HAND = 1;
/** Milliseconds after which a picture counts as done, whatever the driver says */
const LOST = 250;

/**
 * Keeps the game from running ahead of the graphics card. On a screen that asks for more pictures than the card can
 * draw, the browser takes in as many as fit into its list of commands, nine or so, and then makes everybody wait until
 * they are all done: nine quick pictures and a stop of a tenth of a second. Here the game waits a little before every
 * picture instead, until the card has got through with the one before the last. So they come as evenly as it can draw
 * them, and show what the player did a moment ago and not a tenth of a second ago. A card that keeps up never notices.
 */
export class FramePace {
  /** For measurements: as many as the browser takes */
  public off = false;
  private readonly hand: Array<{ sync: WebGLSync; since: number }> = [];

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** Before a picture is begun. True if the card was still busy with the last ones */
  catchUp(): boolean {
    const { gl, hand } = this;
    const now = performance.now();
    while (hand.length > 0 && (now - hand[0].since > LOST || gl.getSyncParameter(hand[0].sync, gl.SYNC_STATUS) === gl.SIGNALED)) gl.deleteSync(hand.shift()!.sync);
    // Any question will do that only the process in front of the card can answer: it takes no new ones while two
    // pictures are under way
    if (this.off || hand.length <= IN_HAND) return false;
    gl.getError();
    return true;
  }

  /** Once a picture has been handed over */
  drawn(): void {
    const { gl } = this;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) this.hand.push({ sync, since: performance.now() });
    // Off to the card with it now, and not when the list of commands is full
    gl.flush();
  }
}
