// Titre géant (Giant.astro) : le crénage. À l'arrivée sur son écran (.scr.on, posé par screens.ts), les lettres paraissent très
// espacées, puis se calent une à une, de gauche à droite, avec un léger dépassement et un clic ; au départ, elles se desserrent
// et s'effacent ensemble. Avec « Réduire les animations » : le titre paraît simplement (Giant.astro).
import { onPage } from '../page';
import { reduced } from '../motion';

const SPREAD = 0.32;  // écart de départ entre deux lettres voisines, en em
const HOLD = 260;     // temps avant que la première lettre se cale, ms
const STEP = 85;      // décalage entre deux lettres, ms
const SNAP = 420;     // durée du calage d'une lettre, ms

onPage('.giant', (ctx) => {
  if (reduced()) return;
  document.querySelectorAll<HTMLElement>('.giant').forEach((el) => {
    const scr = el.closest<HTMLElement>('.scr');
    if (!scr) return;
    const letters = [...el.children] as HTMLElement[];
    let on = false, anims: Animation[] = [], token = 0;
    const offset = (i: number) => (i - (letters.length - 1) / 2) * SPREAD * parseFloat(getComputedStyle(el).fontSize);
    const play = (now: boolean) => {
      if (now === on) return;
      on = now;
      const t = ++token;
      anims.forEach((a) => a.cancel());
      if (on) {
        anims = letters.map((s, i) => {
          const hold = HOLD + i * STEP, dur = hold + SNAP, dx = offset(i);
          // un clic quand la lettre arrive à sa place (sauf si on a déjà quitté l'écran)
          ctx.timeout(() => { if (t === token) dispatchEvent(new CustomEvent('kk:sound', { detail: 'click' })); }, hold + SNAP * 0.75);
          return s.animate([
            { opacity: 0, transform: `translateX(${dx}px)` },
            { opacity: 1, transform: `translateX(${dx}px)`, offset: Math.min(0.35, hold / dur) * 0.6 },
            { opacity: 1, transform: `translateX(${dx}px)`, offset: hold / dur, easing: 'cubic-bezier(.3, 1.3, .5, 1)' },
            { opacity: 1, transform: 'translateX(0)' },
          ], { duration: dur, fill: 'forwards' });
        });
      } else {
        anims = letters.map((s, i) => s.animate(
          [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${offset(i) * 0.7}px)` }],
          { duration: 420, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
        ));
      }
    };
    ctx.observe(new MutationObserver(() => play(scr.classList.contains('on')))).observe(scr, { attributes: true, attributeFilter: ['class'] });
    ctx.cleanup(() => anims.forEach((a) => a.cancel()));
    if (scr.classList.contains('on')) ctx.timeout(() => play(true), 400);
  });
});
