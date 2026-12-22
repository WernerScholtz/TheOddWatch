import * as THREE from 'three';

let screen: THREE.CanvasTexture | null = null;

/** Three instrument panes side by side: orbit plot, sensor bars and a scrolling log */
export function consoleScreenTexture(): THREE.CanvasTexture {
  if (screen) return screen;
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 224;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#04100f';
  g.fillRect(0, 0, 768, 224);
  const green = '#7dffb0';
  const amber = '#ffb45a';
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 2;
  for (let p = 0; p < 3; p++) {
    g.strokeStyle = 'rgba(125,255,176,0.35)';
    g.strokeRect(p * 256 + 8, 8, 240, 208);
  }
  g.strokeStyle = 'rgba(125,255,176,0.55)';
  for (const r of [26, 52, 78]) {
    g.beginPath();
    g.ellipse(128, 116, r * 1.3, r, 0.3, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = amber;
  g.beginPath();
  g.arc(128, 116, 9, 0, Math.PI * 2);
  g.arc(202, 82, 5, 0, Math.PI * 2);
  g.arc(70, 142, 4, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 14; i++) {
    const h = 24 + rnd() * 130;
    g.fillStyle = h > 128 ? amber : green;
    for (let y = 0; y < h; y += 10) g.fillRect(278 + i * 15, 200 - y, 10, 6);
  }
  g.font = '15px Menlo, monospace';
  const log = ['HULL 04 BREACH', 'SLEEPERS 40000', 'O2 98.2', 'CORE NOMINAL', 'CREW 001', 'CONTACT x31', 'DOOR 7 OPEN', 'MOP CHECKED OUT', 'CONTACT x44'];
  log.forEach((t, i) => {
    g.fillStyle = t.includes('CONTACT') || t.includes('BREACH') ? amber : green;
    g.fillText(t, 530, 36 + i * 21);
  });
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 224; y += 4) g.fillRect(0, y, 768, 2);
  screen = new THREE.CanvasTexture(c);
  screen.colorSpace = THREE.SRGBColorSpace;
  return screen;
}
