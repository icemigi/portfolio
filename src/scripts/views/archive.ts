// Page Archive ([lang]/archive.astro, 06/12) : la bande horizontale (défilement lissé par Lenis, à l'horizontale ; la
// molette verticale est acceptée), la barre de progression et le compteur, l'apparition des pièces, la pièce en grand.
// Téléphone : la colonne défile avec la page (défilement global, scripts/smooth.ts).
import Lenis from 'lenis';
import { onPage } from '../page';
import { reduced } from '../motion';
import { mountArchiveGL } from './archive-gl';
import { tick } from '../smooth';

onPage('[data-band]', (ctx) => {
  const arc = document.querySelector<HTMLElement>('[data-arc]')!;
  const band = document.querySelector<HTMLElement>('[data-band]')!;
  const bar = document.querySelector<HTMLElement>('[data-bar]')!;
  const count = document.querySelector<HTMLElement>('[data-count]')!;
  const items = [...band.querySelectorAll<HTMLElement>('.pc')];
  const N = items.length, P = (n: number) => String(n).padStart(2, '0');
  const phone = matchMedia('(max-width: 760px)').matches;

  // apparition : chaque pièce se dévoile en entrant dans l'écran (une fois)
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { root: phone ? null : arc, rootMargin: '0px 4% 0px 0px' });
  items.forEach((it) => io.observe(it));
  ctx.signal.addEventListener('abort', () => io.disconnect());
  if (phone) return;

  // défilement horizontal lissé, propre à la bande (la page elle-même ne défile pas)
  const lenis = new Lenis({ wrapper: arc, content: band, orientation: 'horizontal', gestureOrientation: 'both', autoRaf: false, lerp: reduced() ? 1 : .1 });
  // avancé par l'horloge unique du site (smooth.ts), avant le dessin de la toile qui lit sa position
  ctx.cleanup(tick((t) => lenis.raf(t * 1000)));
  ctx.signal.addEventListener('abort', () => lenis.destroy());
  let cur = -1;
  const at = () => {                                                     // la pièce sous le premier tiers de l'écran
    const x = arc.scrollLeft + innerWidth / 3;
    let k = 0; for (let i = 0; i < N; i++) if (items[i].offsetLeft <= x) k = i;
    return k;
  };
  const sync = () => {
    bar.style.transform = `scaleX(${lenis.limit ? (lenis.animatedScroll / lenis.limit).toFixed(4) : 0})`;
    const k = at(); if (k !== cur) { cur = k; count.textContent = `${P(k + 1)} / ${P(N)}`; }
  };
  lenis.on('scroll', sync); sync();

  // déformation selon la vitesse (d'après melon.studio) : en WebGL, la bande se courbe vraiment (archive-gl.ts) ; sans
  // WebGL, repli en CSS — les images se penchent dans le sens du défilement et s'écrasent un peu, puis se redressent
  if (!reduced() && !mountArchiveGL({ arc, band, items, lenis, signal: ctx.signal })) {
    let d = 0, raf = 0;
    const tick = () => {
      const goal = Math.max(-1, Math.min(1, lenis.velocity / 40));
      d += (goal - d) * .12;
      band.style.setProperty('--sk', `${(-d * 7).toFixed(2)}deg`); band.style.setProperty('--sq', (1 - Math.abs(d) * .06).toFixed(3));
      raf = Math.abs(d) > .002 || Math.abs(goal) > .002 ? requestAnimationFrame(tick) : 0;
    };
    lenis.on('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); });
    ctx.signal.addEventListener('abort', () => cancelAnimationFrame(raf));
  }
  const goTo = (k: number) => lenis.scrollTo(items[Math.max(0, Math.min(N - 1, k))].offsetLeft - parseFloat(getComputedStyle(band).paddingLeft), { duration: reduced() ? 0 : .9 });

  // la pièce en grand
  const lb = document.querySelector<HTMLElement>('[data-lb]')!, big = lb.querySelector<HTMLImageElement>('[data-big]')!, cap = lb.querySelector<HTMLElement>('[data-cap]')!;
  const data = JSON.parse(document.getElementById('archive-data')!.textContent || '{}') as { caps: string[]; srcs: string[] };
  let open = -1;
  const show = (i: number) => {
    open = (i + N) % N; big.src = data.srcs[open]; cap.textContent = `${P(open + 1)} — ${data.caps[open]}`;
    lb.hidden = false; lenis.stop(); document.documentElement.classList.add('lb-on'); history.replaceState(null, '', `#${P(open + 1)}`);
  };
  const hide = () => { if (open < 0) return; goTo(open); open = -1; lb.hidden = true; lenis.start(); document.documentElement.classList.remove('lb-on'); history.replaceState(null, '', location.pathname); };
  band.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLElement>('[data-open]'); if (!a) return; e.preventDefault(); show(+a.dataset.open!); }, { signal: ctx.signal });
  lb.querySelector('[data-close]')!.addEventListener('click', hide, { signal: ctx.signal });
  lb.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => b.addEventListener('click', () => show(open + +b.dataset.step!), { signal: ctx.signal }));
  addEventListener('keydown', (e) => {
    if (open >= 0) {
      if (e.key === 'Escape') hide(); else if (e.key === 'ArrowRight') show(open + 1); else if (e.key === 'ArrowLeft') show(open - 1);
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
  }, { signal: ctx.signal });
  // adresse d'une pièce (#07) : on l'ouvre en grand
  const h = parseInt(location.hash.slice(1), 10);
  if (h >= 1 && h <= N) show(h - 1);
});
