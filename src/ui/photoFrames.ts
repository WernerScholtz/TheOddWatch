/** Paper round a picture. The same drawing serves as the preview on the screen and goes into the file. */
export const FRAMES = {
  none: 'None',
  instant: 'Instant',
  postcard: 'Postcard',
  cinema: 'Cinema',
} as const;
export type FrameName = keyof typeof FRAMES;

export const hasCaption = (f: FrameName): boolean => f === 'instant' || f === 'postcard';

const HAND = '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive';
const SERIF = 'Georgia, "Times New Roman", serif';

/** The part of the picture that the frame leaves free: x, y, width, height */
function opening(w: number, h: number, frame: FrameName): [number, number, number, number] {
  if (frame === 'instant') return [h * 0.045, h * 0.045, w - h * 0.09, h * 0.8];
  if (frame === 'postcard') return [h * 0.035, h * 0.035, w - h * 0.07, h * 0.93];
  if (frame === 'cinema') {
    const tall = Math.min(h, w / 2.39);
    return [0, (h - tall) / 2, w, tall];
  }
  return [0, 0, w, h];
}

export function drawFrame(g: CanvasRenderingContext2D, w: number, h: number, frame: FrameName, caption: string): void {
  if (frame === 'none') return;
  const [x, y, ow, oh] = opening(w, h, frame);
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  const c = frame === 'instant' ? h * 0.008 : 0;
  g.roundRect(x, y, ow, oh, c);
  g.fillStyle = frame === 'cinema' ? '#000' : frame === 'instant' ? '#e9e6dc' : '#ece2c8';
  g.fill('evenodd');
  if (frame === 'cinema') {
    g.restore();
    return;
  }
  // Paper: a little grain, and an edge that the picture sinks into
  g.clip('evenodd');
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(90,70,40,0.05)' : 'rgba(255,255,255,0.16)';
    g.fillRect(rnd() * w, rnd() * h, h * 0.004 * rnd() + 1, h * 0.002 + 1);
  }
  g.restore();
  g.save();
  g.strokeStyle = 'rgba(30,22,10,0.35)';
  g.lineWidth = Math.max(1, h * 0.0016);
  g.beginPath();
  g.roundRect(x, y, ow, oh, c);
  g.stroke();
  g.textBaseline = 'middle';
  if (frame === 'instant') {
    g.fillStyle = '#2b2f3a';
    fit(g, caption, w * 0.8, h * 0.062, (px) => `600 ${px}px ${HAND}`);
    g.textAlign = 'center';
    g.translate(w / 2, y + oh + (h - y - oh) * 0.5);
    g.rotate(-0.008);
    g.fillText(caption, 0, 0);
    g.restore();
    return;
  }
  // Greetings, and the postmark of a ship that has not called anywhere in two hundred years
  g.textAlign = 'left';
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = h * 0.012;
  g.shadowOffsetY = h * 0.003;
  g.fillStyle = '#f7efd8';
  g.font = `italic 400 ${h * 0.036}px ${SERIF}`;
  g.fillText('Greetings from', x + h * 0.05, y + oh - h * 0.135);
  fit(g, caption, w * 0.62, h * 0.075, (px) => `700 ${px}px ${SERIF}`);
  g.fillText(caption, x + h * 0.048, y + oh - h * 0.075);
  g.shadowColor = 'transparent';
  const s = h * 0.075;
  g.translate(x + ow - s * 1.75, y + s * 1.7);
  g.rotate(0.16);
  g.strokeStyle = 'rgba(247,239,216,0.85)';
  g.fillStyle = 'rgba(247,239,216,0.9)';
  g.lineWidth = h * 0.0028;
  for (const k of [1, 0.72]) {
    g.beginPath();
    g.arc(0, 0, s * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.textAlign = 'center';
  g.font = `700 ${s * 0.36}px ${SERIF}`;
  g.fillText('212', 0, 0);
  g.font = `600 ${s * 0.17}px ${SERIF}`;
  around(g, 'USV AEGIS-IX', s * 0.86, -Math.PI / 2);
  around(g, 'IN TRANSIT', s * 0.86, Math.PI / 2);
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const [lx, ly] = [-s * 1.12 - (k / 24) * s * 1.5, i * s * 0.3 + Math.sin((k / 24) * 12.6) * s * 0.06];
      if (k) g.lineTo(lx, ly);
      else g.moveTo(lx, ly);
    }
    g.stroke();
  }
  g.restore();
}

function fit(g: CanvasRenderingContext2D, s: string, maxW: number, px: number, font: (px: number) => string): void {
  g.font = font(px);
  const wide = g.measureText(s).width;
  if (wide > maxW) g.font = font((px * maxW) / wide);
}

/** Letters along a circle, centred on `mid`; the lower half reads the right way up */
function around(g: CanvasRenderingContext2D, s: string, r: number, mid: number): void {
  const low = mid > 0;
  const step = 0.2;
  [...s].forEach((ch, i) => {
    const a = mid + (i - (s.length - 1) / 2) * step * (low ? -1 : 1);
    g.save();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(a + (low ? -Math.PI / 2 : Math.PI / 2));
    g.fillText(ch, 0, 0);
    g.restore();
  });
}
