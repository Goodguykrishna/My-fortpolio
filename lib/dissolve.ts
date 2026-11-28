// Burns an image away from its edges inward: noise eats the outline, the edge glows faintly,
// the picture softens and drifts up, leaving a smoky trail that fades. Plain WebGL, one quad.
// The canvas lives on <body>, so it keeps playing while the route underneath changes.

const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec4 rect;      // x, y, w, h of the image in canvas pixels (y from bottom)
uniform vec2 res;
uniform float prog;     // 0 → 1
uniform float drift;    // pixels the image has risen
uniform vec2 cover;     // uv scale for object-fit: cover

float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int k = 0; k < 5; k++){ v += a * n(p); p *= 2.03; a *= .5; } return v; }

void main(){
  vec2 px = uv * res;
  vec2 q = (px - rect.xy - vec2(0., drift)) / rect.zw;           // 0..1 inside the image
  if (q.x < -.2 || q.x > 1.2 || q.y < -.2 || q.y > 1.4) { gl_FragColor = vec4(0.); return; }
  vec2 c = q - .5;
  float r = length(c * vec2(rect.z / rect.w, 1.)) / max(1., rect.z / rect.w) * 1.9;  // 0 centre → ~1 corners
  float grain = fbm(q * 5.5 + prog * .6);
  float burn = r * .75 + grain * .55;                              // where this pixel sits in the burn order
  float line = 1.25 - prog * 1.45;                                 // the burn front, moving inward
  float alive = smoothstep(line, line - .035, burn);
  float edge = smoothstep(line + .05, line, burn) - alive;         // thin rim just outside the front
  vec2 tuv = (clamp(q, 0., 1.) - .5) / cover + .5;
  float b = prog * .012;                                           // the picture goes soft as it burns
  vec3 col = texture2D(tex, tuv).rgb * .4
    + texture2D(tex, tuv + vec2(b, 0.)).rgb * .15 + texture2D(tex, tuv - vec2(b, 0.)).rgb * .15
    + texture2D(tex, tuv + vec2(0., b)).rgb * .15 + texture2D(tex, tuv - vec2(0., b)).rgb * .15;
  float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
  float a = alive * inside;
  vec3 rim = mix(col, vec3(dot(col, vec3(.333))), .6);
  gl_FragColor = vec4(col * a + rim * edge * inside * .55, a + edge * inside * .55);
}`;

// A rect handed from the page you leave to the page you land on, for shared-element moves.
export const handoff: { rect: DOMRect | null; size: number } = { rect: null, size: 0 };

export function dissolve(src: string, r: DOMRect, ms = 1150, onStart?: () => void): Promise<void> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => run(img, r, ms, resolve, onStart);
    img.onerror = () => { onStart?.(); resolve(); };
    img.src = src;
  });
}

function run(img: HTMLImageElement, r: DOMRect, ms: number, done: () => void, onStart?: () => void) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.className = 'dissolve';
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, alpha: true });
  if (!gl) { cv.remove(); onStart?.(); done(); return; }

  const sh = (type: number, code: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); onStart?.(); done(); return; }
  gl.useProgram(pr);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const u = (n: string) => gl.getUniformLocation(pr, n);
  const W = cv.width, H = cv.height;
  // object-fit: cover, matching how the cell shows it
  const ia = img.naturalWidth / img.naturalHeight, ra = r.width / r.height;
  const cover = ia > ra ? [ia / ra, 1] : [1, ra / ia];
  gl.uniform4f(u('rect'), r.left * dpr, H - r.bottom * dpr, r.width * dpr, r.height * dpr);
  gl.uniform2f(u('res'), W, H);
  gl.uniform2f(u('cover'), cover[0], cover[1]);
  gl.viewport(0, 0, W, H);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  // second program: multiplies what is already drawn by (1 - fade), which leaves a smoky trail
  const fp = gl.createProgram()!;
  gl.attachShader(fp, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(fp, sh(gl.FRAGMENT_SHADER, 'precision mediump float; uniform float f; void main(){ gl_FragColor = vec4(0., 0., 0., f); }'));
  gl.linkProgram(fp);
  const fLoc = gl.getUniformLocation(fp, 'f');

  const t0 = performance.now();
  const tail = 650; // the trail keeps fading after the image is gone
  let fired = false, started = false;
  const frame = (t: number) => {
    const el = t - t0;
    const p = Math.min(1, el / ms);
    gl.useProgram(fp);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(fLoc, 0.16);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (p < 1) {
      const ease = p * p * (3 - 2 * p);
      gl.useProgram(pr);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u('prog'), ease);
      gl.uniform1f(u('drift'), ease * ease * 150 * dpr);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!started) { started = true; onStart?.(); } // swap the real cell for the canvas only once it has drawn
    } else if (!fired) { fired = true; done(); }
    if (el < ms + tail) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}
