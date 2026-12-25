import './styles.css';
import './ui/play.css';
import './ui/menus.css';
import './ui/notes.css';
import './ui/quilt.css';
import './ui/orders.css';
import './ui/cinema.css';
import './ui/photo.css';
import './ui/pad.css';
import { cookSounds } from './audio/soundBank';
import { openAlbum } from './game/album';
import { XenocryptEngine } from './game/engine';
import { HudRenderer } from './ui/hud';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const app = document.getElementById('app') as HTMLElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;

const overlayCanvas = document.createElement('canvas');
overlayCanvas.id = 'overlay-canvas';
app.insertBefore(overlayCanvas, hudRoot);

cookSounds();
await openAlbum();

let hud: HudRenderer | null = null;
const engine = new XenocryptEngine(canvas, overlayCanvas, (snap) => {
  hud?.render(snap);
});
hud = new HudRenderer(hudRoot, engine);
hud.render((window as unknown as { __XENOCRYPT: { getState: () => Parameters<HudRenderer['render']>[0] } }).__XENOCRYPT.getState());
