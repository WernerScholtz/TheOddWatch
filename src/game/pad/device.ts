/**
 * The controller itself: reads whichever pad was touched last, tells presses from held buttons, and shakes it.
 * Buttons are named by where they sit (the Xbox names), whatever is printed on them.
 */
export type PadButton =
  | 'a' | 'b' | 'x' | 'y'
  | 'lb' | 'rb' | 'lt' | 'rt'
  | 'view' | 'menu' | 'ls' | 'rs'
  | 'up' | 'down' | 'left' | 'right';

export type PadBrand = 'xbox' | 'playstation' | 'nintendo';

/** In the order of the "standard" mapping of the Gamepad API */
const ORDER: PadButton[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'];

/** A trigger counts as pulled from here, and as let go a little further back */
const PULLED = 0.35;
const RELEASED = 0.2;
/** Sticks rarely come to rest in the very middle */
const DEAD = 0.14;
const FULL = 0.96;

export interface Stick {
  x: number;
  y: number;
}

interface Held {
  down: boolean;
  /** Seconds it has been down */
  time: number;
  pressed: boolean;
  /** Let go this frame; `time` still says how long it was held */
  released: boolean;
  /** Goes on by itself while it is held, for menus */
  repeats: boolean;
}

/** The dead middle is taken out of the length, not of each axis, or diagonals would snap to the cross */
function rest(x: number, y: number, out: Stick): Stick {
  const l = Math.hypot(x, y);
  const k = l < DEAD ? 0 : Math.min(1, (l - DEAD) / (FULL - DEAD)) / l;
  out.x = x * k;
  out.y = y * k;
  return out;
}

export function brandOf(id: string): PadBrand {
  if (/054c|dualsense|dualshock|playstation|wireless controller/i.test(id) && !/xbox/i.test(id)) return 'playstation';
  if (/057e|nintendo|switch|joy-?con|pro controller/i.test(id)) return 'nintendo';
  return 'xbox';
}

export class PadDevice {
  readonly move: Stick = { x: 0, y: 0 };
  readonly look: Stick = { x: 0, y: 0 };
  brand: PadBrand = 'xbox';
  /** Something on it was moved or pressed this frame */
  touched = false;
  /** A button went down this frame */
  struck = false;
  private index = -1;
  private readonly keys = Object.fromEntries(ORDER.map((b) => [b, { down: false, time: 0, pressed: false, released: false, repeats: false }])) as Record<PadButton, Held>;
  private readonly pull = { lt: 0, rt: 0 };
  private rumbleUntil = 0;
  private rumbleForce = 0;

  /** False when there is no pad */
  read(dt: number): boolean {
    this.touched = this.struck = false;
    const pad = this.pick();
    if (!pad) {
      this.letGo();
      return false;
    }
    rest(pad.axes[0] ?? 0, pad.axes[1] ?? 0, this.move);
    rest(pad.axes[2] ?? 0, pad.axes[3] ?? 0, this.look);
    this.pull.lt = pad.buttons[6]?.value ?? 0;
    this.pull.rt = pad.buttons[7]?.value ?? 0;
    this.touched = Math.hypot(this.move.x, this.move.y) + Math.hypot(this.look.x, this.look.y) > 0.15;
    ORDER.forEach((name, i) => {
      const k = this.keys[name];
      const b = pad.buttons[i];
      const now = Boolean(b) && (b.pressed && b.value === 0 ? true : b.value > (k.down ? RELEASED : PULLED));
      k.pressed = now && !k.down;
      k.released = !now && k.down;
      if (k.pressed) k.time = 0;
      else if (now) {
        const was = k.time;
        k.time += dt;
        k.repeats = k.time > 0.38 && Math.floor(k.time / 0.09) !== Math.floor(was / 0.09);
      }
      if (!now) k.repeats = false;
      k.down = now;
      if (k.pressed) this.touched = this.struck = true;
    });
    return true;
  }

  /** Keeps the pad in use until another one is touched */
  private pick(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads().filter((p): p is Gamepad => Boolean(p?.connected));
    if (!pads.length) return null;
    const current = pads.find((p) => p.index === this.index);
    const busy = pads.find((p) => p !== current && (p.buttons.some((b) => b.value > 0.5) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.5)));
    const use = busy ?? current ?? pads[0];
    if (use.index !== this.index) {
      this.index = use.index;
      this.brand = brandOf(use.id);
    }
    return use;
  }

  letGo(): void {
    this.move.x = this.move.y = this.look.x = this.look.y = 0;
    for (const k of Object.values(this.keys)) k.down = k.pressed = k.released = k.repeats = false;
  }

  down(b: PadButton): boolean {
    return this.keys[b].down;
  }

  pressed(b: PadButton): boolean {
    return this.keys[b].pressed;
  }

  released(b: PadButton): boolean {
    return this.keys[b].released;
  }

  /** Pressed, or held long enough to go on by itself */
  ticks(b: PadButton): boolean {
    return this.keys[b].pressed || this.keys[b].repeats;
  }

  heldFor(b: PadButton): number {
    return this.keys[b].time;
  }

  trigger(b: 'lt' | 'rt'): number {
    return this.pull[b];
  }

  /** `force` from 0 to 1. A weak shake never cuts a strong one short */
  rumble(force: number, seconds: number): void {
    const now = performance.now();
    if (now < this.rumbleUntil && force <= this.rumbleForce * 1.15) return;
    const pad = navigator.getGamepads?.()[this.index];
    if (!pad?.vibrationActuator?.playEffect) return;
    this.rumbleForce = force;
    this.rumbleUntil = now + seconds * 1000;
    void pad.vibrationActuator
      .playEffect('dual-rumble', { duration: seconds * 1000, strongMagnitude: Math.min(1, force * force * 1.1), weakMagnitude: Math.min(1, force * 0.9) })
      .catch(() => undefined);
  }
}
