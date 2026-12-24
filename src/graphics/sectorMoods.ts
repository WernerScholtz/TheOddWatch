import type { SectorId } from '../types';

/** Colour script: how each sector is lit, hazed and graded */
export interface SectorMood {
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  keyColor: number;
  key: number;
  /** Where the key light comes from, seen from the player (metres); default high up in the south-east */
  keyFrom?: [number, number, number];
  rimColor: number;
  rim: number;
  fogColor: number;
  fogDensity: number;
  /** How much the air catches the light of the lamps: 0 clear, 0.008 normal, 0.02 steam and smoke */
  haze?: number;
  /** Ceiling and wall lamps */
  lampColor: number;
  lampAccent: number;
  lamp: number;
  env: { top: number; side: number; floor: number; intensity: number };
  grade: { shadows: number; highlights: number; saturation: number; contrast: number; exposure: number };
}

export const SECTOR_MOODS: Record<SectorId, SectorMood> = {
  // Sodium work lights in cold blue freight haze
  airlock: {
    hemiSky: 0x7f97b0, hemiGround: 0x2a3038, hemi: 0.58,
    keyColor: 0xbdd4ee, key: 0.85, rimColor: 0xff9a4a, rim: 0.35,
    fogColor: 0x16222c, fogDensity: 0.0062,
    lampColor: 0xffb366, lampAccent: 0x9fd4ff, lamp: 1.0,
    env: { top: 0xaec4d8, side: 0x8a6a48, floor: 0x1a2027, intensity: 0.5 },
    grade: { shadows: 0x0a1a24, highlights: 0xffe2b8, saturation: 0.94, contrast: 1.08, exposure: 1 },
  },
  // Sterile white light, breath-cold mist
  cryo: {
    hemiSky: 0xa6cfe6, hemiGround: 0x2c4250, hemi: 0.71,
    keyColor: 0xd6f0ff, key: 0.95, rimColor: 0x4cc4ff, rim: 0.4,
    fogColor: 0x2a4656, fogDensity: 0.0078,
    lampColor: 0xd2f2ff, lampAccent: 0x58c8ff, lamp: 0.95,
    env: { top: 0xcfeaf8, side: 0x4f7f98, floor: 0x20303a, intensity: 0.6 },
    grade: { shadows: 0x0c2430, highlights: 0xe6f8ff, saturation: 0.82, contrast: 1.06, exposure: 1 },
  },
  // Furnace light from below, black iron above
  smelter: {
    hemiSky: 0x7c6c66, hemiGround: 0x4a2a1c, hemi: 0.68,
    keyColor: 0xffc79a, key: 0.62, rimColor: 0xff5a1c, rim: 0.6,
    fogColor: 0x231510, fogDensity: 0.0074,
    lampColor: 0xffb070, lampAccent: 0xffe0b4, lamp: 1.1,
    env: { top: 0xa89284, side: 0xb05a28, floor: 0x2c160c, intensity: 0.5 },
    grade: { shadows: 0x1c0a06, highlights: 0xffdcae, saturation: 1.02, contrast: 1.12, exposure: 1 },
  },
  // Magenta grow lamps over wet green
  hydroponics: {
    hemiSky: 0x6f9c86, hemiGround: 0x223a2a, hemi: 0.68,
    keyColor: 0xcfeee0, key: 0.72, rimColor: 0xff5ac8, rim: 0.4,
    fogColor: 0x12302a, fogDensity: 0.0072,
    lampColor: 0xff86dc, lampAccent: 0x9dffcf, lamp: 0.85,
    env: { top: 0xb0d8c8, side: 0x8a4a86, floor: 0x16241c, intensity: 0.5 },
    grade: { shadows: 0x08201c, highlights: 0xf2ffe6, saturation: 1.0, contrast: 1.06, exposure: 1 },
  },
  // The bar is shut but nobody turned the neon off
  commons: {
    hemiSky: 0x80709c, hemiGround: 0x342a40, hemi: 0.61,
    keyColor: 0xdcd0f4, key: 0.62, rimColor: 0xff5ab4, rim: 0.45,
    fogColor: 0x20182c, fogDensity: 0.0064,
    lampColor: 0xffc890, lampAccent: 0xff6cc4, lamp: 0.95,
    env: { top: 0xc4b4d4, side: 0x9a4a80, floor: 0x241c2c, intensity: 0.5 },
    grade: { shadows: 0x160e24, highlights: 0xffe6d0, saturation: 1.0, contrast: 1.08, exposure: 1 },
  },
  // Midnight blue, crisp task lights
  bridge: {
    hemiSky: 0x6a8cb4, hemiGround: 0x202c3c, hemi: 0.58,
    keyColor: 0xc0dcff, key: 0.85, rimColor: 0xffc070, rim: 0.32,
    fogColor: 0x0f2030, fogDensity: 0.005,
    lampColor: 0xcfe6ff, lampAccent: 0xffc987, lamp: 0.95,
    env: { top: 0xb4d0ec, side: 0x40608a, floor: 0x141c28, intensity: 0.58 },
    grade: { shadows: 0x08162a, highlights: 0xf0f6ff, saturation: 0.92, contrast: 1.1, exposure: 1 },
  },
  // Something older than the ship
  xenocrypt: {
    hemiSky: 0x64508a, hemiGround: 0x20182c, hemi: 0.61,
    keyColor: 0xc0a8f0, key: 0.62, rimColor: 0x48e0c8, rim: 0.42,
    fogColor: 0x180f28, fogDensity: 0.0074,
    lampColor: 0xc89aff, lampAccent: 0x5ce8d0, lamp: 0.9,
    env: { top: 0x9c84c8, side: 0x3a7a80, floor: 0x181020, intensity: 0.54 },
    grade: { shadows: 0x0e0a22, highlights: 0xf4e6ff, saturation: 0.96, contrast: 1.12, exposure: 1 },
  },
  // Starlight and old gold
  atrium: {
    hemiSky: 0x8c9cb8, hemiGround: 0x3a3428, hemi: 0.71,
    keyColor: 0xffe6bc, key: 1.0, rimColor: 0x6cb4ff, rim: 0.45,
    fogColor: 0x1a2230, fogDensity: 0.0034,
    lampColor: 0xffd694, lampAccent: 0x8cd8ff, lamp: 1.0,
    env: { top: 0xd8d4c8, side: 0x9a7c4c, floor: 0x201c18, intensity: 0.58 },
    grade: { shadows: 0x0e1626, highlights: 0xfff0d2, saturation: 0.98, contrast: 1.08, exposure: 1 },
  },
  // Inside something alive: wine-dark flesh, and cold light running along the veins
  guest: {
    hemiSky: 0x9a7f9c, hemiGround: 0x3c1c2a, hemi: 0.78,
    keyColor: 0xd8c0dc, key: 0.55, rimColor: 0x3fd8e6, rim: 0.6,
    fogColor: 0x1c0e1a, fogDensity: 0.0066, haze: 0.007,
    lampColor: 0x6fe6ee, lampAccent: 0xff8a70, lamp: 1.0,
    env: { top: 0x8a7090, side: 0x5a3048, floor: 0x1c0c16, intensity: 0.62 },
    grade: { shadows: 0x14081a, highlights: 0xe6fbff, saturation: 0.92, contrast: 1.12, exposure: 1.04 },
  },
  // A red sun that never sets, low over a sea that glows
  shore: {
    hemiSky: 0x9a7a94, hemiGround: 0x2a2430, hemi: 0.72,
    keyColor: 0xffa070, key: 2.6, keyFrom: [45, 24, 33], rimColor: 0x58c8d8, rim: 0.4,
    fogColor: 0x5a3440, fogDensity: 0.0042, haze: 0.004,
    lampColor: 0x8ff2e4, lampAccent: 0xffb27a, lamp: 0.8,
    env: { top: 0xa06a80, side: 0xd88058, floor: 0x1a1a22, intensity: 0.62 },
    grade: { shadows: 0x100c1c, highlights: 0xffe4c4, saturation: 1.04, contrast: 1.08, exposure: 1.02 },
  },
  // A room with a night light on
  nursery: {
    hemiSky: 0xb08a78, hemiGround: 0x4a2430, hemi: 0.7,
    keyColor: 0xffd0a8, key: 0.6, rimColor: 0xff7a96, rim: 0.5,
    fogColor: 0x2a141a, fogDensity: 0.0062, haze: 0.008,
    lampColor: 0xffb868, lampAccent: 0xff8aa6, lamp: 1.0,
    env: { top: 0xb08070, side: 0x8a4048, floor: 0x241016, intensity: 0.58 },
    grade: { shadows: 0x1a0a10, highlights: 0xfff0d8, saturation: 1.02, contrast: 1.06, exposure: 1.04 },
  },
};
