// Le cavalier en pièce 3D (Header.astro, essai d'après le logo de huyml.co).
// Chaque geste de défilement la fait tourner sur son axe vertical : molette ou trackpad (0,25° par pixel), doigt sur téléphone.
// La rotation suit le geste avec un peu de retard (12 % de l'écart par image) ; 140 ms après la fin du geste, elle va en 1 s
// jusqu'au demi-tour suivant dans le sens du geste (courbe de sortie) : un geste, même petit, retourne toujours la pièce, et
// elle retombe bien à plat, côté face (encre) ou côté pile (argent). Le défilement forcé n'en est pas affecté : la pièce écoute les gestes sans jamais les retenir.
// « Réduire les animations » : la pièce reste immobile, côté face.
import { reduced } from './motion';

const PER_PX = 0.25, FOLLOW = 0.12, IDLE_MS = 140, SNAP_MS = 1000, STEP = 180;

let cur = 0, target = 0, raf = 0, idle = 0, rest = 0; // rest : le demi-tour où la pièce est posée
let snap: { from: number; to: number; t0: number } | null = null;
const outCubic = (k: number) => 1 - Math.pow(1 - k, 3);

const coin = () => document.querySelector<HTMLElement>('[data-coin]');
const draw = () => { const c = coin(); if (c) c.style.transform = `rotateY(${cur}deg)`; };

const tick = (now: number) => {
  if (snap) {
    const k = Math.min(1, (now - snap.t0) / SNAP_MS);
    target = snap.from + (snap.to - snap.from) * outCubic(k);
    if (k >= 1) snap = null;
  }
  cur += (target - cur) * FOLLOW;
  draw();
  if (snap || Math.abs(target - cur) > 0.05) raf = requestAnimationFrame(tick);
  else { cur = target; draw(); raf = 0; }
};

const spin = (px: number) => {
  if (reduced() || !px) return;
  snap = null;
  target += px * PER_PX;
  clearTimeout(idle);
  idle = window.setTimeout(() => {
    const d = target - rest;
    // au-delà d'un demi-tour, le plus proche ; en deçà, le suivant dans le sens du geste
    rest = Math.abs(d) >= STEP ? Math.round(target / STEP) * STEP : rest + Math.sign(d) * STEP;
    snap = { from: target, to: rest, t0: performance.now() };
    if (!raf) raf = requestAnimationFrame(tick);
  }, IDLE_MS);
  if (!raf) raf = requestAnimationFrame(tick);
};

addEventListener('wheel', (e) => spin(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY), { passive: true, capture: true });
let ty = 0;
addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true, capture: true });
addEventListener('touchmove', (e) => { const y = e.touches[0].clientY; spin(ty - y); ty = y; }, { passive: true, capture: true });

// changement de page : le menu est redessiné, la nouvelle pièce reprend l'angle de l'ancienne
document.addEventListener('astro:after-swap', draw);
