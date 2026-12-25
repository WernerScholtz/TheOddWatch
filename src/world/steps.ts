/** Work that can be done a little at a time: it rests at every `yield`, and whoever runs it decides when to go on */
export type Steps<T = void> = Generator<void, T>;

/** Whether something is work in steps that nobody has begun yet */
export const inSteps = (v: unknown): v is Steps => typeof (v as Steps | null | undefined)?.next === 'function';

/** All of it now */
export function atOnce<T>(work: Steps<T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
