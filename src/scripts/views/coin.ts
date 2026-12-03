// La pièce (Coin.astro, page à choisir), en vraie 3D (WebGL2, comme le portrait). Un cylindre d'argent : face = le logo, en relief
// (carte de normales tirée de l'image), pile = « kk » frappé, tranche striée. Posée sur la page comme sur une table, caméra en
// perspective au-dessus : lancée, elle monte vers l'œil, tourne sur trois axes, retombe sur sa tranche, rebondit en tintant
// et se couche en tournoyant sur face ou pile. Un clic sans geste la lance en l'air sur place.
// Repère : x à droite, y vers le bas (comme l'écran), z vers l'œil ; unités = px d'écran. Sans WebGL2 : pas de pièce.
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

const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec2 aUv; in float aPart;
uniform mat3 uM; uniform vec3 uP; uniform vec3 uView; // uView : largeur, hauteur, distance caméra
out vec3 vW; out vec3 vN; out vec3 vT; out vec3 vB; out vec2 vUv; out float vPart; out float vAng;
void main() {
  vec3 w = uM * aPos + uP;
  vW = w; vN = uM * aNrm; vT = uM * vec3(aPart > .5 && aPart < 1.5 ? -1. : 1., 0., 0.); vB = uM * vec3(0., 1., 0.); // pile : u en miroir
  vUv = aUv; vPart = aPart; vAng = atan(aPos.y, aPos.x);
  float k = (uView.z - w.z) / uView.z;
  gl_Position = vec4((w.x - uView.x * .5) / (uView.x * .5), -(w.y - uView.y * .5) / (uView.y * .5), -w.z / 4000. * k, k);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec3 vT; in vec3 vB; in vec2 vUv; in float vPart; in float vAng;
uniform sampler2D uCol0; uniform sampler2D uNrm0; uniform sampler2D uCol1; uniform sampler2D uNrm1; uniform vec3 uView;
out vec4 o;
void main() {
  vec3 n = normalize(vN), col;
  if (vPart < 1.5) { // faces : couleur et relief de la face (0 = face, 1 = pile)
    vec4 c = vPart < .5 ? texture(uCol0, vUv) : texture(uCol1, vUv);
    vec3 t = (vPart < .5 ? texture(uNrm0, vUv) : texture(uNrm1, vUv)).xyz * 2. - 1.;
    n = normalize(normalize(vT) * t.x + normalize(vB) * t.y + n * t.z);
    col = mix(vec3(.62), c.rgb, c.a);
  } else {           // tranche : stries
    vec3 t = normalize(cross(n, normalize(vT)));
    n = normalize(n + t * sin(vAng * 150.) * .35);
    col = vec3(.66);
  }
  // argent poli : presque pas de diffus, tout vient du reflet d'un studio (deux boîtes à lumière, un ciel, un sol sombre),
  // renforcé aux bords (Fresnel) ; la photo du logo sert d'occlusion pour garder le creux de la gravure lisible
  vec3 V = normalize(vec3(uView.x * .5, uView.y * .5, uView.z) - vW);
  vec3 R = reflect(-V, n);
  float up = -R.y, side = R.x;
  // studio : une grande boîte à lumière derrière l'œil (la pièce de face est claire), une bande au-dessus, une à droite, un sol sombre
  vec3 env = vec3(.07)
    + vec3(.85) * smoothstep(.5, .95, R.z) * (.7 + .3 * smoothstep(-.4, .4, up))
    + vec3(1.) * smoothstep(.45, .53, up) * (1. - smoothstep(.84, .92, up)) * (1. - smoothstep(.45, .8, abs(side)))
    + vec3(.75) * smoothstep(.4, .48, side) * (1. - smoothstep(.72, .8, side)) * smoothstep(-.4, .1, up)
    + vec3(.22) * smoothstep(-.3, .6, up) - vec3(.05) * smoothstep(.1, -.7, up);
  float fres = .88 + .12 * pow(1. - max(dot(n, V), 0.), 4.);
  float lum = dot(col, vec3(.3, .59, .11));
  float cav = vPart < 1.5 ? smoothstep(.05, .75, lum) * .55 + .45 : .9;
  vec3 L = normalize(vec3(-.45, -.7, .75));
  float spe = pow(max(dot(n, normalize(L + V)), 0.), 140.) * 1.6;
  vec3 c = vec3(.93, .94, .96) * env * fres * cav + vec3(spe) * cav;
  o = vec4(c / (1. + c * .35), 1.); // compression douce des hautes lumières
}`;
const SVS = `#version 300 es
in vec2 aQ; uniform vec4 uS; uniform vec3 uView; out vec2 vQ;
void main() { vQ = aQ; vec2 p = uS.xy + aQ * uS.z * vec2(1., .9); gl_Position = vec4((p.x - uView.x * .5) / (uView.x * .5), -(p.y - uView.y * .5) / (uView.y * .5), .99, 1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 vQ; uniform vec4 uS; out vec4 o;
void main() { float d = length(vQ); o = vec4(0., 0., 0., (1. - smoothstep(.25, 1., d)) * uS.w); }`;

onPage('[data-coin]', (ctx) => {
  const cv = document.querySelector<HTMLCanvasElement>('[data-coin]');
  const tip = document.querySelector<HTMLElement>('[data-coin-say]');
  const scr = cv?.closest<HTMLElement>('.scr');
  if (!cv || !tip || !scr || reduced()) return;
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
  if (!gl) return;
  const say = JSON.parse(cv.dataset.say || '{}') as { face: string; pile: string; hint: string };
  const sound = (name: string) => dispatchEvent(new CustomEvent('kk:sound', { detail: name }));

  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    return p;
  };
  let P: WebGLProgram, SP: WebGLProgram;
  try { P = prog(VS, FS); SP = prog(SVS, SFS); } catch { return; }

  // maillage : deux disques (face +z, pile −z, uv en miroir pour se lire de dos) et la tranche ; rayon 1, mis à l'échelle par uM
  const N = 128, data: number[] = [];
  const vtx = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, part: number) => data.push(x, y, z, nx, ny, nz, u, v, part);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), h = THICK / 2;
    vtx(0, 0, h, 0, 0, 1, .5, .5, 0); vtx(c0, s0, h, 0, 0, 1, .5 + c0 / 2, .5 + s0 / 2, 0); vtx(c1, s1, h, 0, 0, 1, .5 + c1 / 2, .5 + s1 / 2, 0);
    vtx(0, 0, -h, 0, 0, -1, .5, .5, 1); vtx(c1, s1, -h, 0, 0, -1, .5 - c1 / 2, .5 + s1 / 2, 1); vtx(c0, s0, -h, 0, 0, -1, .5 - c0 / 2, .5 + s0 / 2, 1);
    vtx(c0, s0, h, c0, s0, 0, 0, 0, 2); vtx(c0, s0, -h, c0, s0, 0, 0, 0, 2); vtx(c1, s1, h, c1, s1, 0, 0, 0, 2);
    vtx(c1, s1, h, c1, s1, 0, 0, 0, 2); vtx(c0, s0, -h, c0, s0, 0, 0, 0, 2); vtx(c1, s1, -h, c1, s1, 0, 0, 0, 2);
  }
  const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  ([['aPos', 3, 0], ['aNrm', 3, 12], ['aUv', 2, 24], ['aPart', 1, 32]] as const).forEach(([n, size, off]) => {
    const l = gl.getAttribLocation(P, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 36, off);
  });
  const count = data.length / 9;
  const svao = gl.createVertexArray()!; gl.bindVertexArray(svao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ql = gl.getAttribLocation(SP, 'aQ'); gl.enableVertexAttribArray(ql); gl.vertexAttribPointer(ql, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // textures : couleur et relief de chaque face. Relief = carte de normales calculée sur la luminance (face) ou sur un dessin (pile)
  const S = 512;
  const canvas2d = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const normals = (height: HTMLCanvasElement, k: number) => {
    const h = height.getContext('2d')!.getImageData(0, 0, S, S).data, out = canvas2d(), o = out.getContext('2d')!, id = o.createImageData(S, S);
    const L = (x: number, y: number) => { const i = (Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))) * 4; return (h[i] * .3 + h[i + 1] * .59 + h[i + 2] * .11) * h[i + 3] / 65025; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (L(x + 1, y) - L(x - 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      id.data[i] = (-dx / l * .5 + .5) * 255; id.data[i + 1] = (-dy / l * .5 + .5) * 255; id.data[i + 2] = (1 / l * .5 + .5) * 255; id.data[i + 3] = 255;
    }
    o.putImageData(id, 0, 0); return out;
  };
  const tex = (unit: number, src: TexImageSource) => {
    const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  const build = (img: HTMLImageElement) => {
    const col0 = canvas2d(); const c0 = col0.getContext('2d')!; c0.drawImage(img, 0, 0, S, S);
    const hgt0 = canvas2d(); const h0 = hgt0.getContext('2d')!; h0.filter = 'blur(2.4px)'; h0.drawImage(img, 0, 0, S, S);
    // pile : le même métal sans le cavalier (flou), un listel en relief et « kk » frappé
    const col1 = canvas2d(); const c1 = col1.getContext('2d')!;
    c1.drawImage(img, 0, 0, S, S); c1.save(); c1.beginPath(); c1.arc(S / 2, S / 2, S * .41, 0, Math.PI * 2); c1.clip();
    c1.filter = 'blur(22px) grayscale(1)'; c1.drawImage(img, -S * .2, -S * .2, S * 1.4, S * 1.4); c1.restore();
    const hgt1 = canvas2d(); const h1 = hgt1.getContext('2d')!;
    h1.fillStyle = '#000'; h1.fillRect(0, 0, S, S);
    h1.filter = 'blur(2px)'; h1.strokeStyle = '#bbb'; h1.lineWidth = S * .03; h1.beginPath(); h1.arc(S / 2, S / 2, S * .43, 0, Math.PI * 2); h1.stroke();
    h1.fillStyle = '#fff'; h1.font = `600 ${S * .36}px Geist, system-ui, sans-serif`; h1.textAlign = 'center'; h1.textBaseline = 'middle'; h1.fillText('kk', S / 2, S / 2 + S * .01);
    tex(0, col0); tex(1, normals(hgt0, 3.2)); tex(2, col1); tex(3, normals(hgt1, 6));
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

  const uni = (pr: WebGLProgram, n: string) => gl.getUniformLocation(pr, n);
  const U = { M: uni(P, 'uM'), P: uni(P, 'uP'), V: uni(P, 'uView'), c0: uni(P, 'uCol0'), n0: uni(P, 'uNrm0'), c1: uni(P, 'uCol1'), n1: uni(P, 'uNrm1') };
  const SU = { S: uni(SP, 'uS'), V: uni(SP, 'uView') };
  const draw = () => {
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // ombre douce sur la page : plus large, plus pâle et décalée quand la pièce monte
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(SP); gl.bindVertexArray(svao);
    gl.uniform3f(SU.V, W, H, D);
    gl.uniform4f(SU.S, p[0] + p[2] * .25, p[1] + R * .12 + p[2] * .2, R * (1.08 + p[2] / 500), Math.max(.06, .26 - p[2] / 900));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // la pièce
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(P); gl.bindVertexArray(vao);
    const m = qmat(q).map((x) => x * R);
    gl.uniformMatrix3fv(U.M, false, m); gl.uniform3f(U.P, p[0], p[1], p[2]); gl.uniform3f(U.V, W, H, D);
    gl.uniform1i(U.c0, 0); gl.uniform1i(U.n0, 1); gl.uniform1i(U.c1, 2); gl.uniform1i(U.n1, 3);
    gl.drawArrays(gl.TRIANGLES, 0, count);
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
    p = [W * .86, H - R * 1.4, R * THICK / 2]; // à plat sur la page, en bas à droite, sous la liste (pas d'aperçu au survol)
    draw();
    ctx.timeout(() => { if (!told) tell(say.hint, 4000); }, 1600);
  }).catch(() => { /* image absente : pas de pièce */ });
  ctx.cleanup(() => gl.getExtension('WEBGL_lose_context')?.loseContext());
});
