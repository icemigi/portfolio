// Archive en WebGL (06/12, d'après melon.studio) : les pièces de la bande sont redessinées dans une toile posée exactement sur
// elles (les images de la page restent dessous, invisibles, pour le clic, le clavier et les lecteurs d'écran). Quand on défile
// vite, toute la bande se courbe comme un cylindre vu de l'intérieur — les bords de l'écran viennent vers nous, le milieu
// reste au fond — et la
// feuille s'incline un peu dans le sens du geste ; elle revient à plat avec un peu d'inertie. Chaque pièce se dévoile de bas
// en haut la première fois qu'elle entre dans l'écran. Les textures se chargent à l'approche de l'écran.
// Ordinateur seulement ; sans WebGL : la bande reste en images (et sa déformation CSS).
import { Renderer, Camera, Transform, Plane, Program, Mesh, Texture } from 'ogl';
import type Lenis from 'lenis';
import { ScrollTrigger, tick } from '../smooth';

const VERT = /* glsl */ `
  attribute vec3 position; attribute vec2 uv;
  uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
  uniform float uBend, uTilt, uHalfW;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    float n = w.x / uHalfW;                          // -1 (bord gauche de l'écran) → 1 (bord droit)
    w.z += uBend * 520.0 * n * n;                    // vu de l'intérieur du cylindre : les bords viennent vers nous
    w.y += uTilt * 60.0 * n;                          // la bande s'incline un peu dans le sens du geste
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap; uniform float uReveal, uReady;
  uniform vec3 uBg;
  varying vec2 vUv;
  void main() {
    if (vUv.y < 1.0 - uReveal) discard;             // dévoilement de bas en haut
    vec4 c = texture2D(tMap, vUv);
    gl_FragColor = vec4(mix(uBg, c.rgb, uReady), 1.0);
  }`;

export function mountArchiveGL(opts: { arc: HTMLElement; band: HTMLElement; items: HTMLElement[]; lenis: Lenis; signal: AbortSignal }) {
  const { arc, band, items, lenis, signal } = opts;
  let renderer: Renderer;
  try { renderer = new Renderer({ dpr: Math.min(2, devicePixelRatio || 1), alpha: true, antialias: true }); } catch { return false; }
  const gl = renderer.gl;
  if (!gl) return false;
  const canvas = gl.canvas as HTMLCanvasElement;
  canvas.className = 'arc-gl'; canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  arc.classList.add('gl');

  // caméra en perspective, réglée pour qu'une unité vaille un pixel dans le plan z = 0
  const FOV = 35, camera = new Camera(gl, { fov: FOV, near: 10, far: 6000 });
  const scene = new Transform();
  const size = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.perspective({ aspect: innerWidth / innerHeight });
    camera.position.z = (innerHeight / 2) / Math.tan((FOV * Math.PI) / 360);
  };
  size(); addEventListener('resize', size, { signal });

  const bg = () => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();   // teinte d'attente : le fond de page
  const geo = new Plane(gl, { widthSegments: 24, heightSegments: 4 });
  type P = { el: HTMLElement; img: HTMLImageElement; mesh: Mesh; prog: Program; tex: Texture; loading: boolean; seen: boolean; reveal: number; ready: number };
  const planes: P[] = items.map((el) => {
    const img = el.querySelector<HTMLImageElement>('.im img')!;
    const tex = new Texture(gl, { generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR });
    const prog = new Program(gl, { vertex: VERT, fragment: FRAG, uniforms: {
      tMap: { value: tex }, uBend: { value: 0 }, uTilt: { value: 0 }, uHalfW: { value: innerWidth / 2 },
      uReveal: { value: 0 }, uReady: { value: 0 }, uBg: { value: [.86, .86, .85] } } });
    const mesh = new Mesh(gl, { geometry: geo, program: prog });
    mesh.visible = false; mesh.setParent(scene);
    return { el, img, mesh, prog, tex, loading: false, seen: false, reveal: 0, ready: 0 };
  });

  // textures : chargées quand la pièce approche de l'écran (une fois)
  const load = (p: P) => {
    if (p.loading) return; p.loading = true;
    const im = new Image(); im.decoding = 'async'; im.crossOrigin = 'anonymous';
    im.onload = () => { p.tex.image = im; p.ready = .001; };
    im.src = p.img.dataset.full || p.img.currentSrc || p.img.src;   // la toile dessine toujours l'image entière (HD), jamais la vignette
  };
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) load(planes[items.indexOf(e.target as HTMLElement)]); }),
    { root: arc, rootMargin: '0px 120% 0px 120%' });
  items.forEach((it) => near.observe(it));

  // positions mises en cache (07/12) : mesurées une fois (rect + défilement de la bande à cet instant), puis déduites à chaque
  // image du seul défilement de Lenis — plus aucune lecture de mise en page par image. Remesurées quand quelque chose peut
  // les décaler : polices, images chargées, taille de la fenêtre ou de la bande, recalcul global (ScrollTrigger)
  type Box = { x: number; y: number; w: number; h: number };
  const box = new Map<P, Box>();
  const cache = () => {
    const s0 = lenis.animatedScroll;
    for (const p of planes) { const r = p.el.querySelector('.im')!.getBoundingClientRect(); box.set(p, { x: r.left + s0, y: r.top, w: r.width, h: r.height }); }
  };
  cache();
  document.fonts.ready.then(() => { if (!signal.aborted) cache(); });
  addEventListener('resize', cache, { signal });
  items.forEach((it) => it.querySelector('img')?.addEventListener('load', cache, { signal }));
  const ro = new ResizeObserver(cache); ro.observe(band);
  ScrollTrigger.addEventListener('refresh', cache);
  signal.addEventListener('abort', () => { ro.disconnect(); ScrollTrigger.removeEventListener('refresh', cache); });

  let bend = 0, tilt = 0;
  const frame = (_t: number, dt: number) => {
    // vitesse → courbure (douce à l'aller, inertie au retour)
    const v = Math.max(-1, Math.min(1, lenis.velocity / 45));
    bend += (Math.abs(v) - bend) * (1 - Math.exp(-dt * 7));
    tilt += (v - tilt) * (1 - Math.exp(-dt * 7));
    const W = innerWidth, H = innerHeight, colBg = bg();
    for (const p of planes) {
      const b = box.get(p)!, x = b.x - lenis.animatedScroll;
      const r = { left: x, right: x + b.w, top: b.y, bottom: b.y + b.h, width: b.w, height: b.h };
      const on = r.right > -W * .25 && r.left < W * 1.25 && r.bottom > -H * .25 && r.top < H * 1.25;
      p.mesh.visible = on && p.ready > 0;
      if (!on) continue;
      if (!p.seen && r.left < W && r.right > 0 && r.top < H * .94 && r.bottom > 0) p.seen = true;
      if (p.seen) p.reveal = Math.min(1, p.reveal + dt / .9);           // 0,9 s pour se dévoiler
      if (p.ready > 0) p.ready = Math.min(1, p.ready + dt / .35);
      p.mesh.position.set(r.left + r.width / 2 - W / 2, H / 2 - (r.top + r.height / 2), 0);
      p.mesh.scale.set(r.width, r.height, 1);
      const u = p.prog.uniforms;
      const e = p.reveal < 1 ? 1 - Math.pow(1 - p.reveal, 3) : 1;          // freinage en fin de dévoilement
      u.uBend.value = bend; u.uTilt.value = tilt; u.uHalfW.value = W / 2; u.uReveal.value = e; u.uReady.value = p.ready;
      if (colBg) u.uBg.value = cssColor(colBg);
    }
    renderer.render({ scene, camera });
  };
  const off = tick(frame);   // l'horloge unique du site

  signal.addEventListener('abort', () => {
    off(); near.disconnect(); canvas.remove(); arc.classList.remove('gl');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  return true;
}

// couleur CSS (#rgb, #rrggbb ou rgb(a)) → [r, g, b] entre 0 et 1, mise en cache
const cache = new Map<string, number[]>();
function cssColor(c: string) {
  let v = cache.get(c); if (v) return v;
  const ctx = document.createElement('canvas').getContext('2d')!; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data; v = [d[0] / 255, d[1] / 255, d[2] / 255]; cache.set(c, v); return v;
}
