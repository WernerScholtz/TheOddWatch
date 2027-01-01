import type { SectorSummaryHud, ShipSectorId } from '../types';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface ChamberGeom {
  /** Hull-contoured cutaway silhouette in 1000 x 440 viewBox coordinates */
  path: string;
  /** Conduit anchor point inside the chamber */
  cx: number;
  cy: number;
  /** Interactive button overlay box in % of the 1000 x 440 stage */
  box: [left: number, top: number, width: number, height: number];
  /** Subtle architectural cross-section interior detail */
  art: string;
}

/**
 * Hull-contoured cutaway chambers mapped to the true anatomy of USV Aegis-IX (src/world/arkShip.ts):
 * stern dock bay, upper cryo rings, lower smelter belly, mid-fore hydroponics, lower commons promenade,
 * dorsal command citadel, foredeck geodesic atrium dome, and the unlisted Xenocrypt breach below the keel.
 */
const CHAMBERS: Record<ShipSectorId, ChamberGeom> = {
  airlock: {
    path: 'M112 200 L254 198 L266 226 L254 254 L112 252 Z',
    cx: 186,
    cy: 226,
    box: [11.4, 45.0, 14.6, 12.6],
    art: `
      <g class="dp-art-detail" fill="none" stroke="#85d2e4" stroke-width="1.3">
        <rect x="124" y="212" width="24" height="12" rx="1.5"/>
        <rect x="153" y="215" width="18" height="9" rx="1.5"/>
        <path d="M134 200 V210 M220 205 L234 226 L220 247"/>
        <rect x="124" y="233" width="42" height="8" rx="3" opacity="0.7"/>
      </g>`,
  },
  cryo: {
    path: 'M284 114 L520 114 L520 176 L284 176 Z',
    cx: 402,
    cy: 145,
    box: [28.4, 25.9, 23.6, 14.1],
    art: `
      <g class="dp-art-detail">
        ${Array.from({ length: 11 }, (_, i) => `<rect x="${296 + i * 20}" y="123" width="8" height="42" rx="3" fill="#7ce0f2" opacity="0.28"/>`).join('')}
        <line x1="290" y1="168" x2="514" y2="168" stroke="#7ce0f2" stroke-width="1" opacity="0.35"/>
      </g>`,
  },
  smelter: {
    path: 'M284 272 L520 272 L520 334 L284 334 Z',
    cx: 402,
    cy: 303,
    box: [28.4, 61.8, 23.6, 14.1],
    art: `
      <g class="dp-art-detail">
        <rect x="294" y="318" width="216" height="9" rx="3" fill="#f06a2c" opacity="0.5"/>
        <path d="M336 276 V318 M402 276 V318 M468 276 V318" stroke="#e07c45" stroke-width="2.4" opacity="0.45"/>
        <path d="M388 286 L416 286 L412 302 L392 302 Z" fill="none" stroke="#ff9a5a" stroke-width="1.4" opacity="0.5"/>
      </g>`,
  },
  hydroponics: {
    path: 'M576 218 L586 180 C614 158 652 144 706 138 L706 218 Z',
    cx: 648,
    cy: 184,
    box: [58.4, 32.5, 12.2, 17.0],
    art: `
      <g class="dp-art-detail" fill="none" stroke="#8be0a8" stroke-width="1.4" opacity="0.55">
        <path d="M594 214 A19 19 0 0 1 632 214"/>
        <path d="M628 214 A22 22 0 0 1 672 214"/>
        <path d="M668 214 A17 17 0 0 1 702 214"/>
      </g>`,
  },
  commons: {
    path: 'M586 238 L766 238 L758 310 C698 314 636 300 596 270 Z',
    cx: 678,
    cy: 274,
    box: [59.0, 54.1, 17.4, 16.4],
    art: `
      <g class="dp-art-detail" fill="none" stroke="#e0b472" stroke-width="1.2" opacity="0.45">
        <line x1="604" y1="274" x2="754" y2="274"/>
        <rect x="614" y="250" width="22" height="18" rx="1"/>
        <rect x="644" y="248" width="26" height="20" rx="1"/>
        <rect x="708" y="250" width="28" height="18" rx="1"/>
        <line x1="620" y1="286" x2="742" y2="286" stroke-dasharray="10 6"/>
      </g>`,
  },
  bridge: {
    path: 'M640 144 C662 115 686 86 712 78 L774 78 C790 86 806 112 820 134 L708 140 Z',
    cx: 736,
    cy: 112,
    box: [66.2, 19.6, 14.8, 12.4],
    art: `
      <g class="dp-art-detail">
        <rect x="716" y="85" width="48" height="5.5" rx="1.5" fill="#ffc98a" opacity="0.65"/>
        <circle cx="696" cy="116" r="1.4" fill="#ffe7ba" opacity="0.7"/>
        <circle cx="712" cy="110" r="1.1" fill="#ffe7ba" opacity="0.6"/>
        <circle cx="772" cy="114" r="1.3" fill="#ffe7ba" opacity="0.65"/>
      </g>`,
  },
  atrium: {
    path: 'M776 146 L828 140 C840 102 894 102 904 148 C932 164 954 196 960 226 L776 226 Z',
    cx: 866,
    cy: 186,
    box: [77.8, 25.0, 17.8, 26.2],
    art: `
      <g class="dp-art-detail">
        <path d="M836 144 C846 112 886 112 896 148" fill="none" stroke="#9be2d6" stroke-width="1.2" opacity="0.5"/>
        <ellipse cx="868" cy="212" rx="46" ry="8" fill="#185266" opacity="0.7"/>
        <circle cx="848" cy="166" r="1.5" fill="#ffd288" opacity="0.75"/>
        <circle cx="866" cy="158" r="1.8" fill="#ffd288" opacity="0.85"/>
        <circle cx="886" cy="168" r="1.4" fill="#ffd288" opacity="0.7"/>
      </g>`,
  },
  xenocrypt: {
    path: 'M756 322 L784 312 L848 316 L902 306 L918 350 L884 384 L796 390 L748 360 Z',
    cx: 834,
    cy: 350,
    box: [75.0, 70.0, 16.6, 18.2],
    art: `
      <g class="dp-art-detail" fill="none">
        <path d="M770 344 Q804 326 838 350 T900 340" stroke="#b076e0" stroke-width="1.8" opacity="0.55" stroke-dasharray="5 3"/>
        <path d="M786 368 Q824 358 866 372" stroke="#8f5cb8" stroke-width="1.2" opacity="0.45"/>
      </g>`,
  },
};

/** Deterministic quiet starfield behind the ark */
const ARK_STARS = Array.from({ length: 72 }, (_, i) => {
  const f = (k: number): number => {
    const v = Math.sin((i + 19) * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return `<circle cx="${(f(1) * 1000).toFixed(1)}" cy="${(f(2) * 440).toFixed(1)}" r="${(0.55 + f(3) * f(3) * 1.35).toFixed(2)}" fill="#e6ecea" opacity="${(0.14 + f(4) * 0.4).toFixed(2)}"/>`;
}).join('');

function sectorStatus(s: SectorSummaryHud, isOpen: boolean): string {
  if (s.cleared) {
    if (s.bestGrade) return `Grade ${s.bestGrade}`;
    return s.maps.length > 1 ? 'Cleared' : 'Cleared';
  }
  if (isOpen) return s.inProgress ? 'In progress' : 'Ready';
  return 'Sealed';
}

/** Architectural longitudinal cutaway of USV Aegis-IX for Chapter 1 */
export function arkCutawayMarkup(
  all: SectorSummaryHud[],
  selectedId: string,
  open: (s: SectorSummaryHud) => boolean
): string {
  /** Physical bulkhead conduits between neighboring compartments (omitting long cross-ship chords to the bow) */
  const SKIP_CHORDS = new Set(['airlock,atrium', 'atrium,cryo', 'atrium,smelter']);
  const drawn = new Set<string>();
  const conduits = all
    .flatMap((a) =>
      a.connections.map((id) => {
        const b = all.find((s) => s.id === id);
        const key = [a.id, id].sort().join();
        if (!b || drawn.has(key) || SKIP_CHORDS.has(key)) return '';
        drawn.add(key);
        const pa = CHAMBERS[a.id as ShipSectorId];
        const pb = CHAMBERS[b.id as ShipSectorId];
        const cls = a.cleared && b.cleared ? 'held' : open(a) && open(b) ? 'open' : 'shut';
        const unlisted = a.id === 'xenocrypt' || b.id === 'xenocrypt' ? ' unlisted' : '';
        return `<line class="dp-link ${cls}${unlisted}" x1="${pa.cx}" y1="${pa.cy}" x2="${pb.cx}" y2="${pb.cy}"/>`;
      })
    )
    .join('');

  const svgChambers = all
    .map((s) => {
      const id = s.id as ShipSectorId;
      const g = CHAMBERS[id];
      const state = s.cleared ? 'held' : open(s) ? 'open' : 'shut';
      const sel = s.id === selectedId ? ' sel' : '';
      const unlisted = id === 'xenocrypt' ? ' unlisted' : '';
      return `<g class="dp-ch dp-ch-${id} ${state}${sel}${unlisted}">
        <path class="dp-ch-fill" d="${g.path}"/>
        ${g.art}
      </g>`;
    })
    .join('');

  const buttons = all
    .map((s) => {
      const id = s.id as ShipSectorId;
      const [left, top, width, height] = CHAMBERS[id].box;
      const isOpen = open(s);
      const state = s.cleared ? 'held' : isOpen ? 'open' : 'shut';
      const sel = s.id === selectedId;
      const status = sectorStatus(s, isOpen);
      const mapsTag = s.maps.length > 1 ? ` · ${s.maps.length} maps` : '';
      const fullLabel = `${s.shortName}, ${s.cleared && s.bestGrade ? `cleared, grade ${s.bestGrade}` : status}${mapsTag}`;
      return `<button type="button" class="dp-zone dp-zone-${id} ${state}${sel ? ' sel' : ''}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%" data-select-sector="${s.id}" aria-pressed="${sel}" aria-label="${esc(fullLabel)}"><b>${esc(s.shortName)}</b><small>${esc(status)}${mapsTag}</small></button>`;
    })
    .join('');

  const cryoRings = [306, 404, 502]
    .map(
      (rx, idx) => `
      <g class="dp-ring">
        <rect x="${rx - 20}" y="106" width="40" height="240" rx="11" fill="#171f23" stroke="#6f7d80" stroke-width="1.5"/>
        <rect x="${rx - 14}" y="112" width="28" height="228" rx="7" fill="#0f1518" stroke="#39464b" stroke-width="1"/>
        <line x1="${rx}" y1="115" x2="${rx}" y2="337" stroke="#455358" stroke-width="4.2"/>
        <line x1="${rx - 11}" y1="146" x2="${rx + 11}" y2="146" stroke="#58676c" stroke-width="1.6"/>
        <line x1="${rx - 11}" y1="306" x2="${rx + 11}" y2="306" stroke="#58676c" stroke-width="1.6"/>
        <rect x="${rx - 20}" y="120" width="40" height="4.5" fill="#c97820" opacity="${idx === 1 ? '0.9' : '0.55'}"/>
        <rect x="${rx - 20}" y="328" width="40" height="4.5" fill="#c97820" opacity="${idx === 1 ? '0.9' : '0.55'}"/>
        <rect x="${rx - 5}" y="160" width="10" height="132" rx="3" fill="#7cd4e8" opacity="0.13"/>
      </g>`
    )
    .join('');

  const tanks = [355, 453]
    .map(
      (tx) => `
      <g fill="#222b2f" stroke="#566367" stroke-width="1">
        <rect x="${tx - 16}" y="176" width="32" height="15" rx="5"/>
        <rect x="${tx - 16}" y="261" width="32" height="15" rx="5"/>
      </g>`
    )
    .join('');

  return `<div class="dp-ship">
    <div class="dp-stage">
      <svg class="dp-svg" viewBox="0 0 1000 440" aria-hidden="true">
        <defs>
          <radialGradient id="ark-eng" cx="0.88" cy="0.5" r="0.85">
            <stop offset="0%" stop-color="#9ad0ff" stop-opacity="0.72"/>
            <stop offset="42%" stop-color="#4e8ee8" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#2a5ea8" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="ark-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2a3337"/>
            <stop offset="50%" stop-color="#1a2124"/>
            <stop offset="100%" stop-color="#101517"/>
          </linearGradient>
          <radialGradient id="ark-dome" cx="0.5" cy="0.75" r="0.7">
            <stop offset="0%" stop-color="#96d688" stop-opacity="0.4"/>
            <stop offset="65%" stop-color="#589a9e" stop-opacity="0.2"/>
            <stop offset="100%" stop-color="#b8ece6" stop-opacity="0.04"/>
          </radialGradient>
        </defs>

        <g>${ARK_STARS}</g>
        <line x1="26" y1="226" x2="978" y2="226" stroke="#eef0ec" stroke-opacity="0.055" stroke-dasharray="8 6"/>

        <!-- Soft diffused engine plumes (no hard cones) -->
        <ellipse cx="58" cy="226" rx="50" ry="18" fill="url(#ark-eng)"/>
        <ellipse cx="72" cy="182" rx="38" ry="13" fill="url(#ark-eng)"/>
        <ellipse cx="72" cy="270" rx="38" ry="13" fill="url(#ark-eng)"/>

        <!-- Dorsal & ventral swept radiator sails -->
        <g>
          <path d="M148 200 L108 92 L134 89 L204 198 Z" fill="#171f23" stroke="#6f7d80" stroke-width="1.3"/>
          <path d="M148 252 L108 360 L134 363 L204 254 Z" fill="#171f23" stroke="#6f7d80" stroke-width="1.3"/>
          <g stroke="#d95826" stroke-width="1.7" opacity="0.68">
            <line x1="124" y1="112" x2="148" y2="112"/><line x1="134" y1="135" x2="163" y2="135"/><line x1="145" y1="158" x2="178" y2="158"/>
            <line x1="124" y1="340" x2="148" y2="340"/><line x1="134" y1="317" x2="163" y2="317"/><line x1="145" y1="294" x2="178" y2="294"/>
          </g>
        </g>

        <!-- Stern engine bell & nacelles -->
        <g fill="#222a2d" stroke="#768487" stroke-width="1.3">
          <path d="M88 212 L112 210 L118 242 L88 240 Z"/>
          <path d="M96 171 L180 171 C195 171 204 177 204 182 C204 187 195 193 180 193 L96 193 Z"/>
          <path d="M96 259 L180 259 C195 259 204 265 204 270 C204 275 195 281 180 281 L96 281 Z"/>
          <rect x="122" y="171" width="6" height="22" fill="#c97820" stroke="none"/>
          <rect x="122" y="259" width="6" height="22" fill="#c97820" stroke="none"/>
        </g>

        ${cryoRings}
        ${tanks}

        <!-- Main pressure hull: stern bay, spine, and whale-bow ark body -->
        <path d="M112 200 L238 197 L266 204 L554 204 C580 204 604 168 652 149 C706 130 812 130 878 149 C928 165 958 199 964 228 C958 257 926 290 870 304 C804 320 706 318 652 299 C604 280 580 248 554 248 L266 248 L238 255 L112 252 Z"
          fill="url(#ark-hull)" stroke="#7c8a8c" stroke-width="2"/>

        <!-- Amber collars where the hull flares forward -->
        <rect x="562" y="194" width="6" height="64" fill="#c97820" opacity="0.88"/>
        <rect x="572" y="189" width="6" height="74" fill="#c97820" opacity="0.88"/>

        <!-- Command Citadel & Swept-Wing Bridge -->
        <path d="M638 152 C664 126 690 94 720 87 L756 87 C778 96 798 119 822 136 Z" fill="#21292d" stroke="#7c8a8c" stroke-width="1.6"/>
        <path d="M706 77 L770 77 C778 77 783 83 778 90 L703 90 C698 85 699 77 706 77 Z" fill="#2d363a" stroke="#859396" stroke-width="1.5"/>
        <rect x="718" y="81" width="46" height="4.5" rx="1.5" fill="#ffc98a" opacity="0.85"/>
        <line x1="720" y1="77" x2="712" y2="44" stroke="#8c9799" stroke-width="2"/>
        <line x1="706" y1="56" x2="726" y2="56" stroke="#6c777a" stroke-width="1.4"/>
        <path d="M682 110 L682 94 M673 91 Q682 100 692 88" fill="none" stroke="#8c9799" stroke-width="1.6"/>
        <circle cx="712" cy="42" r="2.6" fill="#ff4a38"/>

        <!-- Starlight Atrium geodesic dome -->
        <path d="M832 141 C838 104 892 104 898 148 Z" fill="url(#ark-dome)" stroke="#a8dcd6" stroke-width="1.6"/>
        <path d="M849 138 C854 114 878 114 881 144 M865 109 L865 144 M838 128 Q865 122 894 134" fill="none" stroke="#a8dcd6" stroke-width="1" opacity="0.55"/>

        <!-- Subtle hull nameplate & lower escape-pod hatches -->
        <path d="M588 228 L956 230" stroke="#0d1113" stroke-width="3.5" opacity="0.7"/>
        ${Array.from({ length: 8 }, (_, i) => `<circle cx="${636 + i * 26}" cy="${294 + Math.sin(i * 0.45) * 4}" r="2.5" fill="#323b3f" stroke="#697578" stroke-width="0.8" opacity="0.6"/>`).join('')}

        <!-- Conduits connecting adjacent chambers -->
        <g>${conduits}</g>

        <!-- Hull-contoured interactive cutaway chambers -->
        <g>${svgChambers}</g>

        <text class="dp-keel-note" x="834" y="414" text-anchor="middle">Below keel, unlisted deck</text>
      </svg>
      ${buttons}
    </div>
  </div>`;
}
