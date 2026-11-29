// Son (validé, palette v2) : synthétisé dans le navigateur, aucun fichier, très discret.
// Actif par défaut (il démarre au premier geste, règle des navigateurs) ; le bouton du menu le coupe (choix mémorisé). Coupé quand l'onglet est caché.
// Les autres scripts demandent un son par : dispatchEvent(new CustomEvent('kk:sound', { detail: 'pick' })).
let ctx: AudioContext | null = null, master: GainNode | null = null, NB: AudioBuffer | null = null;
let on = true; // actif par défaut ; « off » seulement si le visiteur l'a coupé
try { on = localStorage.getItem('kk-sound') !== 'off'; } catch { /* */ }

const init = () => {
  if (ctx) return;
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  NB = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
};
const env = (g: GainNode, t: number, a: number, peak: number, r: number) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
const tone = (f: number, { type = 'sine' as OscillatorType, a = 0.002, r = 0.08, v = 0.05, to = 0, at = 0 } = {}) => {
  const c = ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + r);
  env(g, t, a, v, r); o.connect(g).connect(master!); o.start(t); o.stop(t + a + r + 0.05);
};
const noise = ({ f = 2000, q = 1, a = 0.005, r = 0.1, v = 0.05, to = 0, type = 'bandpass' as BiquadFilterType, at = 0 } = {}) => {
  const c = ctx!, t = c.currentTime + at, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
  s.buffer = NB; bp.type = type; bp.Q.value = q; bp.frequency.setValueAtTime(f, t); if (to) bp.frequency.exponentialRampToValueAtTime(to, t + a + r);
  env(g, t, a, v, r); s.connect(bp).connect(g).connect(master!); s.start(t, Math.random()); s.stop(t + a + r + 0.05);
};

type Opt = { at?: number; span?: number; v?: number; ev?: [number, string, number?][] };
// Palette v3 (22/11) : un son par micro-interaction, tous de la même famille (bruit filtré, sinus courts, très bas niveau).
//   texte    type (lettre), word (début de mot, un peu plus plein), note (aparté mono, plus aigu et plus sec), name (lettre du
//            titre qui se fixe), label (libellé mono : un reflet), rewind (texte qui se rembobine : frottement grave)
//   images   pop (vignette qui éclôt : petite bulle montante), reveal (image qui se découvre sous son masque : souffle qui monte,
//            sur la durée du masque)
//   défilement tick / notch (molette, cran d'arrivée), swipe (doigt : un glissé d'air, selon la vitesse)
//   clics    (23/11 : plus de notes graves, « ça fait batterie » ; un tic sec et, au plus, une note aiguë très douce)
//            nav (lien interne : tic et note claire), out (lien externe : la note monte), press (bouton « (…) + »),
//            click (autres boutons), slide (carrousel feuilleté à la main), theme (nuit : ça descend ; jour : ça monte),
//            copy (adresse copiée), open / close (menu), dev (mode développeur)
//   objets   pick / drop (attraper, poser un objet), thud (l'objet du contact touche le sol), zoom (aperçu du Lab qui
//            grandit), bubble (message de la bulle d'accueil), flip (portrait), key (spécimen), ring (minuteur)
const S: Record<string, (o: Opt) => void> = {
  hover: () => noise({ f: 5200, q: 6, r: 0.03, v: 0.03 }),
  click: () => noise({ f: 3600, q: 7, a: 0.001, r: 0.012, v: 0.011 }),
  // une frappe toutes les ~45 ms entre l'apparition de la première lettre et celle de la dernière
  letters: ({ at = 0, span = 0.4 }) => {
    const n = Math.max(3, Math.min(18, Math.round(span / 0.045)));
    for (let i = 0; i < n; i++) noise({ f: 3800 + Math.random() * 1500, q: 10, a: 0.002, r: 0.014, v: 0.016, at: at + (span * i) / n + Math.random() * 0.012 });
  },
  // ---- texte (repères exacts : motion.ts)
  type: ({ v = 1, at = 0 }) => noise({ f: 3900 + Math.random() * 1300, q: 11, a: 0.001, r: 0.012, v: 0.015 * v, at }),
  word: ({ v = 1, at = 0 }) => { noise({ f: 3300 + Math.random() * 900, q: 9, a: 0.001, r: 0.016, v: 0.019 * v, at }); tone(210 + Math.random() * 30, { a: 0.001, r: 0.02, v: 0.006 * v, at }); },
  note: ({ v = 1, at = 0 }) => noise({ f: 6800 + Math.random() * 1200, q: 16, a: 0.001, r: 0.008, v: 0.011 * v, at }),
  name: ({ v = 1, at = 0 }) => { noise({ f: 2500 + Math.random() * 500, q: 7, a: 0.001, r: 0.022, v: 0.024 * v, at }); tone(150, { a: 0.001, r: 0.03, v: 0.01 * v, to: 120, at }); },
  label: ({ at = 0 }) => tone(1480, { a: 0.004, r: 0.07, v: 0.006, at }),
  rewind: () => noise({ f: 1500 + Math.random() * 400, q: 5, a: 0.001, r: 0.014, v: 0.009 }),
  // ---- images
  pop: ({ at = 0 }) => { tone(480, { a: 0.004, r: 0.09, v: 0.02, to: 780, at }); noise({ f: 2600, q: 3, a: 0.002, r: 0.02, v: 0.008, at }); },
  reveal: ({ span = 0.7, at = 0 }) => noise({ f: 500, to: 3200, q: 0.9, a: span * 0.55, r: span * 0.45, v: 0.014, at }),
  // ---- défilement au doigt
  swipe: ({ v = 0.6 }) => noise({ f: 2600, to: 500, q: 0.8, a: 0.025, r: 0.2 + 0.1 * v, v: 0.02 + 0.02 * v, type: 'lowpass' }),
  // ---- clics
  nav: () => { noise({ f: 4200, q: 9, a: 0.001, r: 0.008, v: 0.009 }); tone(1320, { a: 0.002, r: 0.07, v: 0.0055 }); },
  out: () => { noise({ f: 4200, q: 9, a: 0.001, r: 0.008, v: 0.009 }); tone(1320, { a: 0.002, r: 0.09, v: 0.005, to: 1760 }); },
  press: () => { noise({ f: 3000, q: 7, a: 0.001, r: 0.01, v: 0.011 }); tone(1760, { a: 0.002, r: 0.06, v: 0.0045, at: 0.03 }); },
  slide: () => noise({ f: 3600, to: 1900, q: 2.5, a: 0.003, r: 0.06, v: 0.012 }),
  theme: ({ v = 1 }) => { const [a, b] = v > 0 ? [330, 620] : [620, 330]; tone(a, { a: 0.01, r: 0.32, v: 0.016, to: b }); tone(a * 1.5, { a: 0.01, r: 0.26, v: 0.006, to: b * 1.5, at: 0.04 }); },
  // menu plein écran : un rideau d'air qui s'ouvre (monte) ou se ferme (descend), et un petit appui
  open: () => { noise({ f: 1800, to: 4200, q: 1.2, a: 0.05, r: 0.1, v: 0.008 }); tone(990, { a: 0.002, r: 0.08, v: 0.0045, at: 0.04 }); },
  close: () => { noise({ f: 4200, to: 1800, q: 1.2, a: 0.04, r: 0.1, v: 0.008 }); tone(740, { a: 0.002, r: 0.08, v: 0.0045, at: 0.03 }); },
  // Lab : l'aperçu qui grandit jusqu'au plein cadre (650 ms) avant d'ouvrir la pièce
  zoom: () => { noise({ f: 400, to: 4200, q: 1.1, a: 0.5, r: 0.2, v: 0.016 }); tone(140, { a: 0.4, r: 0.25, v: 0.01, to: 280 }); },
  // accueil : la bulle a fini d'écrire, le message tombe
  bubble: () => { tone(990, { a: 0.003, r: 0.06, v: 0.012 }); tone(740, { a: 0.003, r: 0.09, v: 0.012, at: 0.06 }); },
  // contact : l'objet qui tombe touche le sol
  thud: () => { tone(90, { a: 0.002, r: 0.16, v: 0.04, to: 55 }); noise({ f: 500, q: 1, a: 0.002, r: 0.06, v: 0.02, type: 'lowpass' }); },
  // mode développeur : un bip carré, montant à l'allumage, descendant à l'arrêt
  dev: ({ v = 1 }) => { const [a, b] = v > 0 ? [440, 880] : [880, 440]; tone(a, { type: 'square', a: 0.002, r: 0.04, v: 0.006 }); tone(b, { type: 'square', a: 0.002, r: 0.05, v: 0.006, at: 0.06 }); },
  copy: () => { tone(880, { a: 0.003, r: 0.05, v: 0.014 }); tone(1320, { a: 0.003, r: 0.08, v: 0.012, at: 0.07 }); },
  pick: () => tone(120, { a: 0.02, r: 0.14, v: 0.03, to: 160 }),
  drop: () => tone(120, { a: 0.003, r: 0.09, v: 0.035, to: 80 }),
  ring: () => tone(220, { a: 3.3, r: 0.2, v: 0.012, to: 330 }),
  // molette à crans : un clic sec et aigu + un petit choc grave ; v (0..1) suit la vitesse ; hauteur légèrement variable (jamais mécanique)
  tick: ({ v = 0.7 }) => {
    noise({ f: 2300 + Math.random() * 700, q: 9, a: 0.001, r: 0.011, v: 0.022 * v });
    tone(92 + Math.random() * 10, { a: 0.001, r: 0.018, v: 0.009 * v });
  },
  // dernier cran, à l'arrivée d'un écran : un peu plus mat et plus bas
  notch: () => { noise({ f: 1700, q: 4, a: 0.002, r: 0.026, v: 0.022 }); tone(130, { a: 0.002, r: 0.05, v: 0.02, to: 98 }); },
  // volte-face du portrait : un souffle qui passe, et le cadre qui se pose
  flip: () => { noise({ f: 1800, to: 350, q: .7, a: .12, r: .26, v: .024, type: 'lowpass', at: .08 }); tone(150, { a: .003, r: .07, v: .02, to: 110, at: .5 }); },
  // touche : la fiche spécimen change de lettre
  key: () => noise({ f: 4200 + Math.random() * 900, q: 12, a: 0.001, r: 0.012, v: 0.014 }),
};
// garde-fou : jamais plus d'un clic de molette toutes les 26 ms (au-delà, on entendrait un bourdonnement, plus une molette) (un trackpad rapide en enverrait des dizaines d'un coup)
let lastTick = 0;
// texte : une lettre toutes les ~34 ms au plus (≈ 30 par seconde : un frémissement de plume, pas un bourdonnement) ; chaque son
// joué tombe sur une lettre qui apparaît vraiment. Un genre à part pour les apartés et le titre (ils se chevauchent avec le texte).
const RATE: Record<string, [string, number]> = { type: ['t', 34], word: ['t', 34], rewind: ['t', 40], note: ['n', 34], name: ['m', 40], label: ['l', 50], pop: ['p', 25] };
const last: Record<string, number> = {};
export const play = (name: string, o: Opt = {}) => {
  if (!on || !ctx || document.hidden) return;
  if (name === 'tick' || name === 'key') { const t = performance.now(); if (t - lastTick < 26) return; lastTick = t; }
  const r = RATE[name];
  if (r && !o.at) { const t = performance.now(); if (t - (last[r[0]] || 0) < r[1]) return; last[r[0]] = t; }
  if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); return; } // pas encore réveillé (aucun geste) : on n'empile pas de sons en attente (réveil refusé si la page part : sans suite)
  if (name === 'seq') return seq(o.ev || []);
  S[name]?.(o);
};
// Suite de repères programmée d'un coup sur l'horloge audio (texte qui s'écrit seul : motion.ts, letters) : chaque lettre à son
// instant exact (ms depuis maintenant), avec le même plafond par genre ; la latence de sortie est retranchée, le son ne traîne pas.
const seq = (ev: [number, string, number?][]) => {
  const lat = (ctx!.outputLatency || ctx!.baseLatency || 0), keep: Record<string, number> = {};
  for (const [ms, k, d] of ev) {
    const at = Math.max(0, ms / 1000 - lat), r = RATE[k];
    if (r) { if (at - (keep[r[0]] ?? -1) < r[1] / 1000) continue; keep[r[0]] = at; }
    S[k]?.({ at, span: d ? d / 1000 : undefined });
  }
};

// bouton du menu (recréé à chaque page : libellé posé à chaque montage, clic écouté sur le document)
// trompette héraldique à fanion (Header.astro) : l'état ne change que aria-pressed, le dessin reste, si bien que le passage
// d'un état à l'autre s'anime (global.css : traits de son, fanion) ; le libellé reste lisible par les lecteurs d'écran
export const soundLabel = () => document.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((btn) => {
  btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? btn.dataset.on! : btn.dataset.off!); btn.title = btn.getAttribute('aria-label')!;
});
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('[data-sound]')) return;
  on = !on; try { localStorage.setItem('kk-sound', on ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  soundLabel(); if (on) { init(); ctx!.resume().then(() => play('click')).catch(() => {}); } // le clic sur le bouton est lui-même le geste qui réveille
  // la sonnerie : le fanion claque (seulement au clic, pas au chargement d'une page où le son est déjà actif)
  const btn = (e.target as Element).closest<HTMLElement>('[data-sound]')!;
  if (on) { btn.classList.remove('blow'); void btn.offsetWidth; btn.classList.add('blow'); } else btn.classList.remove('blow');
});
// le contexte audio est créé à l'avance, dans un temps mort (le créer pendant le premier geste figeait ce geste ~200 ms sur téléphone) ;
// il naît suspendu, et le navigateur exige un geste pour le réveiller : le premier geste ne fait plus que ce réveil, instantané
if (on) { const warm = () => init(); 'requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 1500); }
// Réveil : le navigateur n'accepte de lancer le son qu'après un vrai geste (clic, touche, doigt levé). Un appui du doigt
// (pointerdown) n'en est pas encore un : l'écoute reste donc en place à chaque geste tant que le son ne tourne pas vraiment
// (avant, elle partait au premier appui et le son restait muet jusqu'au rechargement). La molette ne compte jamais comme geste.
const WAKE = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
const wake = () => {
  if (!on) return;
  init();
  if (ctx!.state === 'running') { WAKE.forEach((t) => removeEventListener(t, wake, true)); return; }
  ctx!.resume().then(() => { if (ctx!.state === 'running') WAKE.forEach((t) => removeEventListener(t, wake, true)); }).catch(() => {});
};
WAKE.forEach((t) => addEventListener(t, wake, { capture: true, passive: true }));

// micro-interactions
const TARGET = 'a, button, [role="button"]';
document.addEventListener('pointerover', (e) => {
  if ((e as PointerEvent).pointerType !== 'mouse') return;
  const el = (e.target as Element).closest?.(TARGET);
  const from = (e.relatedTarget as Element | null)?.closest?.(TARGET);
  if (el && el !== from) play('hover');
});
// un son par sorte de clic : le bouton son (sa propre sonnerie), l'adresse (copiée : site.ts), le thème (après bascule),
// le carrousel feuilleté, les boutons « (…) + », les liens (internes : nav ; vers un autre site : out), le reste
const kind = (el: Element) => {
  if (el.matches('[data-sound], [data-own-sound], a[href^="mailto:"]')) return ''; // data-own-sound : la page joue le sien (Lab, objets)
  if (el.matches('[data-theme-toggle]')) return 'theme';
  if (el.matches('[data-card]')) return 'slide';
  if (el.matches('.bp')) return 'press';
  if (el instanceof HTMLAnchorElement) return el.target === '_blank' || (el.host && el.host !== location.host) ? 'out' : 'nav';
  return 'click';
};
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest?.(TARGET);
  const k = el && kind(el);
  if (!k) return;
  if (k === 'theme') setTimeout(() => play('theme', { v: document.documentElement.dataset.theme === 'nuit' ? -1 : 1 }));
  else play(k);
});
// doigt : un glissé d'air à chaque geste qui fait défiler (pas les simples appuis), plus fort s'il est vif
let tY = 0, tT = -1e9;
// objets qu'on attrape (scène des projets, « ce que j'aime »), ticket à gratter : le doigt ne fait pas défiler, pas de glissé
const DRAG = '[data-scene], [data-likes], canvas';
let tOff = false;
addEventListener('touchstart', (e) => { tY = e.touches[0].clientY; tT = performance.now(); tOff = !!(e.target as Element).closest?.(DRAG); }, { passive: true, capture: true });
addEventListener('touchmove', () => { tT = performance.now(); }, { passive: true, capture: true });
addEventListener('touchend', (e) => {
  const d = Math.abs(e.changedTouches[0].clientY - tY), dt = performance.now() - tT;
  if (!tOff && d > 40 && dt < 700) play('swipe', { v: Math.min(1, d / dt / 1.5) });
}, { passive: true, capture: true });
// défilement libre (écran plus haut que la fenêtre, pages longues) : un cran tous les 56 px parcourus
const CRAN = 56;
const run = new WeakMap<Element, { y: number; a: number }>();
document.addEventListener('scroll', (e) => {
  const el = e.target === document ? document.scrollingElement : (e.target as Element);
  if (!(el instanceof Element) || el.matches('.screens-host')) return;
  const y = el.scrollTop, r = run.get(el);
  if (!r) { run.set(el, { y, a: 0 }); return; }
  r.a += Math.abs(y - r.y); r.y = y;
  if (r.a >= CRAN) { r.a %= CRAN; if (performance.now() - tT > 1500) play('tick', { v: 0.55 }); } // au doigt : le glissé suffit
}, { capture: true, passive: true });
addEventListener('kk:sound', (e) => { const d = (e as CustomEvent).detail; if (typeof d === 'string') play(d); else play(d.name, d); });
document.addEventListener('visibilitychange', () => { if (!ctx) return; (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
// retour sur le site depuis un autre (page servie depuis le cache du navigateur) : le contexte audio revient endormi, on le relance
addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted && ctx && on && !document.hidden) ctx.resume().catch(() => {}); });
