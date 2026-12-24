import { CHARACTER_MAP } from '../game/characters/roster';
import { ICONS, photographCrew } from '../graphics/iconStudio';
import type { PatchMood, RadioSpeaker } from '../types';

export function renderPatchPortrait(mood: PatchMood): string {
  let eyes = '';
  let visorGlow = '#4fefff';
  let statusBadge = 'IDLE';

  if (mood === 'combat') {
    visorGlow = '#ffbe4f';
    statusBadge = 'ENGAGED';
    eyes = `
      <polygon points="15,28 29,31 28,37 15,35" fill="#ffd266" class="patch-eye"/>
      <polygon points="49,28 35,31 36,37 49,35" fill="#ffd266" class="patch-eye"/>
      <rect x="27" y="42" width="10" height="2" rx="1" fill="#ffaa3b" opacity="0.75"/>
    `;
  } else if (mood === 'hit') {
    visorGlow = '#ff6b85';
    statusBadge = 'ALERT';
    eyes = `
      <circle cx="22" cy="33" r="6.2" fill="none" stroke="#ff7a92" stroke-width="2.6" class="patch-eye-shock"/>
      <circle cx="42" cy="33" r="6.2" fill="none" stroke="#ff7a92" stroke-width="2.6" class="patch-eye-shock"/>
      <circle cx="22" cy="33" r="1.8" fill="#ffd9e0"/>
      <circle cx="42" cy="33" r="1.8" fill="#ffd9e0"/>
    `;
  } else if (mood === 'dash') {
    visorGlow = '#66f4ff';
    statusBadge = 'BOOST';
    eyes = `
      <path d="M14 29 L28 33 L14 37" fill="none" stroke="#78f7ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="patch-eye"/>
      <path d="M50 29 L36 33 L50 37" fill="none" stroke="#78f7ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="patch-eye"/>
    `;
  } else if (mood === 'build') {
    visorGlow = '#56f5d8';
    statusBadge = 'BUILD';
    eyes = `
      <circle cx="22" cy="33" r="5.2" fill="none" stroke="#5effd9" stroke-width="2.2" class="patch-eye"/>
      <line x1="15" y1="33" x2="29" y2="33" stroke="#5effd9" stroke-width="1.3" opacity="0.7"/>
      <line x1="22" y1="26" x2="22" y2="40" stroke="#5effd9" stroke-width="1.3" opacity="0.7"/>
      <rect x="37" y="28" width="10" height="10" rx="2.5" fill="#5effd9" class="patch-eye"/>
    `;
  } else if (mood === 'happy') {
    visorGlow = '#5effc6';
    statusBadge = 'HAPPY';
    eyes = `
      <path d="M15 36 Q22 26 29 36" fill="none" stroke="#6dffcc" stroke-width="3.2" stroke-linecap="round" class="patch-eye-happy"/>
      <path d="M35 36 Q42 26 49 36" fill="none" stroke="#6dffcc" stroke-width="3.2" stroke-linecap="round" class="patch-eye-happy"/>
      <path d="M27 42 Q32 46 37 42" fill="none" stroke="#6dffcc" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
    `;
  } else {
    eyes = `
      <rect x="16" y="27" width="12" height="11.5" rx="4.5" fill="#5ef0ff" class="patch-eye patch-blink"/>
      <rect x="36" y="27" width="12" height="11.5" rx="4.5" fill="#5ef0ff" class="patch-eye patch-blink"/>
      <circle cx="19.5" cy="30.5" r="1.5" fill="#e9ffff" opacity="0.85"/>
      <circle cx="39.5" cy="30.5" r="1.5" fill="#e9ffff" opacity="0.85"/>
    `;
  }

  return `
    <div class="portrait-wrap portrait-patch mood-${mood}" style="--p-glow:${visorGlow}" title="M-08 PATCH • ${statusBadge}">
      <svg viewBox="0 0 64 64" class="portrait-svg" aria-hidden="true">
        <defs>
          <linearGradient id="patchShell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffe175"/>
            <stop offset="55%" stop-color="#f2b632"/>
            <stop offset="100%" stop-color="#b97c10"/>
          </linearGradient>
          <linearGradient id="patchVisor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b1726"/>
            <stop offset="100%" stop-color="#050b14"/>
          </linearGradient>
        </defs>
        <!-- Radio antenna -->
        <line x1="46" y1="15" x2="51" y2="5" stroke="#c8d6e6" stroke-width="2" stroke-linecap="round" class="patch-antenna"/>
        <circle cx="51.5" cy="4.5" r="3" fill="${visorGlow}" class="patch-beacon"/>
        <!-- Side ear pods -->
        <rect x="4" y="27" width="6" height="14" rx="2.5" fill="#9fb0c4" stroke="#303e4d" stroke-width="1"/>
        <rect x="54" y="27" width="6" height="14" rx="2.5" fill="#9fb0c4" stroke="#303e4d" stroke-width="1"/>
        <!-- Rounded yellow M-08 helmet -->
        <rect x="8" y="13" width="48" height="39" rx="14" fill="url(#patchShell)" stroke="#ffe89c" stroke-width="1.2"/>
        <!-- Ceramic top cap -->
        <path d="M18 13 Q32 9 46 13" fill="none" stroke="#eef4fa" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
        <!-- Recessed dark visor -->
        <rect x="12" y="20" width="40" height="26" rx="8" fill="url(#patchVisor)" stroke="${visorGlow}" stroke-opacity="0.5" stroke-width="1.2"/>
        <!-- Subtle visor sheen -->
        <path d="M15 24 Q24 21 36 22" fill="none" stroke="#a8eeff" stroke-width="1.1" opacity="0.22" stroke-linecap="round"/>
        ${eyes}
        <!-- Tiny stencil badge -->
        <rect x="24" y="48.5" width="16" height="3.2" rx="1.2" fill="#2c210b" opacity="0.55"/>
        <rect x="26" y="49.5" width="12" height="1.2" rx="0.6" fill="#fff0b8" opacity="0.65"/>
      </svg>
    </div>
  `;
}

export function renderSolarisPortrait(): string {
  return `
    <div class="portrait-wrap portrait-solaris" style="--p-glow:#56e8ff" title="SOLARIS // SHIP AI">
      <svg viewBox="0 0 64 64" class="portrait-svg" aria-hidden="true">
        <defs>
          <radialGradient id="solarisCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff6cc"/>
            <stop offset="40%" stop-color="#ffd166"/>
            <stop offset="78%" stop-color="#3cd8ff" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#0a2738" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="24" fill="url(#solarisCore)" class="solaris-halo"/>
        <circle cx="32" cy="32" r="21" fill="none" stroke="#56e8ff" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="10 6" class="solaris-ring-outer"/>
        <circle cx="32" cy="32" r="15.5" fill="none" stroke="#ffd166" stroke-opacity="0.72" stroke-width="1.5" stroke-dasharray="14 8" class="solaris-ring-inner"/>
        <circle cx="32" cy="32" r="10.5" fill="rgba(8, 22, 36, 0.88)" stroke="#78f0ff" stroke-width="1.4"/>
        <!-- Animated AI voice waveform bars -->
        <rect x="25.5" y="29" width="2" height="6" rx="1" fill="#ffd166" class="solaris-bar b1"/>
        <rect x="29" y="26" width="2" height="12" rx="1" fill="#78f0ff" class="solaris-bar b2"/>
        <rect x="32.5" y="24" width="2" height="16" rx="1" fill="#fff2be" class="solaris-bar b3"/>
        <rect x="36" y="27" width="2" height="10" rx="1" fill="#56e8ff" class="solaris-bar b4"/>
      </svg>
    </div>
  `;
}

/** Everybody else on the watch had their picture taken */
export function renderCrewPortrait(who: 'mags' | 'oona' | 'hunter'): string {
  if (!ICONS.has(`face:${who}`)) photographCrew();
  return `<div class="portrait-wrap portrait-photo" style="--p-glow:${CHARACTER_MAP[who].color}"><img data-icon="face:${who}" src="${ICONS.get(`face:${who}`) ?? ''}" alt="" draggable="false"></div>`;
}

export const renderSpeaker = (who: RadioSpeaker, mood: PatchMood = 'idle'): string =>
  who === 'solaris' ? renderSolarisPortrait() : who === 'patch' ? renderPatchPortrait(mood) : renderCrewPortrait(who);

export const speakerName = (who: RadioSpeaker): string => (who === 'solaris' ? 'Solaris' : CHARACTER_MAP[who].shortName);
