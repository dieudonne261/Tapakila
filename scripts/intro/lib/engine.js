// Film engine: every frame is the average of many renders taken at slightly
// different instants (motion blur), lens points (depth of field), light points
// (soft shadows) and sub-pixels (anti-aliasing). Pure function of time.
window.Engine = (() => {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = {
    linear: (k) => k,
    io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
    sine: (k) => 0.5 - 0.5 * Math.cos(Math.PI * k),
    out: (k) => 1 - (1 - k) ** 4,
    expo: (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)),
    in: (k) => k ** 3,
    back: (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
  };
  // Eased progress of t between a and b.
  const seg = (t, a, b, e = ease.io) => e(clamp((t - a) / (b - a)));

  // Smooth curve through keys [time, v1, v2, …]: continuous speed, never overshoots.
  function track(keys) {
    const n = keys.length;
    const dims = keys[0].length - 1;
    const slope = [];
    for (let d = 1; d <= dims; d++) {
      const delta = [];
      for (let i = 0; i < n - 1; i++) delta.push((keys[i + 1][d] - keys[i][d]) / (keys[i + 1][0] - keys[i][0]));
      const m = new Array(n).fill(0);
      for (let i = 1; i < n - 1; i++) {
        const [a, b] = [delta[i - 1], delta[i]];
        if (a * b <= 0) continue;
        const h0 = keys[i][0] - keys[i - 1][0];
        const h1 = keys[i + 1][0] - keys[i][0];
        m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
      }
      slope.push(m);
    }
    return (t) => {
      let i = 0;
      while (i < n - 2 && t > keys[i + 1][0]) i++;
      const h = keys[i + 1][0] - keys[i][0];
      const k = clamp((t - keys[i][0]) / h);
      const [k2, k3] = [k * k, k * k * k];
      return slope.map(
        (m, d) =>
          (2 * k3 - 3 * k2 + 1) * keys[i][d + 1] +
          (k3 - 2 * k2 + k) * h * m[i] +
          (-2 * k3 + 3 * k2) * keys[i + 1][d + 1] +
          (k3 - k2) * h * m[i + 1],
      );
    };
  }

  const halton = (i, base) => {
    let f = 1;
    let r = 0;
    while (i > 0) {
      f /= base;
      r += f * (i % base);
      i = Math.floor(i / base);
    }
    return r;
  };
  const disc = (u, v) => [Math.sqrt(u) * Math.cos(2 * Math.PI * v), Math.sqrt(u) * Math.sin(2 * Math.PI * v)];

  // Seeded value noise, tileable, for paper, concrete and cloth.
  function noiseField(size, octaves, seed) {
    let s = seed >>> 0;
    const rnd = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let x = Math.imul(s ^ (s >>> 15), 1 | s);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
    const out = new Float32Array(size * size);
    for (const [cells, gain] of octaves) {
      const g = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells;
          const fy = (y / size) * cells;
          const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
          const [x1, y1] = [(x0 + 1) % cells, (y0 + 1) % cells];
          const u = (fx - x0) ** 2 * (3 - 2 * (fx - x0));
          const v = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
          out[y * size + x] +=
            gain * mix(mix(g[y0 * cells + x0], g[y0 * cells + x1], u), mix(g[y1 * cells + x0], g[y1 * cells + x1], u), v);
        }
    }
    const total = octaves.reduce((a, o) => a + o[1], 0);
    return out.map((v) => v / total);
  }
  function noiseTexture(size, octaves, seed, lo, hi, repeat = 1) {
    const f = noiseField(size, octaves, seed);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < f.length; i++) {
      const v = mix(lo, hi, clamp((f[i] - 0.2) / 0.6)) * 255;
      img.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
    return t;
  }

  const QUAD = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

  function create(canvas, W, H, fps) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = false;

    const target = (w, h, depth, type = THREE.HalfFloatType) =>
      new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const shot = target(W, H, true);
    const sum = target(W, H, false);
    const clean = target(W, H, false);
    const small = [target(W / 4, H / 4, false), target(W / 4, H / 4, false)];
    const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (fragmentShader, uniforms, extra = {}) => {
      const material = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
      const scene = new THREE.Scene();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { material, draw: (to) => (renderer.setRenderTarget(to), renderer.render(scene, cam2)) };
    };
    const add = pass(
      `uniform sampler2D a; uniform float w; varying vec2 vUv;
       // A reflection can divide by zero on one pixel; dropped here, before it spreads.
       void main(){ vec3 c = texture2D(a, vUv).rgb;
         // Test sur les bits : certains pilotes effacent isnan() en optimisant.
         uvec3 b = floatBitsToUint(c) & 0x7f800000u;
         if (b.r == 0x7f800000u || b.g == 0x7f800000u || b.b == 0x7f800000u) c = vec3(0.);
         gl_FragColor = vec4(clamp(c, 0., 6.) * w, 1.); }`,
      { a: { value: shot.texture }, w: { value: 1 } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
    );
    // Long GPU jobs can return a wrong value on a single pixel. A pixel outside the
    // range of its eight neighbours (or not a number) is pulled back into it here,
    // before the bloom can spread it.
    const despeckle = pass(
      `uniform sampler2D a; varying vec2 vUv;
       bool bad(vec3 c){ uvec3 b = floatBitsToUint(c) & 0x7f800000u; return b.r == 0x7f800000u || b.g == 0x7f800000u || b.b == 0x7f800000u; }
       void main(){ vec2 px = 1. / vec2(textureSize(a, 0)); vec3 c = texture2D(a, vUv).rgb;
         vec3 lo = vec3(1e3), hi = vec3(0.);
         for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue;
           vec3 n = texture2D(a, vUv + px * vec2(x, y)).rgb; if (bad(n)) continue; lo = min(lo, n); hi = max(hi, n); }
         if (lo.r > 1e2) lo = hi = vec3(0.);
         vec3 slack = (hi - lo) * .2 + .004;
         gl_FragColor = vec4(bad(c) ? (lo + hi) * .5 : clamp(c, lo - slack, hi + slack), 1.); }`,
      { a: { value: sum.texture } },
    );
    const blur = pass(
      `uniform sampler2D a; uniform vec2 d; varying vec2 vUv;
       void main(){ vec3 c = vec3(0.); float s = 0.;
         for (int i = -12; i <= 12; i++) { float g = exp(-float(i*i) / 60.); c += texture2D(a, vUv + d * float(i)).rgb * g; s += g; }
         gl_FragColor = vec4(c / s, 1.); }`,
      { a: { value: null }, d: { value: new THREE.Vector2() } },
    );
    const finish = pass(
      `uniform sampler2D a, b; uniform float bloom, exposure, vignette, grain, frame; varying vec2 vUv;
       float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
       void main(){
         vec3 c = texture2D(a, vUv).rgb + texture2D(b, vUv).rgb * bloom;
         vec2 v = (vUv - .5) * vec2(.8, 1.);
         c *= exposure * (1. - vignette * smoothstep(.12, .75, length(v)));
         c = max(c, 0.);
         c = mix(c, .62 + .38 * tanh((c - .62) / .38), step(.62, c));
         c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
         float l = dot(c, vec3(.3, .6, .1));
         vec2 p = gl_FragCoord.xy + frame * vec2(37.7, 17.3);
         float n = h(p) + h(p + 91.7) - 1.;
         c += n * (grain * 4. * l * (1. - l) + .5 / 255.);
         gl_FragColor = vec4(c, 1.); }`,
      {
        a: { value: clean.texture }, b: { value: small[0].texture }, bloom: { value: 0 }, exposure: { value: 1 },
        vignette: { value: 0 }, grain: { value: 0 }, frame: { value: 0 },
      },
    );

    const camera = new THREE.PerspectiveCamera(30, W / H, 0.02, 200);
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const goal = new THREE.Vector3();
    // Camera given as [x, y, z, tilt°, azimuth°, distance, roll°, aperture]: it looks at
    // (x, y, z), which is also the point in focus.
    function aim([x, y, z, tilt, az, dist, roll, aperture], lens, px) {
      const r = Math.PI / 180;
      goal.set(x, y, z);
      camera.position.set(
        x + dist * Math.sin(tilt * r) * Math.sin(az * r),
        y - dist * Math.sin(tilt * r) * Math.cos(az * r),
        z + dist * Math.cos(tilt * r),
      );
      camera.up.set(-Math.sin(roll * r), Math.cos(roll * r), 0);
      camera.lookAt(goal);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(right, lens[0] * aperture).addScaledVector(up, lens[1] * aperture);
      camera.lookAt(goal);
      camera.near = Math.max(0.01, dist * 0.05);
      camera.far = dist * 6 + 40;
      camera.setViewOffset(W, H, px[0], px[1], W, H);
    }

    const one = new Uint8Array(4);
    function draw(t, film, samples, shutter) {
      renderer.setRenderTarget(sum);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      add.material.uniforms.w.value = 1 / samples;
      for (let i = 0; i < samples; i++) {
        const k = i + 1;
        const ts = Math.max(0, t + ((i + 0.5) / samples - 0.5) * (shutter / 360 / fps));
        const set = film.pick(ts);
        const view = set.update(ts, disc(halton(k, 5), halton(k, 7)));
        aim(view, disc(halton(k, 2), halton(k, 3)), [halton(k, 11) - 0.5, halton(k, 13) - 0.5]);
        renderer.setRenderTarget(shot);
        renderer.clear();
        renderer.render(set.scene, camera);
        add.draw(sum);
      }
      const grade = film.grade(t);
      despeckle.draw(clean);
      blur.material.uniforms.a.value = clean.texture;
      blur.material.uniforms.d.value.set(3 / W, 0);
      blur.draw(small[1]);
      blur.material.uniforms.a.value = small[1].texture;
      blur.material.uniforms.d.value.set(0, 3 / H);
      blur.draw(small[0]);
      const u = finish.material.uniforms;
      for (const key in grade) u[key].value = grade[key];
      u.frame.value = Math.round(t * fps) % 997;
      finish.draw(null);
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    }
    return { renderer, camera, draw };
  }
  return { create, clamp, mix, ease, seg, track, noiseTexture };
})();
