import { renderSound } from './gunfire';
import type { CookedTake, TakeOrder } from './soundBank';

/** Renders the takes it is asked for, one after the other, and hands each over as soon as it is done */
const page = self as unknown as { onmessage: (e: MessageEvent<TakeOrder>) => void; postMessage(m: CookedTake, transfer: Transferable[]): void };

page.onmessage = (e) => {
  const { rate, jobs } = e.data;
  for (const [name, take] of jobs) {
    // Copied, as several channels may be views of one buffer
    const channels = renderSound(name, take, rate).channels.map((c) => new Float32Array(c));
    page.postMessage({ key: `${name}:${take}`, channels }, channels.map((c) => c.buffer));
  }
};
