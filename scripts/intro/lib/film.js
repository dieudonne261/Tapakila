// La boucle du logo, dix secondes, un seul plan. Le ticket s'éteint et son Wi-Fi s'allume ; le signal part en onde et
// retourne tous les tickets autour de lui ; une seconde onde revient du bord et ne laisse que le logo. Chaque ticket
// fait un tour complet : la dernière image est la première.
window.buildFilm = (renderer) => {
  const { clamp, mix, ease, seg, track } = Engine;
  const LENGTH = 10;

  // ---- Logo : tracés du kit (version blanche), une unité = 100 unités de la grille, centré sur le ticket.
  const TICKET =
    "M48 40H208A28 28 0 0 1 236 68V101.47A5 5 0 0 1 231.93 106.38A22 22 0 0 0 231.93 149.62A5 5 0 0 1 236 154.53" +
    "V188A28 28 0 0 1 208 216H48A28 28 0 0 1 20 188V154.53A5 5 0 0 1 24.07 149.62A22 22 0 0 0 24.07 106.38" +
    "A5 5 0 0 1 20 101.47V68A28 28 0 0 1 48 40Z";
  const WIFI = [
    "M113 182A15 15 0 1 0 143 182A15 15 0 1 0 113 182Z",
    "M95.21 145.59A49 49 0 0 1 160.79 145.59A10 10 0 0 1 147.4 160.45A29 29 0 0 0 108.6 160.45A10 10 0 0 1 95.21 145.59Z",
    "M72.46 120.32A83 83 0 0 1 183.54 120.32A10 10 0 0 1 170.16 135.18A63 63 0 0 0 85.84 135.18A10 10 0 0 1 72.46 120.32Z",
    "M49.71 95.05A117 117 0 0 1 206.29 95.05A10 10 0 0 1 192.91 109.91A97 97 0 0 0 63.09 109.91A10 10 0 0 1 49.71 95.05Z",
  ];
  const DOT = [0, (128 - 182) / 100];

  /** Points d'un tracé SVG (M, H, V, A, Z) ; `fine` : longueur d'un segment d'arc, en unités de la grille. */
  function points(d, fine) {
    const out = [];
    let [x, y] = [0, 0];
    for (const [, c, args] of d.matchAll(/([MHVAZ])([^MHVAZ]*)/g)) {
      const n = (args.match(/-?[\d.]+/g) ?? []).map(Number);
      if (c === "M") out.push([(x = n[0]), (y = n[1])]);
      if (c === "H") out.push([(x = n[0]), y]);
      if (c === "V") out.push([x, (y = n[0])]);
      if (c !== "A") continue;
      const [r0, , , large, sweep, x2, y2] = n;
      const [dx, dy] = [(x - x2) / 2, (y - y2) / 2];
      const half = dx * dx + dy * dy;
      const r = Math.max(r0, Math.sqrt(half));
      const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (r * r - half) / half));
      const [cx, cy] = [k * dy + (x + x2) / 2, -k * dx + (y + y2) / 2];
      const a0 = Math.atan2(y - cy, x - cx);
      let da = Math.atan2(y2 - cy, x2 - cx) - a0;
      if (sweep && da < 0) da += 2 * Math.PI;
      if (!sweep && da > 0) da -= 2 * Math.PI;
      const steps = Math.max(3, Math.ceil((Math.abs(da) * r) / fine));
      for (let i = 1; i <= steps; i++) out.push([cx + r * Math.cos(a0 + (da * i) / steps), cy + r * Math.sin(a0 + (da * i) / steps)]);
      [x, y] = [x2, y2];
    }
    const v = out.map(([a, b]) => new THREE.Vector2((a - 128) / 100, (128 - b) / 100));
    if (v[0].distanceTo(v.at(-1)) < 1e-4) v.pop();
    return v;
  }
  const THICK = 0.07;
  function ticketGeometry(fine, bevel, segments) {
    const shape = new THREE.Shape(points(TICKET, fine));
    shape.holes = WIFI.map((d) => new THREE.Path(points(d, fine)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: THICK - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments,
    }).translate(0, 0, bevel - THICK / 2);
    const normal = g.getAttribute("normal");
    // Papier blanc devant, noir derrière : un ticket retourné disparaît dans le fond.
    const face = Float32Array.from({ length: normal.count }, (_, i) => (normal.getZ(i) > 0.6 ? 1 : normal.getZ(i) < -0.6 ? -1 : 0));
    g.setAttribute("face", new THREE.BufferAttribute(face, 1));
    return g;
  }

  // ---- La nappe de tickets
  const [STEP_X, STEP_Y] = [2.42, 2.02];
  const [COLS, ROWS] = [23, 27];
  const seats = [];
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const [x, y] = [(i - (COLS - 1) / 2) * STEP_X, (j - (ROWS - 1) / 2) * STEP_Y];
      seats.push({ x, y, r: Math.hypot(x, y), a: Math.atan2(y, x) });
    }
  seats.sort((a, b) => a.r - b.r);
  const count = seats.length;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0, 0, 0);
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.02, 0.02, 0.02);
  for (const [x, y, z, w, h, level] of [[-7, 6, 5, 3, 12, 5], [8, -3, 5, 2, 12, 3], [0, 0, 10, 5, 5, 0.6]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
  scene.environmentIntensity = 0.16;

  const flatness = { value: 1 }; // 1 : le logo, blanc pur et sans relief.
  const pool = { value: new THREE.Vector2() }; // Centre de la flaque de lumière, qui suit la caméra.
  const paper = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
  paper.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { flatness, pool });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float face; attribute vec2 lit; varying float vFace; varying float vLit; varying vec2 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace = face; vLit = lit.x; vGround = (instanceMatrix * vec4(position, 1.)).xy;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float flatness; uniform vec2 pool; varying float vFace; varying float vLit; varying vec2 vGround;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vFace < -.5 ? vec3(.004) : vFace < .5 ? vec3(.5) : vec3(.86);")
      .replace("#include <opaque_fragment>", "float away = length(vGround - pool); if (vFace < -.5) outgoingLight *= .22; outgoingLight = mix(outgoingLight * vLit * (.1 + .9 * exp(-away * away / 62.)), vFace > .5 ? vec3(2.6 * vLit) : vec3(0.), flatness);\n#include <opaque_fragment>");
  };

  const near = 1; // Le ticket du centre, vu de près : découpe fine.
  const lit = [];
  const layer = (geometry, material, n) => {
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    a.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("lit", a);
    lit.push(a);
    scene.add(mesh);
    return mesh;
  };
  const hero = layer(ticketGeometry(1.2, 0.007, 3), paper, near);
  const crowd = layer(ticketGeometry(5, 0.007, 1), paper, count - near);
  for (const m of [hero, crowd]) m.castShadow = m.receiveShadow = true;

  // Lumière du signal : une plaque dans l'épaisseur du ticket, noire, qui s'allume du point vers les arcs.
  const beam = new THREE.ShaderMaterial({
    uniforms: { still: { value: 0 } },
    vertexShader: `attribute vec2 lit; varying vec2 p; varying vec2 vLit;
      void main(){ p = position.xy; vLit = lit; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p; varying vec2 vLit;
      void main(){ float d = length(p - vec2(0., ${DOT[1].toFixed(3)}));
        // vLit : vitesse à laquelle la lumière retombe, et distance parcourue par le signal (négative : pas parti).
        float front = vLit.y; float after = smoothstep(front + .05, front - .12, d);
        float crest = exp(-pow((d - front) / .16, 2.)); float tail = exp(-max(front - d, 0.) * vLit.x);
        gl_FragColor = vec4(vec3(after * tail * 1.5 + crest * 2.2) * step(0., front), 1.); }`,
    side: THREE.DoubleSide,
  });
  const plate = () => new THREE.ShapeGeometry(new THREE.Shape(points(TICKET, 6).map((v) => v.multiplyScalar(0.985))));
  const heroBeam = layer(plate(), beam, near);
  const crowdBeam = layer(plate(), beam, count - near);

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight(0xffffff, 0x222222, 0.07);
  scene.add(fill);

  // ---- Le temps
  const OUT = 2.5; // L'onde quitte le logo.
  const SPEED = 5.2;
  const BACK = 8.55; // La seconde onde atteint le logo.
  const FLIP = 0.95;
  const camera = track([
    // x, y, z, inclinaison, azimut, distance, roulis, ouverture
    [0, 0, 0, 0, 0, 0, 9.5, 0, 0],
    [0.9, 0, 0, 0, 0, 0, 9.5, 0, 0],
    [2.45, 0, -0.12, 0, 13, 6, 7.4, 0, 0.02],
    [3.7, 0.3, 0.1, 0, 46, 22, 9.6, -2, 0.09],
    [5.1, 1.1, 0.8, 0, 64, 40, 9.2, -3, 0.17],
    [6.4, 0.6, 0.5, 0, 52, 12, 13.5, 0, 0.12],
    [7.6, 0, 0, 0, 18, 0, 17.5, 0, 0.03],
    [9.15, 0, 0, 0, 0, 0, 9.5, 0, 0],
    [10, 0, 0, 0, 0, 0, 9.5, 0, 0],
  ]);
  const o = new THREE.Object3D();
  const [axis, turn, slope] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];

  function update(time, lens) {
    const t = clamp(time, 0, LENGTH);
    flatness.value = 1 - seg(t, 0.95, 1.75, ease.sine) + seg(t, 8.7, 9.35, ease.sine);
    // Houle : naît avec l'onde, s'apaise avant le retour.
    const swell = seg(t, 2.9, 4.4, ease.sine) * (1 - seg(t, 6.2, 8.2, ease.sine));
    seats.forEach((s, i) => {
      const go = OUT + s.r / SPEED;
      const home = BACK - s.r / 9.5;
      const first = i === 0;
      const a = first ? 1 : seg(t, go, go + FLIP, ease.io);
      const b = first ? 0 : seg(t, home - FLIP, home, ease.io);
      const phase = s.r * 1.05 - (t - OUT) * 4.6;
      const wave = swell * 0.4 * Math.exp(-s.r * 0.035);
      const lift = Math.sin(Math.PI * a) * 0.95 * (a < 1 ? 1 : 0) + Math.sin(Math.PI * b) * 0.7 * (b < 1 ? 1 : 0);
      o.position.set(s.x, s.y, lift + wave * Math.sin(phase));
      // Bascule autour de la tangente à l'onde : le mouvement s'éloigne du centre, puis y revient.
      axis.set(-Math.sin(s.a), Math.cos(s.a), 0);
      turn.setFromAxisAngle(axis, Math.PI * (1 + a + b) + (first ? -Math.PI * 2 : 0));
      slope.setFromAxisAngle(axis, -Math.atan(wave * 1.05 * Math.cos(phase)));
      o.quaternion.copy(slope).multiply(turn);
      o.updateMatrix();
      const [body, light, k, state, glow] = first ? [hero, heroBeam, 0, lit[0], lit[2]] : [crowd, crowdBeam, i - near, lit[1], lit[3]];
      body.setMatrixAt(k, o.matrix);
      light.setMatrixAt(k, o.matrix);
      // Hors de l'onde, un ticket retourné n'existe pas : ni reflet, ni bord.
      const seen = seg(t, go - 0.12, go + 0.3, ease.sine) * (1 - seg(t, home - 0.3, home + 0.02, ease.sine));
      // Le ticket du centre garde un filet de lumière pendant que son Wi-Fi s'allume.
      const level = first ? mix(1, 0.05, seg(t, 0.95, 1.7, ease.sine)) + 0.95 * seg(t, OUT - 0.05, OUT + 0.7, ease.sine) : seen;
      const spark = first ? (t < 1.35 || t > 5 ? -1 : (t - 1.35) * 1.15 - 0.05) : (t - go - 0.35) * 2.2;
      const calm = t > 7.4 ? -1 : spark;
      state.setXY(k, level, 0);
      glow.setXY(k, first ? mix(0.5, 6, seg(t, 2.5, 3.2)) : 1.7, calm);
    });
    for (const m of [hero, crowd, heroBeam, crowdBeam]) m.instanceMatrix.needsUpdate = true;
    for (const a of lit) a.needsUpdate = true;

    const view = camera(t);
    pool.value.set(view[0], view[1]);
    const turnAround = seg(t, 2.4, 8.4, ease.sine);
    const [az, el] = [mix(2.5, 0.6, turnAround), mix(0.5, 0.92, turnAround ** 2)];
    sun.target.position.set(view[0], view[1], 0);
    sun.position.set(
      view[0] + 26 * Math.cos(el) * Math.cos(az) + lens[0] * 1.3,
      view[1] + 26 * Math.cos(el) * Math.sin(az) + lens[1] * 1.3,
      26 * Math.sin(el),
    );
    sun.intensity = 4.1;
    return view;
  }

  const set = { scene, update };
  return {
    sets: [set],
    pick: () => set,
    grade: (t) => ({
      bloom: 0.5 * seg(t, 1.2, 1.8, ease.sine) * (1 - 0.7 * seg(t, 3.4, 4.6, ease.sine)) * (1 - seg(t, 7.6, 8.8, ease.sine)),
      exposure: 1,
      vignette: 0.5 * seg(t, 2.4, 4, ease.sine) * (1 - seg(t, 7.4, 8.8, ease.sine)),
      grain: 0,
    }),
  };
};
