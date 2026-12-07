// Menu fixe (Header.astro). Téléphone : « (menu) » ouvre un plein écran (rubriques en grand) ; Échap ou un lien le referme.
import { onPage } from '../page';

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

// le menu se referme à chaque changement de page
document.addEventListener('astro:before-swap', () => document.documentElement.classList.remove('menu-open'));

// Heure de Paris dans la barre (06/12) : heures et minutes, le deux-points bat à la seconde.
const fmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
onPage('[data-clock-head]', ({ signal }) => {
  const el = document.querySelector<HTMLElement>('[data-clock-head]')!;
  const hh = el.querySelector<HTMLElement>('.hh')!, mm = el.querySelector<HTMLElement>('.mm')!, cl = el.querySelector<HTMLElement>('.cl')!;
  const tick = () => {
    const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
    hh.textContent = p.hour; mm.textContent = p.minute; cl.style.opacity = +p.second % 2 ? '.3' : '1';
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
