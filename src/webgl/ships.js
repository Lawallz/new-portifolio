import {
  Group,
  Mesh,
  Shape,
  Vector2,
  LatheGeometry,
  ExtrudeGeometry,
  CylinderGeometry,
  SphereGeometry,
  BoxGeometry,
  CircleGeometry,
  TorusGeometry,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  DoubleSide,
} from 'three';

/**
 * Naves "realistas" geradas em código: casco torneado (lathe), asas extrudadas
 * com chanfro, material PBR metálico com textura procedural de painéis,
 * cabine de vidro com clearcoat e bocais de motor com miolo incandescente.
 * Todas apontam para +X no espaço local.
 */

/* ------------------------------------------------------------------ */
/* Texturas procedurais                                               */
/* ------------------------------------------------------------------ */

function rand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Placas do casco: cor + mapa de rugosidade, com linhas, rebites, faixa e matrícula. */
function hullTextures({ base = '#c3c6d4', accent = '#8b5cf6', seed = 7, label = 'LWZ-07' }) {
  const W = 1024;
  const H = 512;
  const color = document.createElement('canvas');
  const rough = document.createElement('canvas');
  color.width = rough.width = W;
  color.height = rough.height = H;
  const c = color.getContext('2d');
  const r = rough.getContext('2d');
  const rnd = rand(seed);

  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  r.fillStyle = '#7a7a7a';
  r.fillRect(0, 0, W, H);

  // Placas com tons levemente diferentes
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * 16) * 64;
    const y = Math.floor(rnd() * 8) * 64;
    const w = 64 * (1 + Math.floor(rnd() * 3));
    const h = 64 * (1 + Math.floor(rnd() * 2));
    const tone = Math.floor(rnd() * 26) - 13;
    c.fillStyle = `rgba(${tone > 0 ? 255 : 0},${tone > 0 ? 255 : 0},${tone > 0 ? 255 : 0},${Math.abs(tone) / 110})`;
    c.fillRect(x, y, w, h);
    const g = 90 + Math.floor(rnd() * 90);
    r.fillStyle = `rgb(${g},${g},${g})`;
    r.fillRect(x, y, w, h);
  }

  // Linhas de painel
  c.strokeStyle = 'rgba(20,18,35,0.55)';
  c.lineWidth = 2;
  for (let x = 0; x <= W; x += 64) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y <= H; y += 64) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  // Rebites
  c.fillStyle = 'rgba(20,18,35,0.45)';
  for (let x = 6; x < W; x += 16) {
    for (let y = 0; y <= H; y += 64) c.fillRect(x, y + 5, 2, 2);
  }

  // Faixa de cor e marcas de desgaste
  c.fillStyle = accent;
  c.fillRect(0, H * 0.44, W, 22);
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.fillRect(0, H * 0.44 + 26, W, 3);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(40,30,60,${rnd() * 0.12})`;
    c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 30, 1 + rnd() * 3);
  }

  // Matrícula (o handle do Pedro) e listras de alerta perto da cauda
  if (label) {
    c.fillStyle = 'rgba(25,22,40,0.85)';
    c.font = 'bold 42px "Space Grotesk Variable", system-ui, sans-serif';
    c.fillText(label, W * 0.6, H * 0.35);
    c.fillText(label, W * 0.1, H * 0.35);
  }
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#1a1530' : '#f5c542';
    c.fillRect(W * 0.04 + i * 14, H * 0.72, 14, 18);
  }

  const map = new CanvasTexture(color);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const roughnessMap = new CanvasTexture(rough);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = RepeatWrapping;
  });
  return { map, roughnessMap };
}

/** Janelinhas acesas (mapa emissivo) para o cruzador. */
function windowTexture(seed = 3) {
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rnd = rand(seed);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 64; col++) {
      if (rnd() < 0.42) continue;
      const warm = rnd() < 0.75;
      g.fillStyle = warm ? `rgba(255,${200 + rnd() * 40},${140 + rnd() * 60},1)` : 'rgba(170,230,255,1)';
      g.fillRect(4 + col * 8, 18 + row * 16, 4, 3);
    }
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/* ------------------------------------------------------------------ */
/* Peças                                                              */
/* ------------------------------------------------------------------ */

/** Gira uma geometria de torno (eixo Y) para apontar para +X. */
const alongX = (geo) => geo.rotateZ(-Math.PI / 2);

function extrudeFlat(points, depth, bevel) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateX(Math.PI / 2); // deita a peça: o "y" do desenho vira o eixo das asas (z)
  return geo;
}

/** Bocal de motor: sino metálico + miolo incandescente. */
function nozzle(radius, length, metal, coreMat) {
  const group = new Group();
  const bell = new LatheGeometry(
    [
      [radius * 0.62, 0],
      [radius * 0.78, length * 0.35],
      [radius * 0.95, length * 0.75],
      [radius, length],
      [radius * 0.9, length],
    ].map(([x, y]) => new Vector2(x, y)),
    24,
  );
  bell.rotateZ(Math.PI / 2); // abre para -X (para trás)
  const bellMesh = new Mesh(bell, metal);
  group.add(bellMesh);
  const core = new Mesh(new CircleGeometry(radius * 0.85, 24), coreMat);
  core.rotation.y = -Math.PI / 2;
  core.position.x = -length * 0.92;
  group.add(core);
  return group;
}

/* ------------------------------------------------------------------ */
/* Caça                                                               */
/* ------------------------------------------------------------------ */

export function buildFighter({ accent = '#8b5cf6', engine = '#5eead4', seed = 7 } = {}) {
  const ship = new Group();
  const tex = hullTextures({ accent, seed, label: `LWZ-${String(seed).padStart(2, '0')}` });

  const hull = new MeshStandardMaterial({
    map: tex.map,
    roughnessMap: tex.roughnessMap,
    metalness: 0.75,
    roughness: 0.55,
    envMapIntensity: 1.1,
  });
  const wingTex = hullTextures({ accent, seed: seed + 1, label: '' });
  const wingMat = new MeshStandardMaterial({
    map: wingTex.map,
    roughnessMap: wingTex.roughnessMap,
    metalness: 0.75,
    roughness: 0.55,
  });
  const dark = new MeshStandardMaterial({ color: '#262236', metalness: 0.85, roughness: 0.35 });
  const glass = new MeshPhysicalMaterial({
    color: '#0c1730',
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.2,
  });
  const coreMat = new MeshBasicMaterial({ color: engine, toneMapped: false });

  // Fuselagem torneada, achatada na vertical
  const body = alongX(
    new LatheGeometry(
      [
        [0.0, -1.05],
        [0.14, -1.02],
        [0.21, -0.82],
        [0.25, -0.4],
        [0.25, 0.05],
        [0.21, 0.45],
        [0.14, 0.85],
        [0.06, 1.15],
        [0.0, 1.32],
      ].map(([x, y]) => new Vector2(x, y)),
      28,
    ),
  );
  body.scale(1, 0.72, 1);
  ship.add(new Mesh(body, hull));

  // Asa em delta com chanfro
  const wing = extrudeFlat(
    [
      [0.25, 0],
      [-0.5, 1.2],
      [-0.86, 1.22],
      [-0.72, 0.28],
      [-0.72, -0.28],
      [-0.86, -1.22],
      [-0.5, -1.2],
    ],
    0.035,
    0.018,
  );
  const wings = new Mesh(wing, wingMat);
  wings.position.y = -0.04;
  ship.add(wings);

  // Canards pequenos perto do nariz
  const canard = extrudeFlat(
    [
      [0.75, 0],
      [0.48, 0.42],
      [0.38, 0.42],
      [0.45, 0],
      [0.38, -0.42],
      [0.48, -0.42],
    ],
    0.02,
    0.008,
  );
  ship.add(new Mesh(canard, dark));

  // Derivas inclinadas
  [-1, 1].forEach((side) => {
    const fin = extrudeFlat(
      [
        [-0.45, 0],
        [-0.78, 0.42],
        [-0.92, 0.42],
        [-0.86, 0],
      ],
      0.022,
      0.008,
    );
    const m = new Mesh(fin, wingMat);
    m.rotation.x = side * 1.15; // abre em V
    m.position.set(0, 0.08, side * 0.22);
    ship.add(m);
  });

  // Naceles e bocais
  [-1, 1].forEach((side) => {
    const nacelle = alongX(new CylinderGeometry(0.1, 0.13, 0.62, 20));
    const n = new Mesh(nacelle, dark);
    n.position.set(-0.68, -0.02, side * 0.34);
    ship.add(n);
    const intake = new Mesh(alongX(new CylinderGeometry(0.075, 0.1, 0.08, 20)), hull);
    intake.position.set(-0.35, -0.02, side * 0.34);
    ship.add(intake);
    const nz = nozzle(0.12, 0.2, dark, coreMat);
    nz.position.set(-0.99, -0.02, side * 0.34);
    ship.add(nz);
  });

  // Canhões nas pontas das asas
  [-1, 1].forEach((side) => {
    const gun = new Mesh(alongX(new CylinderGeometry(0.018, 0.022, 0.75, 10)), dark);
    gun.position.set(-0.35, -0.04, side * 1.2);
    ship.add(gun);
  });

  // Cabine
  const canopy = new Mesh(new SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(1.9, 0.75, 0.62);
  canopy.position.set(0.38, 0.1, 0);
  ship.add(canopy);

  // Detalhes ("greebles") no dorso
  const rnd = rand(seed + 11);
  for (let i = 0; i < 9; i++) {
    const g = new Mesh(new BoxGeometry(0.05 + rnd() * 0.12, 0.025, 0.04 + rnd() * 0.08), dark);
    g.position.set(-0.75 + rnd() * 0.85, 0.15, (rnd() - 0.5) * 0.22);
    ship.add(g);
  }
  const antenna = new Mesh(new CylinderGeometry(0.006, 0.006, 0.28, 6), dark);
  antenna.position.set(-0.2, 0.28, 0.05);
  antenna.rotation.z = -0.5;
  ship.add(antenna);

  ship.userData.engines = [new Vector2(-1.18, 0.34), new Vector2(-1.18, -0.34)]; // (x, z)
  ship.userData.wingTips = 1.22;
  return ship;
}

/* ------------------------------------------------------------------ */
/* Cruzador                                                           */
/* ------------------------------------------------------------------ */

export function buildCruiser({ engine = '#93c5fd', seed = 19 } = {}) {
  // Nave de exploração de longo alcance: espinha comprida, anel habitacional
  // girando, módulos de carga, radiadores e janelas acesas.
  const ship = new Group();
  const tex = hullTextures({ base: '#b4b7c6', accent: '#4f46e5', seed, label: 'ISV LAWALLZ' });
  tex.map.repeat.set(2, 1);
  tex.roughnessMap.repeat.set(2, 1);
  const windows = windowTexture(seed);
  windows.repeat.set(2, 1);

  const hull = new MeshStandardMaterial({
    map: tex.map,
    roughnessMap: tex.roughnessMap,
    metalness: 0.7,
    roughness: 0.55,
    emissive: '#ffffff',
    emissiveMap: windows,
    emissiveIntensity: 1.6,
  });
  const plain = new MeshStandardMaterial({ map: tex.map, roughnessMap: tex.roughnessMap, metalness: 0.7, roughness: 0.6 });
  const dark = new MeshStandardMaterial({ color: '#1f1c2e', metalness: 0.85, roughness: 0.4 });
  const radiatorMat = new MeshStandardMaterial({
    color: '#3a3652',
    metalness: 0.6,
    roughness: 0.45,
    emissive: '#f97316',
    emissiveIntensity: 0.06,
  });
  const coreMat = new MeshBasicMaterial({ color: engine, toneMapped: false });

  // Módulo de comando (proa) torneado
  const bow = alongX(
    new LatheGeometry(
      [
        [0.0, 1.2],
        [0.16, 1.9],
        [0.3, 2.35],
        [0.34, 2.6],
        [0.3, 2.85],
        [0.16, 3.05],
        [0.0, 3.12],
      ].map(([x, y]) => new Vector2(x, y)),
      32,
    ),
  );
  ship.add(new Mesh(bow, hull));

  // Espinha central (treliça sugerida por um cilindro fino + anéis)
  const spine = new Mesh(alongX(new CylinderGeometry(0.11, 0.11, 3.6, 16)), dark);
  spine.position.x = -0.6;
  ship.add(spine);
  [-1.9, -0.9, 0.1, 0.9].forEach((x) => {
    const collar = new Mesh(alongX(new CylinderGeometry(0.17, 0.17, 0.08, 20)), plain);
    collar.position.x = x;
    ship.add(collar);
  });

  // Anel habitacional (gira em Fleet.update) com raios
  const ring = new Group();
  ring.add(new Mesh(new TorusGeometry(0.85, 0.09, 16, 64), hull));
  for (let i = 0; i < 4; i++) {
    const spoke = new Mesh(new CylinderGeometry(0.025, 0.025, 1.7, 8), dark);
    spoke.rotation.x = (i * Math.PI) / 4;
    ring.add(spoke);
  }
  ring.rotation.y = Math.PI / 2; // plano do anel perpendicular à espinha
  ring.position.x = 0.45;
  const ringPivot = new Group();
  ringPivot.add(ring);
  ship.add(ringPivot);

  // Módulos de carga em volta da espinha
  const rnd = rand(seed);
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2 + Math.PI / 4;
      const crate = new Mesh(new BoxGeometry(0.42, 0.2, 0.2), rnd() < 0.3 ? dark : plain);
      crate.position.set(-0.45 - i * 0.48, Math.sin(angle) * 0.22, Math.cos(angle) * 0.22);
      crate.rotation.x = angle;
      ship.add(crate);
    }
  }

  // Radiadores (painéis finos, levemente aquecidos)
  [-1, 1].forEach((side) => {
    const panel = new Mesh(new BoxGeometry(1.1, 0.015, 0.55), radiatorMat);
    panel.position.set(-1.25, 0, side * 0.55);
    ship.add(panel);
    const panel2 = new Mesh(new BoxGeometry(1.1, 0.55, 0.015), radiatorMat);
    panel2.position.set(-1.25, side * 0.55, 0);
    ship.add(panel2);
  });

  // Antena parabólica
  const dish = new Mesh(new SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3.2), plain);
  dish.material = plain;
  dish.rotation.z = Math.PI / 2.6;
  dish.position.set(1.15, 0.32, 0);
  ship.add(dish);

  // Propulsão: bloco + bocal principal + dois auxiliares
  const block = new Mesh(alongX(new CylinderGeometry(0.3, 0.36, 0.5, 24)), dark);
  block.position.x = -2.6;
  ship.add(block);
  const engines = [];
  [
    [0, 0, 0.32],
    [0, 0.34, 0.12],
    [0, -0.34, 0.12],
  ].forEach(([y, z, r]) => {
    const nz = nozzle(r, 0.36, dark, coreMat);
    nz.position.set(-2.85, y, z);
    ship.add(nz);
    engines.push(new Vector2(-3.2, z));
  });

  ship.userData.engines = engines;
  ship.userData.wingTips = 0.95;
  ship.userData.spin = ringPivot; // anel girando
  hull.side = DoubleSide;
  return ship;
}
