// Étude de cas ([lang]/work/[slug].astro) : minimap des écrans, ajustement du texte, anneau « projet
// suivant », profondeur des images, légendes au survol, visionneuse. Les arrivées par un objet de la scène Projets et par
// « projet suivant » sont des transitions nommées (case-object, case-title) : le navigateur fait voyager l'objet ou le titre
// de sa place sur la page quittée jusqu'à sa place sur la page de garde.
import { navigate } from 'astro:transitions/client';
import { onPage } from '../page';
import { screens } from '../screens';
import { letters, reduced } from '../motion';

const CASE = /^\/(fr|en)\/work\/([^/]+)\/$/, STAGE = /^\/(fr|en)\/(work\/)?$/;
// retour vers la scène (page Projets ou accueil) : l'objet de la page de garde repart à sa place sur la scène — le nom est posé
// sur la page quittée avant le début de la transition (l'image de l'ancienne page est prise juste après la préparation)
document.addEventListener('astro:before-preparation', (e) => {
  const ev = e as Event & { to: URL };
  if (reduced() || !CASE.test(location.pathname) || !STAGE.test(ev.to.pathname)) return;
  const o = document.querySelector<HTMLElement>('[data-cobj] .shape'); if (o) o.style.viewTransitionName = 'case-object';
});
// noms de transition posés sur la page d'arrivée, le temps de l'échange (un seul élément par nom dans chaque page) ; retirés
// une fois la transition finie (la page suivante pourra les reprendre). Pas au chargement de la page (astro:page-load) : Astro
// l'envoie juste après l'échange, AVANT que le navigateur capture la page d'arrivée — le titre n'avait alors plus de nom et
// apparaissait d'un coup au lieu de voyager.
const clearNames = () => document.querySelectorAll<HTMLElement>('.case-h1 .vt, [data-cobj] .shape, .obj .shape').forEach((el) => (el.style.viewTransitionName = ''));
document.addEventListener('astro:before-swap', (e) => {
  const ev = e as Event & { from: URL; to: URL; info?: { next?: boolean; object?: { slug: string } }; newDocument: Document; viewTransition?: { finished: Promise<unknown> } };
  if (reduced()) return;
  ev.viewTransition?.finished.finally(clearNames);
  if (ev.info?.next) {
    // le titre arrive tout écrit (il a voyagé) : aucune apparition ne le touche, ni celle des écrans ni celle de la page de garde
    ev.newDocument.querySelector('.case-h1')?.setAttribute('data-still', '');
    const v = ev.newDocument.querySelector<HTMLElement>('.case-h1 .vt'); if (v) v.style.viewTransitionName = 'case-title';
  }
  if (ev.info?.object) { const o = ev.newDocument.querySelector<HTMLElement>(`[data-cobj][data-slug="${ev.info.object.slug}"] .shape`); if (o) o.style.viewTransitionName = 'case-object'; }
  // retour vers la scène : l'objet du projet quitté, sur la scène d'arrivée
  if (CASE.test(ev.from.pathname) && STAGE.test(ev.to.pathname)) {
    const o = ev.newDocument.querySelector<HTMLElement>(`[data-scene] .obj a[href="${ev.from.pathname}"]`)?.closest('.obj')?.querySelector<HTMLElement>('.shape');
    if (o) o.style.viewTransitionName = 'case-object';
  }
});

onPage('.screens-host.case', (ctx) => {
  // arrivée par « projet suivant » : la page de garde garde ses délais d'arrivée (le numéro et la fiche attendent le titre)
  document.documentElement.classList.toggle('case-next', !!ctx.info.next);
  ctx.cleanup(() => document.documentElement.classList.remove('case-next'));
  // ---------- minimap (essai huyml, 04/12 ; remplace le registre des rubriques) ----------
  // Ordinateur : une colonne de vignettes, une par écran, contre le bord droit ; un cadre entoure l'écran en cours et glisse
  // de l'un à l'autre. Elle n'apparaît que pendant un défilement ou quand la souris approche du bord droit, et s'efface
  // 1,4 s après. Un clic sur une vignette mène à son écran ; on peut aussi faire glisser le long de la colonne. Au survol,
  // le nom de la rubrique s'affiche à gauche, entre parenthèses. Vignette : la première image de l'écran, sinon un aplat.
  {
    const api = screens()!, host = api.host;
    const scr = [...host.querySelectorAll<HTMLElement>(':scope > .scr')].filter((s) => getComputedStyle(s).display !== 'none');
    const fr = document.documentElement.lang === 'fr';
    const name = (sc: HTMLElement, i: number) => {
      if (sc.classList.contains('s1')) return fr ? 'couverture' : 'cover';
      if (sc.classList.contains('nx')) return fr ? 'projet suivant' : 'next project';
      const l = sc.querySelector('.lab.par, .bl-lab'); return (l?.textContent || '').split(' — ')[0].trim().toLowerCase() || String(i + 1).padStart(2, '0');
    };
    if (scr.length >= 2 && matchMedia('(min-width: 761px)').matches) {
      const mm = ctx.own(document.createElement('nav'));
      mm.className = 'mmap'; mm.setAttribute('aria-label', fr ? 'Écrans' : 'Screens');
      // vignettes construites en DOM : une adresse d'image (SVG en ligne, guillemets) ne doit jamais casser le style
      scr.forEach((sc, i) => {
        const img = sc.querySelector<HTMLImageElement>('img:not(.ph img)');
        const src = img?.currentSrc || img?.src;
        const a = document.createElement('a');
        a.href = '#'; a.className = src ? 'mm-i' : 'mm-i mm-t'; a.dataset.i = String(i); a.setAttribute('aria-label', name(sc, i));
        if (src) a.style.backgroundImage = `url(${JSON.stringify(src)})`;
        mm.appendChild(a);
      });
      mm.insertAdjacentHTML('beforeend', '<span class="mm-f" aria-hidden="true"></span><span class="mm-n mono par" aria-hidden="true"></span>');
      document.body.appendChild(mm);
      const items = [...mm.querySelectorAll<HTMLElement>('.mm-i')], frame = mm.querySelector<HTMLElement>('.mm-f')!, tip = mm.querySelector<HTMLElement>('.mm-n')!;
      const place = (i: number) => { const it = items[i]; if (it) frame.style.transform = `translateY(${it.offsetTop}px)`; items.forEach((a, k) => a.toggleAttribute('aria-current', k === i)); };
      place(api.current());
      // apparition : pendant le défilement, à l'approche du bord droit ; effacement 1,4 s après
      let hideT = 0, over = false;
      const show = () => { mm.classList.add('on'); clearTimeout(hideT); hideT = window.setTimeout(() => { if (!over) mm.classList.remove('on'); }, 1400); };
      host.addEventListener('screens:leave', (e) => { place((e as CustomEvent).detail.to); show(); }, { signal: ctx.signal });
      host.addEventListener('screens:enter', (e) => place((e as CustomEvent).detail.index), { signal: ctx.signal });
      addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && innerWidth - e.clientX < 120) show(); }, { signal: ctx.signal });
      mm.addEventListener('pointerenter', () => { over = true; show(); });
      mm.addEventListener('pointerleave', () => { over = false; tip.classList.remove('on'); show(); });
      // nom de la rubrique au survol
      items.forEach((a) => a.addEventListener('pointerenter', () => { tip.textContent = a.getAttribute('aria-label') || ''; tip.style.transform = `translateY(${a.offsetTop + a.offsetHeight / 2}px)`; tip.classList.add('on'); }));
      // clic, ou glisser le long de la colonne : l'écran sous le pointeur
      let dragging = false;
      const at = (y: number) => { let k = 0; items.forEach((a, j) => { if (y >= a.getBoundingClientRect().top - 3) k = j; }); return k; };
      mm.addEventListener('click', (e) => e.preventDefault());
      mm.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; dragging = true; mm.setPointerCapture(e.pointerId); mm.classList.add('drag'); const k = at(e.clientY); if (k !== api.current()) api.go(k); });
      mm.addEventListener('pointermove', (e) => { if (!dragging) return; const k = at(e.clientY); if (k !== api.current()) { api.go(k); place(k); } });
      const end = () => { dragging = false; mm.classList.remove('drag'); };
      mm.addEventListener('pointerup', end); mm.addEventListener('pointercancel', end);
      // au clavier : chaque vignette est un lien
      items.forEach((a) => a.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); api.go(Number(a.dataset.i)); } }));
      mm.addEventListener('focusin', () => { over = true; show(); });
      mm.addEventListener('focusout', () => { over = false; show(); });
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

    // arrivée par « Projet suivant » : le titre a voyagé jusqu'à sa place (transition nommée) ; le reste de la page de garde
    // s'écrit derrière lui
    if (arriving) letters(api.el(0), 650);

    // arrivée par la molette depuis le projet précédent : l'élan du geste qui a ouvert la page ne doit pas faire sauter
    // la page de garde. La molette est ignorée tant que ce geste dure (au moins 0,9 s, puis jusqu'à 0,25 s de calme).
    if (arriving) {
      const t0 = performance.now();
      let lastW = t0;
      host.style.overflowY = 'hidden'; // défilement natif figé tant que dure l'élan du geste qui a ouvert la page
      const onW = () => { lastW = performance.now(); };
      addEventListener('wheel', onW, { passive: true, capture: true, signal: ctx.signal });
      const check = () => {
        const now = performance.now();
        if (now - t0 > 900 && now - lastW > 250) { host.style.overflowY = ''; removeEventListener('wheel', onW, { capture: true }); return; }
        ctx.timeout(check, 60);
      };
      check();
    }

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
      dispatchEvent(new CustomEvent('kk:sound', { detail: 'ring' }));
      fill.onfinish = open;
    };
    host.addEventListener('screens:enter', (e) => { if ((e as CustomEvent).detail.index === last) start(); });
    host.addEventListener('screens:leave', (e) => { if ((e as CustomEvent).detail.from === last) stop(); });
    host.addEventListener('screens:beyond', open);
    // projet précédent : geste vers le haut tout en haut de la page de garde, ou la flèche du libellé
    const prev = document.querySelector<HTMLAnchorElement>('[data-prev]');
    host.addEventListener('screens:above', () => { if (prev && !leaving) { leaving = true; navigate(prev.href); } });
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
    host.addEventListener('screens:enter', (e) => {
      const i = (e as CustomEvent).detail.index;
      api.el(i + 1)?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((m) => { m.loading = 'eager'; });
      if (!pre && i >= last - 2) { pre = true; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = ring.href; document.head.appendChild(l); }
    });
    api.el(1)?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((m) => { m.loading = 'eager'; });

    // (entrée des images : pilotée par le défilement, avec le texte — voir revealScrub dans motion.ts)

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
      }, { root: host, threshold: 0.5 })).observe(vp.closest('.scr')!);
      ctx.cleanup(() => { run = false; });
    });

    // ---------- palette et typos (components/case/Palette.astro) : à chaque arrivée sur l'écran, les couleurs montent de bas en
    // haut l'une après l'autre, puis les typos s'écrivent de gauche à droite ; rien de tout cela si « Réduire les animations »
    if (!reduced()) document.querySelectorAll<HTMLElement>('[data-k="charte"]').forEach((scr) => {
      const sws = [...scr.querySelectorAll<HTMLElement>('.sw')], type = [...scr.querySelectorAll<HTMLElement>('.tt, .abc')];
      const ease = 'cubic-bezier(.8, 0, .1, 1)';
      ctx.observe(new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        sws.forEach((s, i) => s.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, delay: 60 + i * 80, easing: ease, fill: 'backwards' }));
        type.forEach((t, i) => t.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, delay: 420 + i * 120, easing: ease, fill: 'backwards' }));
      }, { root: host, threshold: 0.5 })).observe(scr);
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
          dispatchEvent(new CustomEvent('kk:sound', { detail: 'key' }));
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
