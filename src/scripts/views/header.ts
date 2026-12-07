// Menu fixe (Header.astro). Téléphone : « (menu) » ouvre un plein écran (rubriques en grand) ; Échap ou un lien le referme.
import { onPage } from '../page';
import { reduced } from '../motion';
import { gsap } from '../smooth';

onPage('[data-burger]', ({ signal }) => {
  const b = document.querySelector<HTMLButtonElement>('[data-burger]')!;
  const nav = document.getElementById('site-nav');
  if (!nav) return;
  const set = (o: boolean) => {
    document.documentElement.classList.toggle('menu-open', o);
    b.setAttribute('aria-expanded', String(o)); (b.querySelector('.bl') || b).textContent = o ? b.dataset.close! : b.dataset.open!; b.classList.toggle('bx', o);
    
    if (o) nav.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => set(b.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && b.getAttribute('aria-expanded') === 'true') { e.preventDefault(); set(false); b.focus(); } }, { signal });
  matchMedia('(min-width: 761px)').addEventListener('change', (m) => { if (m.matches) set(false); }, { signal });
});
// Haut de la page quitté (html.away) : le métier et l'heure de la barre s'effacent (global.css). Sur toutes les pages.
onPage(null, ({ signal }) => {
  const root = document.documentElement;
  const set = () => root.classList.toggle('away', scrollY > 24);
  set();
  addEventListener('scroll', set, { passive: true, signal });
  signal.addEventListener('abort', () => root.classList.remove('away'));
});

// Bloc de fin de page (.fin) : dévoilé en parallaxe, lié au défilement (dans les deux sens) — son contenu part la moitié de sa
// hauteur plus haut et rejoint sa place quand la page arrive en bas : il remonte moins vite que la page, comme posé dessous.
onPage('.fin', (ctx) => {
  if (reduced()) return;
  document.querySelectorAll<HTMLElement>('.fin').forEach((fin) => {
    const tw = gsap.fromTo([...fin.children], { y: () => -fin.offsetHeight * 0.5 }, { y: 0, ease: 'none',
      scrollTrigger: { trigger: fin, start: 'top bottom', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
    ctx.cleanup(() => { tw.scrollTrigger?.kill(); tw.kill(); });
  });
});

// le menu se referme à chaque changement de page
document.addEventListener('astro:before-swap', () => document.documentElement.classList.remove('menu-open'));

// Heure de Paris dans la barre (06/12) : heures et minutes, le deux-points bat à la seconde.
const fmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
// (la même heure dans le pied de page : [data-clock-foot])
onPage('[data-clock-head], [data-clock-foot]', ({ signal }) => {
  const els = [...document.querySelectorAll<HTMLElement>('[data-clock-head], [data-clock-foot]')];
  const tick = () => {
    const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
    els.forEach((el) => { el.querySelector('.hh')!.textContent = p.hour; el.querySelector('.mm')!.textContent = p.minute; (el.querySelector('.cl') as HTMLElement).style.opacity = +p.second % 2 ? '.3' : '1'; });
  };
  tick();
  const id = setInterval(tick, 1000);
  signal.addEventListener('abort', () => clearInterval(id));
});

// Ligne fixe du bas (disponibilité, langue, affichage) : elle s'efface quand le pied de page est à l'écran, qui
// reprend les mêmes colonnes sur une seule ligne (Footer.astro) — jamais deux lignes l'une sur l'autre.
onPage('.ft', ({ signal }) => {
  const root = document.documentElement, seen = new Set<Element>();
  const io = new IntersectionObserver((es) => {
    for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    root.classList.toggle('ft-on', seen.size > 0);
  });
  document.querySelectorAll('.ft').forEach((f) => io.observe(f));
  signal.addEventListener('abort', () => { io.disconnect(); root.classList.remove('ft-on'); });
});
