// Sections d'une page ([data-screens] > .scr). Le document défile librement, lissé par Lenis (smooth.ts) ; ce module ne fait
// jamais défiler de lui-même, sauf sur demande (liens « Haut ↑ », ancres, section d'ouverture). Il suit :
//  - la section courante (celle qui passe le milieu de la fenêtre ; tout en bas, la dernière) : classes .on / .before,
//    html[data-screen], et l'événement screens:change { from, to } quand elle change ;
//  - la parallaxe (ordinateur, hors études de cas et sections épinglées).
// Une seule horloge (tick) et une seule mesure : les positions sont reprises à chaque recalcul de ScrollTrigger (refresh(),
// smooth.ts), qui suit déjà la taille de la fenêtre, les polices, les images et les épinglages.
// Les apparitions ne sont pas ici : chaque élément a son déclencheur ScrollTrigger (words.ts).
// Monté à chaque arrivée sur une page (page.ts), démonté à son départ.
import { reduced } from './motion';
import { ScrollTrigger, lenis, phone, scrollToY, tick } from './smooth';
import type { Ctx } from './page';

export type Screens = {
  go: (to: number) => void;
  current: () => number;
  count: number;
  el: (i: number) => HTMLElement;
  host: HTMLElement;
  start: () => void; // montre la page (fin de l'état masqué d'avant l'apparition)
};

let active: Screens | null = null;
// sections de la page affichée (null sur une page sans sections)
export const screens = () => active;

const PROJECT = /^\/(fr|en)\/work\/[^/]+\/$/;

// Section d'ouverture : même page redessinée (langue, passage du seuil téléphone) → la section quittée ; retour / avance /
// rechargement → la position rendue par le navigateur (-1 : on ne déplace rien) ; arrivée depuis une étude de cas sur une
// page qui n'en est pas une (Projets, accueil) → la section qui mène à ce projet ; ancre → sa section ; sinon la première.
function opening(ctx: Ctx, S: HTMLElement[]) {
  const clamp = (i: number) => Math.min(S.length - 1, Math.max(0, i));
  if (location.hash) { const i = S.findIndex((s) => s.id === location.hash.slice(1)); if (i >= 0) return i; }
  const keep = ctx.info.lang ?? ctx.info.keep;
  if (keep) return clamp(keep.screen);
  const reload = ctx.first && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
  if (ctx.type === 'traverse' || reload) return -1;
  if (ctx.from && PROJECT.test(ctx.from.pathname) && !PROJECT.test(location.pathname)) {
    const i = S.findIndex((s) => s.querySelector(`a[href="${ctx.from!.pathname}"]`));
    if (i >= 0) return i;
  }
  return 0;
}

export function initScreens(host: HTMLElement, ctx: Ctx): Screens {
  const { signal } = ctx;
  // sections affichées seulement (certaines n'existent que sur téléphone, d'autres que sur ordinateur) ; une section épinglée
  // est enveloppée par ScrollTrigger (.pin-spacer) : c'est l'enveloppe qui occupe sa place dans la page, c'est elle qu'on mesure
  const S = [...host.querySelectorAll<HTMLElement>(':scope > .scr, :scope > .pin-spacer > .scr')].filter((s) => getComputedStyle(s).display !== 'none');
  const box = (s: HTMLElement) => (s.parentElement?.classList.contains('pin-spacer') ? s.parentElement : s);
  const open = opening(ctx, S);
  let cur = Math.max(0, open);

  // haut de chaque section dans le document ; le pied de page (data-peek) se vise par le bas
  let T: number[] = [], B: number[] = [], H = 0, max = 0;
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  const measure = () => {
    H = innerHeight;
    max = document.documentElement.scrollHeight - H;
    T = S.map((s) => top(box(s)));
    B = S.map((s, i) => T[i] + box(s).offsetHeight);
  };
  const target = (i: number) => Math.max(0, Math.min(max, S[i].hasAttribute('data-peek') ? B[i] - H : T[i]));
  const nearest = (y: number) => {
    if (y >= max - 2) return S.length - 1;
    const mid = y + H / 2;
    let k = 0; T.forEach((t, i) => { if (t <= mid) k = i; });
    return k;
  };

  const place = () => {
    S.forEach((s, i) => { s.classList.toggle('on', i === cur); s.classList.toggle('before', i < cur); });
    document.documentElement.dataset.screen = String(cur);
    // les images des sections voisines se chargent d'avance : rien n'apparaît en retard à l'arrivée
    [cur - 1, cur + 1, cur + 2].forEach((i) => S[i]?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((im) => { if (im.checkVisibility()) im.loading = 'eager'; }));
  };

  // Parallaxe — règle du site : les objets bougent, les documents (texte, images d'étude, vignettes dans le texte) restent
  // fixes. Seuls les éléments marqués data-par (le nom de l'accueil) sont décalés selon la distance de leur section au haut de
  // la fenêtre ; ordinateur seulement, jamais dans une section épinglée (son contenu tient en place).
  const noPar = reduced() || phone();
  const PAR = '[data-par]';
  const parEls = S.map((s) => (noPar || s.hasAttribute('data-pin') ? [] : [...s.querySelectorAll<HTMLElement>(PAR)].map((el) => ({ el, k: Number(el.dataset.par || 80) }))));
  const parallax = (y: number) => S.forEach((_, i) => {
    const d = T[i] - y, live = Math.abs(d) < H * 1.1 && Math.abs(d) > 0.5;
    parEls[i].forEach(({ el, k }) => (el.style.translate = live ? `0 ${((d / H) * k).toFixed(2)}px` : ''));
  });

  // suivi, sur l'horloge commune (même image que Lenis et ScrollTrigger)
  let lastY = NaN;
  const follow = (force = false) => {
    const y = scrollY;
    if (!force && y === lastY) return;
    lastY = y;
    const n = nearest(y);
    if (n !== cur) { const from = cur; cur = n; place(); host.dispatchEvent(new CustomEvent('screens:change', { detail: { from, to: n } })); }
    parallax(y);
  };
  ctx.cleanup(tick(() => follow()));
  // positions reprises après chaque recalcul (fenêtre, polices, images, épinglages)
  const relayout = () => { measure(); follow(true); };
  ScrollTrigger.addEventListener('refresh', relayout);
  ctx.cleanup(() => ScrollTrigger.removeEventListener('refresh', relayout));

  // une iframe du même site (générateur) ne retient pas la molette : elle fait défiler la page
  host.querySelectorAll('iframe').forEach((f) => f.addEventListener('load', () => {
    try { f.contentWindow?.addEventListener('wheel', (e) => lenis ? lenis.scrollTo(lenis.targetScroll + (e as WheelEvent).deltaY) : scrollBy({ top: (e as WheelEvent).deltaY }), { passive: true }); } catch { /* autre origine */ }
  }, { signal }));

  // aller à une section (liens « Haut ↑ », ancres)
  function go(to: number) {
    if (to < 0 || to >= S.length) return;
    scrollToY(target(to), !reduced());
  }
  // liens [data-go] (phase de capture : avant le routeur du site, qui ignore alors le lien)
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('[data-go]') as HTMLElement | null;
    if (!a) return;
    e.preventDefault();
    go(Number(a.dataset.go));
  }, { signal, capture: true });

  document.documentElement.classList.add('screens');
  ctx.cleanup(() => { document.documentElement.classList.remove('screens'); delete document.documentElement.dataset.screen; });
  const settle = () => { measure(); if (open > 0) scrollToY(target(open), false); cur = nearest(scrollY); place(); follow(true); };
  settle();
  // polices arrivées (premier chargement) : la section d'ouverture est reprise à sa vraie place
  if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!signal.aborted) settle(); });

  const start = () => { document.documentElement.classList.remove('rv-pre'); };
  active = { go, current: () => cur, count: S.length, el: (i) => S[i], host, start };
  ctx.cleanup(() => { active = null; });
  return active;
}
