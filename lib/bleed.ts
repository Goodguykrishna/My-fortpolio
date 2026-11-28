// The project in focus floods into colour from its centre with a ragged, inky edge, over its grey
// resting state. One full-screen WebGL canvas; the home loop hands it the focused cell's rect every frame.

const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec4 rect;   // x, y (from bottom), w, h in canvas pixels
uniform vec2 res, cover;
uniform float prog, seed;

float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int k = 0; k < 5; k++){ v += a * n(p); p *= 2.03; a *= .5; } return v; }

void main(){
  vec2 q = (uv * res - rect.xy) / rect.zw;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) { gl_FragColor = vec4(0.); return; }
  float asp = rect.z / rect.w;
  float r = length((q - .5) * vec2(asp, 1.)) / length(vec2(asp, 1.) * .5);   // 0 centre, 1 corner
  float g = fbm(q * 4.5 + seed);
  float order = r * .8 + g * .5;
  float front = prog * 1.5 - .1;
  float a = smoothstep(front, front - .04, order);
  float rim = smoothstep(front + .06, front, order) - a;                    // the wet edge of the bleed
  vec3 c = texture2D(tex, (q - .5) / cover + .5).rgb;
  vec3 ink = c * .55;
  gl_FragColor = vec4(mix(ink, c, a / max(a + rim, 1e-3)), a + rim * .7);
}`;

type Src = HTMLImageElement | HTMLVideoElement;

export function createBleed(cv: HTMLCanvasElement) {
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type: number, code: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const u = (k: string) => gl.getUniformLocation(pr, k);

  let src: Src | null = null, t0 = 0, dur = 700, done: (() => void) | null = null, dpr = 1;

  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    gl.viewport(0, 0, cv.width, cv.height);
  };
  resize();

  const ready = (s: Src) => s instanceof HTMLVideoElement ? s.readyState >= 2 : s.complete && s.naturalWidth > 0;

  return {
    resize,
    /** start a bleed of this media; `onDone` fires when it has fully flooded */
    start(s: Src | null, onDone: () => void, ms = 700) {
      src = s && ready(s) ? s : null; t0 = performance.now(); dur = ms; done = onDone;
      gl.uniform1f(u('seed'), Math.random() * 50);
      if (!src) { gl.clear(gl.COLOR_BUFFER_BIT); const d = done; done = null; d(); }
    },
    stop() { src = null; done = null; gl.clear(gl.COLOR_BUFFER_BIT); },
    /** draw one frame at the cell's current on-screen rect */
    frame(r: { x: number; y: number; w: number; h: number }) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!src) return;
      const p = Math.min(1, (performance.now() - t0) / dur);
      const iw = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
      const ih = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
      const ia = iw / ih, ra = r.w / r.h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform4f(u('rect'), r.x * dpr, cv.height - (r.y + r.h) * dpr, r.w * dpr, r.h * dpr);
      gl.uniform2f(u('res'), cv.width, cv.height);
      gl.uniform2f(u('cover'), ia > ra ? ia / ra : 1, ia > ra ? 1 : ra / ia);
      gl.uniform1f(u('prog'), 1 - Math.pow(1 - p, 3));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (p >= 1) { src = null; const d = done; done = null; d?.(); }
    },
  };
}
