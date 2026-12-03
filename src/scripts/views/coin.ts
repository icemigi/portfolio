// La pièce (Coin.astro, À propos, écran Parcours) : le logo, tel quel, en fausse 3D. L'image du logo est projetée sur un disque
// qui tourne (transformation affine = projection exacte d'un disque plat), avec sa tranche, une ombre de lumière selon
// l'inclinaison et son ombre portée. La physique est en 3D : lancée, elle monte vers l'œil, tourne, retombe sur sa tranche,
// rebondit en tintant et se couche en tournoyant sur face ou pile (le même logo, vu de dos). Un clic sans geste la lance sur place.
// Repère : x à droite, y vers le bas (comme l'écran), z vers l'œil ; unités = px d'écran.
import { onPage } from '../page';
import { reduced } from '../motion';

const G = 2600;          // pesanteur vers la table, px/s²
const D = 1600;          // distance de la caméra à la page, px
const THICK = 0.085;     // épaisseur, en fraction du rayon
const MAX = 2200;        // vitesse maximale au lancer, px/s

type V3 = [number, number, number];
type Q = [number, number, number, number]; // w, x, y, z
const qmul = (a: Q, b: Q): Q => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const qnorm = (q: Q): Q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qaxis = (ax: V3, ang: number): Q => { const s = Math.sin(ang / 2), l = Math.hypot(...ax) || 1; return [Math.cos(ang / 2), (ax[0] / l) * s, (ax[1] / l) * s, (ax[2] / l) * s]; };
const qmat = ([w, x, y, z]: Q) => [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]; // colonnes (mat3 GLSL)
const normal = (q: Q): V3 => { const m = qmat(q); return [m[6], m[7], m[8]]; }; // l'axe de la pièce dans le monde (3e colonne)
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

onPage('[data-coin]', (ctx) => {
  const cv = document.querySelector<HTMLCanvasElement>('[data-coin]');
  const tip = document.querySelector<HTMLElement>('[data-coin-say]');
  const scr = cv?.closest<HTMLElement>('.scr');
  if (!cv || !tip || !scr || reduced()) return;
  const g = cv.getContext('2d')!;
  const say = JSON.parse(cv.dataset.say || '{}') as { face: string; pile: string; hint: string };
  const sound = (name: string) => dispatchEvent(new CustomEvent('kk:sound', { detail: name }));

  // les deux faces : le logo tel quel ; pile = le même, un ton plus sombre (vu de dos, il se lit en miroir)
  const S = 512;
  let face: HTMLCanvasElement | null = null, pile: HTMLCanvasElement | null = null;
  const build = (img: HTMLImageElement) => {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    face = mk(); face.getContext('2d')!.drawImage(img, 0, 0, S, S);
    pile = mk(); const pc = pile.getContext('2d')!;
    pc.drawImage(img, 0, 0, S, S); pc.globalCompositeOperation = 'source-atop'; pc.fillStyle = 'rgba(0,0,0,.14)'; pc.fillRect(0, 0, S, S);
  };

  // état : position (z = hauteur au-dessus de la page), vitesse, orientation, vitesse angulaire (monde)
  let W = 0, H = 0, R = 60, dpr = 1;
  let p: V3 = [0, 0, 0], v: V3 = [0, 0, 0], q: Q = qaxis([0, 0, 1], -0.25), w: V3 = [0, 0, 0];
  let held = false, rest = true, told = false;
  const fit = () => {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    R = Math.max(50, Math.min(76, W * .048));
    p[0] = Math.min(Math.max(p[0], R), W - R); p[1] = Math.min(Math.max(p[1], R), H - R);
  };
  const scale = (z: number) => D / (D - z); // grossissement en perspective (au centre de l'écran)
  const screenOf = (): [number, number] => { const k = scale(p[2]); return [W / 2 + (p[0] - W / 2) * k, H / 2 + (p[1] - H / 2) * k]; };

  const L: V3 = (() => { const l = Math.hypot(-.45, -.7, .75); return [-.45 / l, -.7 / l, .75 / l] as V3; })();
  const draw = () => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!face || !pile) return;
    // ombre portée : plus large, plus pâle et décalée quand la pièce monte
    const sxw = p[0] + p[2] * .25, syw = p[1] + R * .14 + p[2] * .2, sr = R * (1.05 + p[2] / 500);
    const sg = g.createRadialGradient(sxw, syw, 0, sxw, syw, sr);
    sg.addColorStop(0, `rgba(0,0,0,${Math.max(.05, .24 - p[2] / 900)})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(sxw, syw); g.scale(1, .9); g.translate(-sxw, -syw); g.fillStyle = sg; g.beginPath(); g.arc(sxw, syw, sr, 0, Math.PI * 2); g.fill(); g.restore();
    // la pièce : axes du disque projetés à l'écran (colonnes 1 et 2 de sa rotation), tranche le long de son axe (colonne 3)
    const k = scale(p[2]), [sx, sy] = screenOf(), m = qmat(q), r = R * k, nz = m[8], vis = nz >= 0 ? 1 : -1;
    const tx = m[6] * R * THICK * k, ty = m[7] * R * THICK * k;
    const disc = (ox: number, oy: number) => { g.setTransform(dpr * m[0] * r, dpr * m[1] * r, dpr * m[3] * r, dpr * m[4] * r, dpr * (sx + ox), dpr * (sy + oy)); g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); };
    for (let i = 0; i <= 8; i++) { // tranche : de la face cachée à la face visible
      const f = (i / 8 - .5) * vis; disc(tx * f, ty * f);
      g.fillStyle = i % 2 ? '#7d7d7d' : '#9a9a9a'; g.fill();
    }
    disc(tx * .5 * vis, ty * .5 * vis);
    g.save(); g.clip();
    g.drawImage(vis > 0 ? face : pile, -1, -1, 2, 2);
    // lumière selon l'inclinaison : plus sombre quand la face se détourne de la lumière, un reflet quand elle s'y tourne
    const n: V3 = [m[6] * vis, m[7] * vis, m[8] * vis], lit = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], rest0 = L[2];
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (lit < rest0) { g.fillStyle = `rgba(0,0,0,${Math.min(.55, (rest0 - lit) * .7).toFixed(3)})`; g.fillRect(0, 0, cv.width, cv.height); }
    else { g.fillStyle = `rgba(255,255,255,${Math.min(.35, (lit - rest0) * 1.4).toFixed(3)})`; g.fillRect(0, 0, cv.width, cv.height); }
    g.restore();
  };

  let tellT = 0;
  const tell = (text: string, ms = 2600) => {
    const [sx, sy] = screenOf();
    tip.textContent = text;
    tip.style.transform = `translate(${Math.round(Math.min(sx + R + 16, W - tip.offsetWidth - 8))}px, ${Math.round(sy - 8)}px)`;
    tip.classList.add('on');
    clearTimeout(tellT); tellT = ctx.timeout(() => tip.classList.remove('on'), ms);
  };

  // mouvement
  const low = () => { const n = normal(q); return p[2] - R * Math.sqrt(Math.max(0, 1 - n[2] * n[2])) - R * THICK / 2 * Math.abs(n[2]); }; // point le plus bas de la pièce
  // toupie finale (disque d'Euler) : une fois retombée, la pièce roule sur sa tranche ; son inclinaison θ diminue pendant que la
  // direction de la pente ψ tourne de plus en plus vite (≈ 1/√θ) — le crépitement qui s'accélère, puis le claquement à plat
  let euler: { base: Q; th: number; psi: number; phi: number; spin: number; turn: number } | null = null;
  const settle = () => {
    let n = normal(q);
    const side = n[2] >= 0 ? 1 : -1, up: V3 = [0, 0, side];
    let ax = cross(up, n); const sa = Math.hypot(...ax);
    if (sa < 1e-4) ax = [1, 0, 0]; else ax = [ax[0] / sa, ax[1] / sa, 0];
    const th = Math.acos(Math.min(1, side * n[2]));
    euler = { base: qnorm(qmul(qaxis(ax, -th), q)), th: Math.max(th, 0.25), psi: Math.atan2(ax[1], ax[0]), phi: 0, spin: w[2] * side, turn: 0 };
    w = [0, 0, 0]; v[2] = 0; n = normal(q);
  };
  let last = 0, raf = 0;
  const step = (time: number) => {
    const dt = Math.min(.025, last ? (time - last) / 1000 : .016); last = time;
    if (!held && euler) {
      const e = euler;
      e.th *= Math.exp(-1.5 * dt); e.th -= 0.02 * dt;
      const om = Math.min(60, 2.6 / Math.sqrt(Math.max(e.th, 0.003)));
      e.psi += om * dt; e.turn += om * dt;
      e.spin *= Math.exp(-2 * dt); e.phi += e.spin * dt;
      if (e.turn > Math.PI * 2) { e.turn -= Math.PI * 2; dispatchEvent(new CustomEvent('kk:sound', { detail: { name: 'tick', v: Math.min(1, .35 + om / 80) } })); }
      const fr = Math.exp(-5 * dt); v[0] *= fr; v[1] *= fr;
      q = qnorm(qmul(qaxis([Math.cos(e.psi), Math.sin(e.psi), 0], Math.max(0, e.th)), qmul(qaxis([0, 0, 1], e.phi), e.base)));
      p = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2]];
      p[2] -= low();
      if (e.th <= 0.004) {
        q = qnorm(qmul(qaxis([0, 0, 1], e.phi), e.base)); p[2] = R * THICK / 2; v = [0, 0, 0];
        euler = null; rest = true;
        sound('drop');
        tell(normal(q)[2] >= 0 ? say.face : say.pile);
      }
    } else if (!held) { // en vol
      v[2] -= G * dt;
      const air = Math.exp(-.25 * dt); v[0] *= air; v[1] *= air;
      p = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2] + v[2] * dt];
      const sw = Math.hypot(...w);
      if (sw > 1e-4) q = qnorm(qmul(qaxis(w, sw * dt), q));
      const lo = low();
      if (lo < 0) { // contact avec la page : un rebond franc en tintant, puis elle roule sur sa tranche
        p[2] -= lo;
        if (v[2] < -260) {
          sound('copy');
          v[2] = -v[2] * .3; v[0] *= .75; v[1] *= .75;
          w = [w[0] * .45 + (Math.random() - .5) * 4, w[1] * .45 + (Math.random() - .5) * 4, w[2] * .8 + (Math.random() - .5) * 3];
        } else settle();
      }
    }
    if (!held) {
      if (p[0] < R) { p[0] = R; v[0] = Math.abs(v[0]) * .5; } if (p[0] > W - R) { p[0] = W - R; v[0] = -Math.abs(v[0]) * .5; }
      if (p[1] < R) { p[1] = R; v[1] = Math.abs(v[1]) * .5; } if (p[1] > H - R) { p[1] = H - R; v[1] = -Math.abs(v[1]) * .5; }
    }
    draw();
    if (rest && !held) { raf = 0; last = 0; return; }
    raf = ctx.raf(step);
  };
  const wake = () => { if (!raf) raf = ctx.raf(step); };

  // pointeur : attraper (elle se soulève et penche dans le sens du geste), lancer ; un clic la lance en l'air
  const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const over = (px: number, py: number) => { const [sx, sy] = screenOf(); return Math.hypot(px - sx, py - sy) < R * scale(p[2]) * 1.08; };
  // vitesse au lâcher : mesurée sur les 90 dernières ms du geste (pas lissée), comme un vrai lancer
  const trail: [number, number, number][] = [];
  let moved = 0, ox = 0, oy = 0, swallow = false, base: Q = q, lx = 0, ly = 0;
  addEventListener('pointerdown', (e) => {
    const [px, py] = local(e);
    if (!over(px, py)) return;
    e.preventDefault();
    held = true; swallow = true; rest = false; euler = null; moved = 0;
    ox = p[0] - px; oy = p[1] - py; lx = px; ly = py; trail.length = 0; trail.push([px, py, performance.now()]);
    v = [0, 0, 0]; w = [0, 0, 0]; base = q;
    document.documentElement.classList.add('grabbing');
    sound('pick'); tip.classList.remove('on'); told = true;
    wake();
  }, { signal: ctx.signal });
  addEventListener('pointermove', (e) => {
    const [px, py] = local(e);
    scr.classList.toggle('coin-hot', held || over(px, py));
    if (!held) return;
    const now = performance.now();
    trail.push([px, py, now]); while (trail.length > 2 && now - trail[0][2] > 90) trail.shift();
    moved += Math.hypot(px - lx, py - ly); lx = px; ly = py;
    p = [px + ox, py + oy, p[2] + (40 - p[2]) * .25];
    const [x0, y0, t0] = trail[0], dt = Math.max(.016, (now - t0) / 1000), gx = (px - x0) / dt, gy = (py - y0) / dt;
    const lean = Math.min(1, Math.hypot(gx, gy) / 1800);
    q = qnorm(qmul(qaxis([-gy, gx, 0], lean * .6), base));
  }, { passive: true, signal: ctx.signal });
  const release = () => {
    if (!held) return;
    held = false;
    document.documentElement.classList.remove('grabbing');
    const now = performance.now(), [x0, y0, t0] = trail[0], [x1, y1, t1] = trail[trail.length - 1];
    let vx = 0, vy = 0;
    if (moved > 6 && now - t1 < 70 && t1 > t0) { vx = (x1 - x0) / ((t1 - t0) / 1000); vy = (y1 - y0) / ((t1 - t0) / 1000); } // tenue immobile ou clic : sur place
    let sp = Math.hypot(vx, vy);
    if (sp > MAX) { vx *= MAX / sp; vy *= MAX / sp; sp = MAX; }
    // pichenette : elle bascule vers l'avant du geste, autour de l'axe perpendiculaire, à une vitesse lisible (pas de stroboscope)
    const flip: V3 = sp > 60 ? [-vy / sp, vx / sp, 0] : (() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a), Math.sin(a), 0] as V3; })();
    const rate = Math.min(19, 11 + Math.random() * 5 + sp / 400) * (sp > 60 ? 1 : Math.random() < .5 ? -1 : 1);
    v = [vx * .8, vy * .8, Math.min(1350, 1050 + sp * .15)];
    w = [flip[0] * rate, flip[1] * rate, (Math.random() - .5) * 5];
    sound('swipe');
    wake();
  };
  addEventListener('pointerup', release, { signal: ctx.signal });
  addEventListener('pointercancel', release, { signal: ctx.signal });
  // le clic qui a saisi la pièce ne traverse pas jusqu'à l'adresse en dessous
  addEventListener('click', (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: ctx.signal });

  const img = new Image();
  img.src = cv.dataset.src!;
  ctx.observe(new ResizeObserver(() => { fit(); draw(); })).observe(cv);
  Promise.all([img.decode(), document.fonts.ready]).then(() => {
    if (ctx.signal.aborted) return;
    build(img); fit();
    p = [W * .16, H * .7, R * THICK / 2]; // à plat sur la page, à gauche, sous l'étiquette, à l'écart du texte
    draw();
    ctx.timeout(() => { if (!told) tell(say.hint, 4000); }, 1600);
  }).catch(() => { /* image absente : pas de pièce */ });
});
