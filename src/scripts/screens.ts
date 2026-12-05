// Sections (rework, 06/12/2026 : plus de défilement forcé) : le document défile librement, avec le défilement natif du
// navigateur (inertie, vitesse du geste, clavier, barre d'adresse du téléphone, retour arrière). Chaque section fait au moins
// la hauteur de la fenêtre et peut être plus haute. Le script ne fait jamais défiler lui-même, sauf sur demande (flèche,
// liens « Haut ↑ », langue) : il suit la position pour la section courante (celle qui passe le milieu de la fenêtre),
// l'apparition des textes, la parallaxe et les événements screens:leave / screens:enter / screens:beyond / screens:above.
// Monté à chaque arrivée sur une page (page.ts), démonté à son départ.
import { reduced, revealScrub } from './motion';
import type { Ctx } from './page';

export type Screens = {
  go: (to: number) => void;
  current: () => number;
  count: number;
  el: (i: number) => HTMLElement;
  host: HTMLElement;
  start: (delay?: number) => void; // joue l'apparition de la section ouverte
};

let active: Screens | null = null;
// sections de la page affichée (null sur une page sans sections)
export const screens = () => active;

const PROJECT = /^\/(fr|en)\/work\/[^/]+\/$/;

// Section d'ouverture : changement de langue → la section quittée ; retour / avance / rechargement → la position rendue par
// le navigateur (-1 : on ne déplace rien) ;
// arrivée depuis une étude de cas sur une page qui n'en est pas une (Projets, accueil) → la section qui mène à ce projet ;
// ancre → sa section ; sinon la première.
function opening(ctx: Ctx, S: HTMLElement[]) {
  const clamp = (i: number) => Math.min(S.length - 1, Math.max(0, i));
  if (location.hash) { const i = S.findIndex((s) => s.id === location.hash.slice(1)); if (i >= 0) return i; }
  if (ctx.info.lang) return clamp(ctx.info.lang.screen);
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
  // sections affichées seulement (certaines n'existent que sur téléphone, d'autres que sur ordinateur)
  const S = [...host.querySelectorAll<HTMLElement>(':scope > .scr')].filter((s) => getComputedStyle(s).display !== 'none');
  const header = document.querySelector<HTMLElement>('.site-header');
  const open = opening(ctx, S);
  let cur = Math.max(0, open);

  // flèche « il y a une suite » (en bas à droite) ; un clic mène à la section suivante
  const arrow = S.length > 1 ? ctx.own(document.createElement('button')) : null;
  if (arrow) {
    arrow.type = 'button'; arrow.className = 'more-arrow mono';
    arrow.setAttribute('aria-label', document.documentElement.lang === 'fr' ? 'Section suivante' : 'Next section');
    arrow.innerHTML = '<span aria-hidden="true">↓</span>';
    arrow.addEventListener('click', () => go(cur + 1));
    document.body.appendChild(arrow);
  }
  const emit = (name: string, detail: object) => host.dispatchEvent(new CustomEvent(name, { detail }));

  // haut de chaque section dans le document ; le pied de page (data-peek) se vise par le bas
  let T: number[] = [], B: number[] = [], H = 0, max = 0;
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  const measure = () => {
    H = innerHeight;
    max = document.documentElement.scrollHeight - H;
    T = S.map(top);
    B = S.map((s, i) => T[i] + s.offsetHeight);
  };
  const target = (i: number) => Math.max(0, Math.min(max, S[i].hasAttribute('data-peek') ? B[i] - H : T[i]));
  // section courante : celle qui passe le milieu de la fenêtre ; tout en bas, la dernière
  const nearest = (y: number) => {
    if (y >= max - 2) return S.length - 1;
    const mid = y + H / 2;
    let k = 0; T.forEach((t, i) => { if (t <= mid) k = i; });
    return k;
  };

  const place = () => {
    S.forEach((s, i) => { s.classList.toggle('on', i === cur); s.classList.toggle('before', i < cur); });
    header?.classList.toggle('solid', scrollY > 8);
    document.documentElement.dataset.screen = String(cur);
    if (arrow) arrow.hidden = cur >= S.length - 1 || host.hasAttribute('data-no-arrow');
    // les images des sections voisines se chargent d'avance : rien n'apparaît en retard à l'arrivée
    [cur - 1, cur + 1, cur + 2].forEach((i) => S[i]?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((im) => { if (im.checkVisibility()) im.loading = 'eager'; }));
  };

  // apparition des textes : le défilement la déclenche, elle se joue dans le temps, avec sa vraie durée. Une section qui entre
  // dans le cadre (par le bas ou par le haut) joue son apparition en entier, depuis là où elle en est ; une section qui
  // repart par le bas (on remonte) la joue à l'envers, plus vite ; une section qui sort par le haut (on descend) reste écrite ;
  // sortie du cadre, elle est remise à zéro, prête à rejouer. Les sections sont préparées une seule fois (texte découpé en
  // lettres) ; ensuite on ne règle que l'instant de leur apparition.
  type Ctl = { total: number; text: number; set: (t: number) => void; cancel: () => void; t: number; target: number; raf: number; d?: number };
  const ctl = new Map<HTMLElement, Ctl>();
  const BACK = 2.2; // vitesse du rembobinage
  const run = (c: Ctl) => {
    if (c.raf) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last; last = now;
      if (c.target > c.t) c.t = Math.min(c.target, c.t + dt);
      else if (c.target < c.t) c.t = Math.max(c.target, (c.t > c.text ? c.text : c.t) - dt * BACK); // à l'envers : depuis la dernière lettre écrite
      c.set(c.t);
      c.raf = c.t !== c.target ? ctx.raf(step) : 0;
    };
    c.raf = ctx.raf(step);
  };
  const aim = (c: Ctl, to: number) => { if (c.target === to) return; c.target = to; run(c); };
  const make = (s: HTMLElement): Ctl => { const c = { ...revealScrub(s), t: 0, target: 0, raf: 0 }; ctl.set(s, c); return c; };
  ctx.cleanup(() => ctl.forEach((c) => c.cancel()));
  // changement de langue : la page s'ouvre telle quelle, sans apparition
  const animate = !reduced() && !ctx.info.lang;
  const prepare = () => { if (animate) S.forEach((s) => { if (!s.hasAttribute('data-still') && !ctl.has(s)) make(s); }); };
  const fontsReady = document.fonts.status === 'loaded';
  if (fontsReady) prepare();
  const scrub = (y: number) => {
    if (!animate) return;
    ctl.forEach((c, s) => {
      if (s === S[cur] && c.d === undefined) return;               // section d'ouverture : son apparition part de start()
      const i = S.indexOf(s), t = T[i] - y, b = B[i] - y;           // haut et bas de la section dans la fenêtre
      const ad = Math.max(0, t);                                    // distance du haut de la section au haut de la fenêtre
      const coming = c.d === undefined || ad < c.d, going = c.d !== undefined && ad > c.d;
      c.d = ad;
      if (t >= H || b <= 0) { cancelAnimationFrame(c.raf); c.raf = 0; c.target = 0; if (c.t) { c.t = 0; c.set(0); } return; } // hors du cadre : prête à rejouer
      if (t <= 0 || coming) aim(c, c.total);                        // elle entre, elle est posée, ou elle sort par le haut : l'apparition se joue / reste écrite
      else if (going) aim(c, 0);                                    // elle repart par le bas (on remonte) : elle se rembobine
    });
  };

  // parallaxe : ordinateur seulement ; images (et data-par) décalées selon la distance de leur section au haut de la fenêtre
  const phone = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const PAR = '.vi, .door, [data-par]';
  const parEls = S.map((s) => (phone ? [] : [...s.querySelectorAll<HTMLElement>(PAR)].map((el) => ({ el, k: Number(el.dataset.par || 80) }))));
  const parallax = (y: number) => S.forEach((_, i) => {
    const d = T[i] - y, live = Math.abs(d) < H * 1.1 && Math.abs(d) > 0.5;
    parEls[i].forEach(({ el, k }) => (el.style.translate = live ? `0 ${((d / H) * k).toFixed(2)}px` : ''));
  });

  // suivi du défilement : section courante (screens:leave dès qu'elle change), puis screens:enter à l'arrêt
  let raf = 0, idle = 0, settled = true;
  const onScroll = () => {
    if (raf) return;
    raf = ctx.raf(() => {
      raf = 0;
      const y = scrollY;
      const n = nearest(y);
      if (n !== cur) { emit('screens:leave', { from: cur, to: n }); cur = n; }
      place(); parallax(y); scrub(y);
      settled = false;
      clearTimeout(idle);
      idle = ctx.timeout(arrive, 140); // (scrollend n'existe pas partout : on attend 140 ms de calme)
    });
  };
  const arrive = () => {
    if (settled) return;
    settled = true;
    cur = nearest(scrollY); place();
    emit('screens:enter', { index: cur });
  };
  addEventListener('scroll', onScroll, { passive: true, signal });

  // aller à une section (flèche, liens « Haut ↑ ») : défilement doux du navigateur
  function go(to: number) {
    if (to >= S.length) { emit('screens:beyond', { from: cur }); return; }
    if (to < 0) return;
    scrollTo({ top: target(to), behavior: reduced() ? 'auto' : 'smooth' });
  }

  // au-delà de la fin (études de cas : ouvrir le projet suivant) : un geste vers le bas alors qu'on est déjà tout en bas
  let push = 0, pushT = 0, beyondT = 0;
  const beyond = (d: number) => {
    if (scrollY < max - 2 || d <= 0) { push = 0; return; }
    const now = performance.now();
    if (now - pushT > 300) push = 0;
    pushT = now; push += d;
    if (push > 140 && now - beyondT > 1200) { beyondT = now; push = 0; emit('screens:beyond', { from: cur }); }
  };
  // en deçà du début (études de cas : ouvrir le projet précédent) : un geste vers le haut alors qu'on est déjà tout en haut
  let pull = 0, pullT = 0, aboveT = 0;
  const above = (d: number) => {
    if (scrollY > 2 || d >= 0) { pull = 0; return; }
    const now = performance.now();
    if (now - pullT > 300) pull = 0;
    pullT = now; pull -= d;
    if (pull > 140 && now - aboveT > 1200) { aboveT = now; pull = 0; emit('screens:above', { from: cur }); }
  };
  // gestes de bord désarmés à l'arrivée sur la page : l'élan du geste qui l'a ouverte ne doit pas en ouvrir une autre —
  // ils s'arment après 0,9 s, une fois ce geste fini (250 ms sans molette) ou un nouveau doigt posé
  const born = performance.now();
  let armed = false, lastWheel = born;
  const edge = (d: number) => { if (armed) { beyond(d); above(d); } };
  addEventListener('wheel', (e) => {
    const now = performance.now();
    if (!armed && now - born > 900 && now - lastWheel > 250) armed = true;
    lastWheel = now;
    if (!(e.target as Element | null)?.closest?.('[data-own-wheel]')) edge(e.deltaY);
  }, { passive: true, signal });
  let ty = 0;
  addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; if (performance.now() - born > 400) armed = true; }, { passive: true, signal });
  addEventListener('touchmove', (e) => { const y = e.touches[0].clientY; if (!(e.target as Element | null)?.closest?.('[data-own-touch]')) edge(ty - y); ty = y; }, { passive: true, signal });

  // une iframe du même site (générateur) ne doit pas bloquer le défilement : sa molette fait défiler la page
  host.querySelectorAll('iframe').forEach((f) => f.addEventListener('load', () => {
    try { f.contentWindow?.addEventListener('wheel', (e) => scrollBy({ top: (e as WheelEvent).deltaY }), { passive: true }); } catch { /* autre origine */ }
  }));

  // liens « Haut ↑ » et ancres internes (phase de capture : avant le routeur du site, qui ignore alors le lien)
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('[data-go]') as HTMLElement | null;
    if (!a) return;
    e.preventDefault();
    go(Number(a.dataset.go));
  }, { signal, capture: true });

  // la fenêtre change de taille (y compris la barre d'adresse du téléphone) : on remesure, sans jamais déplacer la page ;
  // de même quand le contenu change de hauteur (images, polices)
  let rz = 0;
  const relayout = () => { measure(); parallax(scrollY); scrub(scrollY); };
  const later = () => { cancelAnimationFrame(rz); rz = ctx.raf(relayout); };
  addEventListener('resize', later, { signal });
  ctx.observe(new ResizeObserver(later)).observe(host);

  document.documentElement.classList.add('screens');
  ctx.cleanup(() => { document.documentElement.classList.remove('screens'); delete document.documentElement.dataset.screen; });
  measure();
  if (open > 0) scrollTo({ top: target(open), behavior: 'instant' });
  cur = nearest(scrollY);
  place();
  // les sections hors du cadre restent cachées (instant 0) ; la section ouverte attend start() pour jouer son apparition
  scrub(scrollY);
  // polices arrivées (premier chargement) : mesures refaites, sections préparées
  if (!fontsReady) document.fonts.ready.then(() => { if (signal.aborted) return; measure(); if (open > 0) scrollTo({ top: target(open), behavior: 'instant' }); cur = nearest(scrollY); place(); prepare(); scrub(scrollY); });

  // apparition de la section ouverte (déjà préparée et cachée) : traitée comme si elle venait d'entrer dans le cadre
  const start = (delay = 150) => {
    const begin = () => { const c = ctl.get(S[cur]); document.documentElement.classList.remove('rv-pre'); if (!c) return; c.d = 0; ctx.timeout(() => aim(c, c.total), delay); };
    if (document.fonts.status === 'loaded' && (ctl.has(S[cur]) || !animate || S[cur].hasAttribute('data-still'))) begin();
    else document.fonts.ready.then(() => { if (!signal.aborted) begin(); });
  };

  active = { go, current: () => cur, count: S.length, el: (i) => S[i], host, start };
  ctx.cleanup(() => { active = null; });
  return active;
}
