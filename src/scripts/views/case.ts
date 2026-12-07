// Étude de cas ([lang]/work/[slug].astro) : registre des rubriques, ajustement du texte, anneau « projet suivant » (il se
// remplit quand on arrive en bas, puis ouvre le projet suivant ; le titre voyage jusqu'à la page d'arrivée), captures qui
// défilent en boucle, palette, avant / après. Section courante : screens.ts (screens:change).
import { navigate } from 'astro:transitions/client';
import { onPage } from '../page';
import { screens } from '../screens';
import { reduced } from '../motion';

// Arrivée par « projet suivant » : le titre de la page quittée devient celui de la page d'arrivée (transition nommée
// case-title). Le nom est posé sur la page d'arrivée le temps de l'échange (un seul élément par nom dans chaque page), puis
// retiré une fois la transition finie. Pas au chargement de la page (astro:page-load) : Astro l'envoie juste après l'échange,
// AVANT que le navigateur capture la page d'arrivée — le titre n'aurait plus de nom et apparaîtrait d'un coup.
const clearNames = () => document.querySelectorAll<HTMLElement>('.case-h1 .vt').forEach((el) => (el.style.viewTransitionName = ''));
document.addEventListener('astro:before-swap', (e) => {
  const ev = e as Event & { info?: { next?: boolean }; newDocument: Document; viewTransition?: { finished: Promise<unknown> } };
  if (reduced() || !ev.info?.next) return;
  ev.viewTransition?.finished.finally(clearNames);
  // le titre arrive tout écrit (il a voyagé) : aucune apparition ne le touche
  ev.newDocument.querySelector('.case-h1')?.setAttribute('data-still', '');
  const v = ev.newDocument.querySelector<HTMLElement>('.case-h1 .vt'); if (v) v.style.viewTransitionName = 'case-title';
});

onPage('.screens-host.case', (ctx) => {
  // arrivée par « projet suivant » : la page de garde garde ses délais d'arrivée (le numéro et la fiche attendent le titre)
  document.documentElement.classList.toggle('case-next', !!ctx.info.next);
  ctx.cleanup(() => document.documentElement.classList.remove('case-next'));
  // ---------- registre des rubriques (14/11) ----------
  // Une ligne fixe en bas de l'écran, centrée : les rubriques de l'étude dans l'ordre (en bref · contexte · enjeu…),
  // comme les titres courants d'un livre. La rubrique de l'écran en cours est entre parenthèses orange ; chaque mot mène à son
  // écran. Masquée sur la page de garde et sur l'écran « projet suivant ».
  {
    const api = screens()!, host = api.host;
    const scr = Array.from({ length: api.count }, (_, i) => api.el(i)); // mêmes sections, même ordre que screens.ts
    const name = (sc: HTMLElement) => { const l = sc.querySelector('.lab.par'); return (l?.textContent || '').split(' — ')[0].trim().toLowerCase(); };
    const rubs: { k: string; i: number }[] = [], of: number[] = [];
    scr.forEach((sc, i) => {
      if (sc.classList.contains('s1') || sc.classList.contains('nx')) { of.push(-1); return; }
      // les écrans de médias illustrent la rubrique qui les précède : ils s'y rattachent
      const k = name(sc); if (!k || sc.hasAttribute('data-media')) { of.push(Math.max(0, rubs.length - 1)); return; }
      if (!rubs.length || rubs[rubs.length - 1].k !== k) rubs.push({ k, i });
      of.push(rubs.length - 1);
    });
    if (rubs.length >= 2) {
    const nav = document.createElement('nav'); nav.className = 'reg mono'; nav.setAttribute('aria-label', document.documentElement.lang === 'fr' ? 'Rubriques' : 'Sections');
    nav.innerHTML = rubs.map((r, k) => `<a href="#" data-go="${r.i}" data-k="${k}">${r.k}</a>`).join('<span aria-hidden="true">·</span>');
    document.body.appendChild(ctx.own(nav));
    const links = [...nav.querySelectorAll<HTMLElement>('a')];
    const set = (i: number) => {
      const k = of[i] ?? -1;
      nav.classList.toggle('on', k >= 0);
      links.forEach((a, j) => a.toggleAttribute('aria-current', j === k));
    };
    set(api.current());
    host.addEventListener('screens:change', (e) => set((e as CustomEvent).detail.to));
    }
  }

  {
    const api = screens()!;
    const host = document.querySelector<HTMLElement>('[data-screens]')!;
    const last = api.count - 1;
    const ring = document.querySelector<HTMLAnchorElement>('[data-next]')!;
    const arc = document.querySelector<SVGCircleElement>('[data-arc]')!;
    const RING = 3500;
    let fill: Animation | null = null;
    const arriving = !!ctx.info.next;

    // texte : s'il ne tient pas dans son écran (téléphone, fenêtre basse), il descend par paliers jusqu'à tenir
    const fit = () => document.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
      const scr = el.closest<HTMLElement>('.scr')!;
      const big = el.classList.contains('idx') ? [...el.querySelectorAll<HTMLElement>('h3')] : [el];
      if (!big.length) return;
      big.forEach((b) => { b.style.fontSize = ''; });
      const min = innerWidth <= 760 ? 13 : 15;
      const over = () => scr.scrollHeight > scr.clientHeight + 2;
      let f = parseFloat(getComputedStyle(big[0]).fontSize);
      while (over() && f > min) { f -= 1; big.forEach((b) => { b.style.fontSize = f + 'px'; }); }
    });
    // titres de la page de garde et du projet suivant : réduits s'ils dépassent la largeur (même règle, même taille d'une page à l'autre)
    const fitTitle = () => document.querySelectorAll<HTMLElement>('.case-h1, .next-title').forEach((h) => {
      const v = h.querySelector<HTMLElement>('.vt');
      if (!v) return;
      h.style.fontSize = '';
      const room = h.clientWidth, w = v.getBoundingClientRect().width;
      if (w > room) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * room / w * 0.98 + 'px';
    });
    let ft = 0;
    const refit = () => { fitTitle(); fit(); };
    if (!arriving) refit(); else fit();
    if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!ctx.signal.aborted) fit(); });
    addEventListener('resize', () => { clearTimeout(ft); ft = ctx.timeout(refit, 150); }, { signal: ctx.signal });

    // ouverture du projet suivant : le titre « projet suivant » devient le titre de la page d'arrivée (transition nommée,
    // voir plus haut) ; le bandeau et le dernier écran s'écartent comme un rideau ([slug].astro)
    let leaving = false;
    const open = () => {
      if (leaving) return;
      leaving = true;
      const v = document.querySelector<HTMLElement>('.next-title .vt'), band = document.querySelector<HTMLElement>('.nx');
      const above = band?.previousElementSibling as HTMLElement | null;
      if (!reduced()) {
        if (v) v.style.viewTransitionName = 'case-title';
        if (band) band.style.viewTransitionName = 'case-band'; // sort par le bas ([slug].astro)
        if (above) above.style.viewTransitionName = 'case-out'; // sort par le haut
      }
      navigate(ring.href, { info: { next: true } });
    };
    const stop = () => { if (fill) { fill.onfinish = null; fill.cancel(); fill = null; } };
    const start = () => {
      stop();
      if (reduced()) return; // pas d'ouverture automatique : l'anneau s'ouvre au clic
      fill = arc.animate([{ strokeDashoffset: 339.3 }, { strokeDashoffset: 0 }], { duration: RING, easing: 'linear', fill: 'forwards' });
      if (document.hidden) fill.pause();
      
      fill.onfinish = open;
    };
    host.addEventListener('screens:change', (e) => { const { from, to } = (e as CustomEvent).detail; if (to === last) start(); else if (from === last) stop(); });
    // Échap : retour à la page Projets (l'objet repart à sa place sur la scène) — sauf menu ouvert
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return; // Échap déjà pris (menu, mode dev) : on reste
      navigate(`/${document.documentElement.lang === 'fr' ? 'fr' : 'en'}/work/`);
    }, { signal: ctx.signal });
    ring.addEventListener('click', (e) => { e.preventDefault(); open(); });
    document.addEventListener('visibilitychange', () => { if (!fill) return; document.hidden ? fill.pause() : fill.play(); }, { signal: ctx.signal });
    document.addEventListener('click', (e) => { if (!(e.target as Element).closest('[data-next]')) stop(); }, { capture: true, signal: ctx.signal });
    ctx.cleanup(stop);
    if (api.current() === last) start();

    // préchargement : les images de l'écran d'après, et la page du projet suivant à l'approche de la fin
    let pre = false;
    host.addEventListener('screens:change', (e) => {
      const i = (e as CustomEvent).detail.to;
      api.el(i + 1)?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((m) => { m.loading = 'eager'; });
      if (!pre && i >= last - 2) { pre = true; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = ring.href; document.head.appendChild(l); }
    });
    api.el(1)?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((m) => { m.loading = 'eager'; });

    // ---------- captures très hautes (pages web entières) : un plan de showreel qui parcourt la page, en boucle ----------
    // Un seul mouvement continu, jamais arrêté : de longs ralentis (la page glisse lentement) coupés de traversées rapides, et de
    // temps en temps un petit retour en arrière ; la vitesse rejoint chaque nouvelle consigne en douceur (lissage exponentiel),
    // d'où des accélérations et freinages sans à-coup. Près du bas, à la fin d'un ralenti : la page descend jusqu'à son bas, s'y
    // tient un instant, puis un grand défilement rapide la ramène en haut (accélère puis freine), et le plan reprend. Seulement tant que l'écran est à l'écran ; immobile si « Réduire les animations ».
    // data-shot="groupe" : les captures d'un même groupe partagent un seul mouvement (la première le mène, les autres la suivent)
    // data-motion="swipe" (un fil de téléphone) : des gestes de doigt, chacun un déplacement réglé (une poussée : départ vif, long
    // freinage d'élan ; parfois un petit retour vers le haut ; en bas, le retour en haut en ease-in-out), posés sur un très lent
    // glissement vers le bas qui ne s'arrête jamais : entre deux gestes, le fil ralentit sans jamais s'immobiliser.
    const shotGroups = new Map<string, HTMLElement[]>();
    if (!reduced()) document.querySelectorAll<HTMLElement>('[data-shot]').forEach((vp) => {
      const key = vp.dataset.shot;
      if (key) { const g = shotGroups.get(key); if (g) { g.push(vp); return; } shotGroups.set(key, [vp]); }
      const img = vp.firstElementChild as HTMLElement; // ce qui défile
      const movers = () => (key ? shotGroups.get(key)!.map((v) => v.firstElementChild as HTMLElement) : [img]);
      const rnd = (a: number, b: number) => a + Math.random() * (b - a);
      const TAU = 0.22; // temps de réponse de la vitesse (s)
      const io = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2); // ease-in-out (cubique)
      const flick = (p: number) => io(p ** 0.7); // ease-in-out avancé : la vitesse culmine tôt, l'élan freine longtemps
      const swipe = vp.dataset.motion === 'swipe';
      type Mode = 'slow' | 'fast' | 'back';
      let y = 0, v = 0, aim = 0, mode: Mode = 'fast', until = 0, last = 0, raf = 0, run = false, vt = 0;
      const pace = parseFloat(vp.dataset.pace || '') || 1;
      // déplacement réglé (descente jusqu'au bas, retour en haut) : de from à to, puis une attente (hold) avant la suite
      type Tween = { from: number; to: number; t0: number; dur: number; hold: number; ease: (p: number) => number };
      let tw: Tween | null = null;
      const DRIFT = 0.05; // glissement de fond du swipe, en hauteurs d'écran par seconde
      // prochain geste du doigt (swipe), depuis y ; le glissement s'ajoute pendant le geste et la pause qui le suit (hold)
      const gesture = (max: number, H: number): Tween => {
        const room = max - y, hold = rnd(700, 1300), slide = (DRIFT * H * hold) / 1000;
        if (room < slide + 0.15 * H) { const dur = rnd(1300, 1600); return { from: y, to: -(DRIFT * H * dur) / 1000, t0: vt, dur, hold, ease: io }; } // retour en haut
        if (y > H && Math.random() < 0.18) return { from: y, to: y - rnd(0.25, 0.5) * H, t0: vt, dur: rnd(600, 800), hold, ease: flick };
        const d = Math.min(room - slide - 0.1 * H, rnd(0.6, 1.4) * H), dur = 750 + (Math.max(0, d) / H) * 350;
        return { from: y, to: y + d - (DRIFT * H * dur) / 1000, t0: vt, dur, hold, ease: flick };
      };
      const frame = (now: number) => {
        raf = 0;
        if (!run) return;
        const real = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        const dt = real * pace; vt += dt * 1000; // horloge du plan : data-pace="0.5" le joue deux fois plus lentement
        const H = vp.clientHeight, max = Math.max(0, img.offsetHeight - H);
        if (max) {
          if (swipe && !tw) tw = gesture(max, H);
          if (tw) {
            const p = Math.min(1, (vt - tw.t0) / tw.dur);
            y = tw.from + (Math.min(tw.to, max) - tw.from) * tw.ease(p);
            if (swipe) y = Math.min(max, Math.max(0, y + (DRIFT * H * (vt - tw.t0)) / 1000));
            if (vt >= tw.t0 + tw.dur + tw.hold) {
              if (swipe) tw = gesture(max, H);
              else if (tw.to > 0) tw = { from: y, to: 0, t0: vt, dur: Math.min(1700, 700 + y * 0.12), hold: 0, ease: io }; // le grand retour en haut
              else { tw = null; v = aim = 0.1 * H; mode = 'slow'; until = vt + rnd(900, 1300); }
            }
          } else {
            if (vt >= until) {
              const room = max - y;
              if (mode !== 'slow') { mode = 'slow'; aim = rnd(0.06, 0.13) * H; until = vt + rnd(1100, 1800); }
              else if (room <= 1.6 * H) { tw = { from: y, to: max, t0: vt, dur: 500 + room * 0.35, hold: rnd(700, 1000), ease: io }; v = 0; } // jusqu'au bas de la page
              else if (y > H && Math.random() < 0.22) { mode = 'back'; aim = -rnd(0.5, 0.9) * H; until = vt + rnd(320, 460); } // petit retour en arrière
              else { mode = 'fast'; aim = rnd(2.4, 3.4) * H; until = vt + rnd(380, 560); }
            }
            if (!tw) {
              v += (aim - v) * (1 - Math.exp(-dt / TAU));
              y = Math.min(max, Math.max(0, y + v * dt));
            }
          }
          for (const m of movers()) m.style.transform = `translate3d(0, ${(-y).toFixed(1)}px, 0)`;
        }
        raf = ctx.raf(frame);
      };
      ctx.observe(new IntersectionObserver(([e]) => {
        run = e.isIntersecting; last = 0;
        if (run && tw) tw = { ...tw, from: y, t0: vt }; // reprise : le déplacement repart d'où il en était
        if (run && !raf) raf = ctx.raf(frame);
      }, { rootMargin: '-25% 0px' })).observe(vp.closest('.scr')!);
      ctx.cleanup(() => { run = false; });
    });

    // ---------- palette et typos (components/case/Palette.astro) : à la première arrivée sur l'écran, les couleurs montent de bas en
    // haut l'une après l'autre, puis les typos s'écrivent de gauche à droite ; rien de tout cela si « Réduire les animations »
    if (!reduced()) document.querySelectorAll<HTMLElement>('[data-k="charte"]').forEach((scr) => {
      const sws = [...scr.querySelectorAll<HTMLElement>('.sw')], type = [...scr.querySelectorAll<HTMLElement>('.tt, .abc')];
      const ease = 'cubic-bezier(.8, 0, .1, 1)';
      const io = ctx.observe(new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect(); // une seule fois
        sws.forEach((s, i) => s.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, delay: 60 + i * 80, easing: ease, fill: 'backwards' }));
        type.forEach((t, i) => t.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, delay: 420 + i * 120, easing: ease, fill: 'backwards' }));
      }, { rootMargin: '-25% 0px' }));
      io.observe(scr);
      // au survol (souris), chaque lettre des typos se remélange comme le titre de l'accueil (views/home.ts) : quelques signes
      // de la même typo, centrés sur la lettre, puis elle revient ; une lettre en cours ne se relance pas
      if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      // chasse de chaque signe, par style de police (Palette.astro : <script data-adv="style">)
      const ADV = Object.fromEntries([...scr.querySelectorAll<HTMLElement>('[data-adv]')].map((el) => [el.dataset.adv!, JSON.parse(el.textContent!) as Record<string, number>]));
      scr.querySelectorAll<HTMLElement>('.ty').forEach((ty) => {
        const busy = new WeakSet<Element>();
        ty.addEventListener('pointerover', (e) => {
          const g = (e.target as Element).closest('.gl'), use = g?.querySelector('use');
          if (!g || !use || busy.has(g)) return;
          const c = (g as SVGGElement).dataset.c!, x = +(g as SVGGElement).dataset.x!, href = use.getAttribute('href')!, font = g.closest<SVGElement>('svg')!.dataset.font!;
          const adv = ADV[font], pool = Object.keys(adv);
          busy.add(g);
          
          let t = 0, last = '';
          const tick = () => {
            if (t >= 300) { use.setAttribute('href', href); use.setAttribute('x', String(x)); ctx.timeout(() => busy.delete(g), 120); return; }
            let r; do r = pool[(Math.random() * pool.length) | 0]; while (r === last || r === c); last = r;
            use.setAttribute('href', `#g-${font}-${r.codePointAt(0)}`); use.setAttribute('x', String(x + (adv[c] - adv[r]) / 2));
            const gap = 40 + 55 * (t / 300) ** 2; t += gap; ctx.timeout(tick, gap);
          };
          tick();
        }, { signal: ctx.signal });
      });
    });

    // ---------- avant / après à volet (components/case/Compare.astro) : le curseur déplace le volet ----------
    document.querySelectorAll<HTMLElement>('[data-cmp]').forEach((box) => {
      const input = box.querySelector('input')!;
      input.addEventListener('input', () => box.style.setProperty('--x', `${input.value}%`), { signal: ctx.signal });
    });
  }
});
