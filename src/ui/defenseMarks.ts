import { TOWER_MAP } from '../game/data';
import type { DefenseGroup, DefenseMark, MountKind, TowerType } from '../types';
import { getTowerFootprintSpec } from '../world/pathfinding';
import { drawAlienMark, drawCoreMark, drawGateMark, drawJobMark, drawPatchMark, drawMissionMark, drawReelMark } from './mapMarks';
import type { MissionMark } from '../game/missions/types';

/**
 * Map marks for placed defenses, shared by the minimap, the large map and its legend.
 * Each group has its own shape, so colour is never the only difference:
 * barricade = solid square, turret = triangle, floor trap = cross, wall or ceiling trap = hollow diamond.
 */

const AMBER = '#ffab3d';
const GREEN = '#86ffb2';
const RIM = 'rgba(3, 8, 10, 0.92)';
/** Below this share of its hit points a barricade shows as battered */
const DAMAGED_BELOW = 0.4;

type Point = [number, number];

export function defenseGroup(type: TowerType, mount: MountKind): DefenseGroup {
  if (type === 'barricade') return 'barricade';
  if (mount !== 'floor') return 'mounted';
  return TOWER_MAP[type].isFloorTrap ? 'floorTrap' : 'turret';
}

export function isBarricadeDamaged(type: TowerType, hp: number, maxHp: number): boolean {
  return type === 'barricade' && hp < maxHp * DAMAGED_BELOW;
}

/** World x/z corners of a barricade's real footprint, turned as the barricade is */
export function barricadeCorners(mark: DefenseMark): Point[] {
  const { halfW, halfD } = getTowerFootprintSpec('barricade');
  const c = Math.cos(mark.yaw);
  const s = Math.sin(mark.yaw);
  return [[-halfW, -halfD], [halfW, -halfD], [halfW, halfD], [-halfW, halfD]].map(([x, z]) => [mark.x + x * c + z * s, mark.z - x * s + z * c]);
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Dark surround. Draw every rim before any fill, so barricades that touch read as one wall */
export function drawBarricadeRim(ctx: CanvasRenderingContext2D, corners: Point[], width: number, color = RIM): void {
  trace(ctx, corners);
  ctx.lineJoin = 'miter';
  ctx.lineWidth = width * 2;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** The solid block itself. A battered one has a dark hole in its middle */
export function drawBarricadeFill(ctx: CanvasRenderingContext2D, corners: Point[], damaged: boolean, alpha = 1): void {
  ctx.globalAlpha = alpha;
  trace(ctx, corners);
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (!damaged) return;
  const cx = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
  const cy = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
  trace(ctx, corners.map(([x, y]) => [cx + (x - cx) * 0.55, cy + (y - cy) * 0.55]));
  ctx.fillStyle = RIM;
  ctx.fill();
}

/** Turret, floor trap or mounted trap, `size` pixels across, centred on x/y */
export function drawDefenseGlyph(
  ctx: CanvasRenderingContext2D,
  group: Exclude<DefenseGroup, 'barricade'>,
  x: number,
  y: number,
  size: number,
  rim = RIM
): void {
  const r = size / 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (group === 'turret') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y + r * 0.75);
    ctx.lineTo(x - r, y + r * 0.75);
    ctx.closePath();
    ctx.lineWidth = size * 0.3;
    ctx.strokeStyle = rim;
    ctx.stroke();
    ctx.fillStyle = GREEN;
    ctx.fill();
    return;
  }
  if (group === 'floorTrap') {
    const a = r * 0.72;
    ctx.moveTo(x - a, y - a);
    ctx.lineTo(x + a, y + a);
    ctx.moveTo(x + a, y - a);
    ctx.lineTo(x - a, y + a);
  } else {
    ctx.moveTo(x, y - r * 0.9);
    ctx.lineTo(x + r * 0.9, y);
    ctx.lineTo(x, y + r * 0.9);
    ctx.lineTo(x - r * 0.9, y);
    ctx.closePath();
  }
  ctx.lineWidth = size * 0.46;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = GREEN;
  ctx.stroke();
}

/**
 * Marks laid over the 3D scene while the large map is up, where the rigs themselves are too small to
 * find. Each sits on its defense, so pointing at a mark points at that defense.
 */
export function drawDefenseOverlay(
  ctx: CanvasRenderingContext2D,
  marks: DefenseMark[],
  project: (x: number, y: number, z: number) => Point | null,
  scale: number,
  aimedId: number | null,
  sellId: number | null
): void {
  const highlight = (id: number): string | null => (id === sellId ? '#ff4a38' : id === aimedId ? '#ffffff' : null);
  const walls: Array<{ corners: Point[]; mark: DefenseMark }> = [];
  for (const mark of marks) {
    if (mark.group === 'barricade') {
      const corners = barricadeCorners(mark).map(([x, z]) => project(x, mark.y + 0.2, z));
      if (corners.every((p): p is Point => p !== null)) walls.push({ corners, mark });
      continue;
    }
    const p = project(mark.x, mark.y + (mark.group === 'mounted' ? 0 : 0.6), mark.z);
    if (p) drawDefenseGlyph(ctx, mark.group, p[0], p[1], 15 * scale, highlight(mark.id) ?? RIM);
  }
  for (const w of walls) drawBarricadeRim(ctx, w.corners, 1.5 * scale);
  // Slightly see-through, so anything chewing on the far side still shows
  for (const w of walls) drawBarricadeFill(ctx, w.corners, w.mark.damaged, 0.82);
  for (const w of walls) {
    const color = highlight(w.mark.id);
    if (color) drawBarricadeRim(ctx, w.corners, 1.5 * scale, color);
  }
}

/** Drawn once each: a picture out of a canvas makes everybody wait for the graphics card, and this one is wanted after every pause */
const LEGENDS = new Map<string, string>();

/** Legend for the large map, with each shape drawn by the same code as the marks */
export function mapLegendMarkup(mission = false, job = false, reel = false): string {
  const key = `${mission} ${job} ${reel}`;
  let legend = LEGENDS.get(key);
  if (!legend) LEGENDS.set(key, (legend = drawLegend(mission, job, reel)));
  return legend;
}

function drawLegend(mission: boolean, job: boolean, reel: boolean): string {
  const icon = (draw: (ctx: CanvasRenderingContext2D) => void): string => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx);
    return `<img src="${canvas.toDataURL()}" alt="">`;
  };
  const square: Point[] = [[11, 11], [37, 11], [37, 37], [11, 37]];
  const block = (damaged: boolean) =>
    icon((ctx) => {
      drawBarricadeRim(ctx, square, 3);
      drawBarricadeFill(ctx, square, damaged);
    });
  const glyph = (group: Exclude<DefenseGroup, 'barricade'>) => icon((ctx) => drawDefenseGlyph(ctx, group, 24, 24, 34));
  const gate = (role: 'idle' | 'next' | 'active', open: boolean) => icon((ctx) => drawGateMark(ctx, { role, open, number: 1 }, 24, 24, role === 'idle' ? 1.9 : 1.5, 0.3));
  const task = (kind: MissionMark['kind'], asleep = false, progress?: number) => icon((ctx) => drawMissionMark(ctx, { kind, asleep, wanted: true, progress }, 24, 24, 1.8, 0));
  const place = mission
    ? [
        [task('nest'), 'Nest'],
        [task('nest', true), 'Nest, asleep'],
        [task('stalk'), 'Spore stalk'],
        [task('lash'), 'Lash'],
        [task('auntie'), 'Auntie'],
        [task('goal', false, 0.6), 'Something to do'],
      ]
    : [
        [gate('active', true), 'Breach in use'],
        [gate('next', true), 'Next breach'],
        [gate('idle', true), 'Quiet breach'],
        [gate('idle', false), 'Sealed breach'],
      ];
  return [
    [icon((ctx) => drawPatchMark(ctx, 23, 24, -Math.PI / 2, 2)), 'You'],
    [icon((ctx) => drawCoreMark(ctx, 24, 24, 2)), mission ? 'Crumb' : 'Core'],
    [icon((ctx) => drawAlienMark(ctx, 24, 24, false, 2.4)), 'Alien'],
    ...place,
    ...(job ? [[icon((ctx) => drawJobMark(ctx, 24, 24, 2.2)), 'Work order']] : []),
    ...(reel ? [[icon((ctx) => drawReelMark(ctx, 24, 24, 2.2)), 'Camera nobody ordered']] : []),
    [block(false), 'Barricade'],
    [block(true), 'Damaged barricade'],
    [glyph('turret'), 'Turret'],
    [glyph('floorTrap'), 'Floor trap'],
    [glyph('mounted'), 'Wall or ceiling trap'],
  ]
    .map(([img, label]) => `<span>${img}${label}</span>`)
    .join('');
}
