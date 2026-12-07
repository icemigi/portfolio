// Projets (components/ProjectLine.astro, accueil et page Projets) : grille simple (07/12). Les objets respirent un peu et
// traînent légèrement derrière la vitesse du défilement (horloge et vélocité communes, smooth.ts), seulement à l'écran.
import { onPage } from '../page';
import { reduced } from '../motion';
import { ScrollTrigger, tick, velocity } from '../smooth';

onPage('[data-pline]', (ctx) => {
  if (reduced()) return;
  const sec = document.querySelector<HTMLElement>('[data-pline]')!;
  const bobs = [...sec.querySelectorAll<HTMLElement>('[data-bob]')];
  let on = false, sv = 0;
  const vis = ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: (s) => { on = s.isActive; } });
  ctx.cleanup(() => vis.kill());
  ctx.cleanup(tick((t) => {
    if (!on) return;
    sv += (Math.max(-40, Math.min(40, velocity())) - sv) * .1;
    bobs.forEach((b, i) => { b.style.transform = `translateY(${(Math.sin(t * .9 + i * 1.7) * 5 + sv * (.4 + (i % 4) * .15)).toFixed(1)}px) rotate(${(Math.sin(t * .5 + i) * 1.2).toFixed(2)}deg)`; });
  }));
});
