import type { RadioSpeaker } from '../types';

/**
 * The name of the recording of a line. It is worked out from who says it and what is said, so a line that has been
 * changed has no recording until it gets a new one, and never the wrong one. `tools/voices` uses the same function.
 */
export function voiceKey(speaker: RadioSpeaker, text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${speaker}/${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0')}`;
}
