// Profondeur au défilement (08/12) — un seul système pour tout le site, à la façon de Locomotive Scroll.
//  - data-speed="k" : l'élément se décale doucement par rapport à la page (k > 0 : il va plus vite ; k < 0 : plus lentement,
//    comme posé dessous). Décalage = k × la distance parcourue depuis son point d'ancrage.
//  - data-speed-in="k" : le cadre ne bouge pas, son contenu (premier enfant, une image) glisse dedans, au plus de k × la
//    hauteur du cadre, légèrement agrandi (1 + 2k) pour ne jamais laisser de vide. Les cadres restent sur la grille ; seule la
//    matière respire.
// Ancrage : un élément est à sa place exacte quand il passe au centre de la fenêtre ; un élément du premier écran l'est en haut
// de page (rien n'est décalé à l'arrivée — le titre d'une étude voyage d'une page à l'autre), un élément du dernier écran
// l'est tout en bas (la composition finale est juste au repos).
// Amplitude faible (k de 0,04 à 0,15) : si on le remarque, c'est trop. Lié au défilement, dans les deux sens, sur l'horloge
// commune (smooth.ts) ; remesuré à chaque recalcul. Rien sur téléphone, ni avec « Réduire les animations », ni dans une section
// épinglée (son contenu tient en place).
import { reduced } from './motion';
import { ScrollTrigger, phone, tick } from './smooth';
import type { Ctx } from './page';

type It = { el: HTMLElement; k: number; inner: HTMLElement | null; anchor: number; top: number; h: number };

export function initSpeed(ctx: Ctx) {
  if (reduced() || phone()) return;
  const items: It[] = [];
  document.querySelectorAll<HTMLElement>('[data-speed], [data-speed-in]').forEach((el) => {
    if (el.closest('[data-pin]')) return;
    const inner = el.hasAttribute('data-speed-in') ? (el.firstElementChild as HTMLElement | null) : null;
    const k = parseFloat(el.dataset.speedIn ?? el.dataset.speed ?? '0');
    if (!k || (el.hasAttribute('data-speed-in') && !inner)) return;
    if (inner) { el.style.overflow = 'hidden'; inner.style.scale = String(1 + 2 * Math.abs(k)); }
    (inner ?? el).style.willChange = 'translate';
    items.push({ el, k, inner, anchor: 0, top: 0, h: 0 });
  });
  if (!items.length) return;

  const measure = () => items.forEach((it) => {
    if (!it.inner) it.el.style.translate = '';
    const r = it.el.getBoundingClientRect();
    it.top = r.top + scrollY; it.h = r.height;
    const maxY = document.documentElement.scrollHeight - innerHeight;
    it.anchor = it.top < innerHeight ? 0 : Math.min(maxY, it.top + r.height / 2 - innerHeight / 2);
  });
  let lastY = NaN;
  const apply = (force = false) => {
    const y = scrollY, H = innerHeight;
    if (!force && y === lastY) return;
    lastY = y;
    for (const it of items) {
      if (it.top > y + H * 1.6 || it.top + it.h < y - H * 0.6) continue;   // loin de l'écran : on n'y touche pas
      const d = y - it.anchor;
      if (it.inner) it.inner.style.translate = `0 ${(Math.max(-1, Math.min(1, d / H)) * it.k * it.h).toFixed(2)}px`;
      else it.el.style.translate = `0 ${(-d * it.k).toFixed(2)}px`;
    }
  };
  const refreshed = () => { measure(); apply(true); };
  ScrollTrigger.addEventListener('refresh', refreshed);
  ctx.cleanup(() => {
    ScrollTrigger.removeEventListener('refresh', refreshed);
    items.forEach((it) => { const t = it.inner ?? it.el; t.style.translate = ''; t.style.willChange = ''; if (it.inner) { it.inner.style.scale = ''; it.el.style.overflow = ''; } });
  });
  ctx.cleanup(tick(() => apply()));
  refreshed();
}
