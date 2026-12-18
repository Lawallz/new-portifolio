import {
  Group,
  Mesh,
  Sprite,
  SpriteMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  AdditiveBlending,
  DoubleSide,
  Color,
  MathUtils,
  LinearSRGBColorSpace,
} from 'three';
import { buildFighter, buildCruiser } from './ships.js';

const raw = (hex) => new Color().setHex(parseInt(hex.slice(1), 16), LinearSRGBColorSpace);

/** Textura de brilho radial (motor e luzes de navegação). */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** Textura do rastro: forte junto ao motor (direita), some na cauda (esquerda). */
function trailTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const g = c.getContext('2d');
  const h = g.createLinearGradient(0, 0, 256, 0);
  h.addColorStop(0, 'rgba(255,255,255,0)');
  h.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  h.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = h;
  g.fillRect(0, 0, 256, 16);
  // afina nas bordas de cima e de baixo
  const v = g.createLinearGradient(0, 0, 0, 16);
  v.addColorStop(0, 'rgba(0,0,0,1)');
  v.addColorStop(0.5, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 16);
  return new CanvasTexture(c);
}

/**
 * Naves e estrelas cadentes que cruzam o fundo da cena.
 * Tudo aponta para +X no espaço local; naves que vão para a esquerda giram 180°.
 */
export class Fleet {
  constructor(scene, { lowPower = false, reducedMotion = false, light, encode = false }) {
    this.encode = encode; // cena renderizada num alvo linear: converte as naves para sRGB no shader
    this.scene = scene;
    this.reducedMotion = reducedMotion;
    this.glow = glowTexture();
    this.trail = trailTexture();
    this.light = light;
    this.time = 0;

    this.ships = [];
    const fighters = lowPower ? 2 : 5;
    for (let i = 0; i < fighters; i++) this.ships.push(this._makeShip({ kind: 'fighter', wait: 1.2 + i * 2.6 }));
    if (!lowPower) this.ships.push(this._makeShip({ kind: 'cruiser', wait: 9 }));

    // Esquadrilha: líder + dois alas (só desktop)
    this.squad = lowPower ? [] : [0, 1, 2].map((i) => this._makeShip({ kind: 'fighter', wait: Infinity, squad: i }));
    this.squadWait = 6;
    this.ships.push(...this.squad);

    this.meteors = [];
    if (!reducedMotion) for (let i = 0; i < 2; i++) this.meteors.push(this._makeMeteor(4 + i * 7));
  }

  /* ---------------------------------------------------------------- */

  _sprite(color, scale) {
    const s = new Sprite(
      new SpriteMaterial({ map: this.glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true }),
    );
    s.scale.setScalar(scale);
    return s;
  }

  _trailMesh(color) {
    const m = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: this.trail, color, blending: AdditiveBlending, depthWrite: false, transparent: true, side: DoubleSide }),
    );
    return m;
  }

  /** Converte a saída dos materiais PBR para sRGB (o pós-processamento não tem OutputPass). */
  _encode(model) {
    if (!this.encode) return;
    model.traverse((o) => {
      const mat = o.material;
      if (!mat || !(mat.isMeshStandardMaterial || mat.isMeshBasicMaterial)) return;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\n  gl_FragColor = sRGBTransferOETF(gl_FragColor);',
        );
      };
      mat.needsUpdate = true;
    });
  }

  _makeShip({ kind, wait, squad = -1 }) {
    const cruiser = kind === 'cruiser';
    const root = new Group(); //  posição + direção
    const body = new Group(); //  rolagem nas curvas
    root.add(body);

    const palettes = [
      ['#8b5cf6', '#5eead4'],
      ['#6366f1', '#34d399'],
      ['#a855f7', '#67e8f9'],
      ['#10b981', '#a5b4fc'],
    ];
    const [accent, engineColor] = cruiser ? ['#4f46e5', '#93c5fd'] : palettes[this.ships.length % palettes.length];
    const model = cruiser ? buildCruiser({ engine: engineColor }) : buildFighter({ accent, engine: engineColor, seed: 7 + this.ships.length * 3 });
    this._encode(model);
    body.add(model);

    // Brilho e rastro em cada bocal
    const flames = [];
    const trails = [];
    for (const e of model.userData.engines) {
      const flame = this._sprite(engineColor, cruiser ? 0.9 : 0.5);
      flame.position.set(e.x, 0, e.y);
      const trail = this._trailMesh(engineColor);
      trail.position.set(e.x, 0, e.y);
      body.add(flame, trail);
      flames.push(flame);
      trails.push(trail);
    }

    // Luzes de navegação piscando nas pontas das asas
    const tip = model.userData.wingTips;
    const red = this._sprite('#f43f5e', cruiser ? 0.4 : 0.22);
    const green = this._sprite('#34d399', cruiser ? 0.4 : 0.22);
    red.position.set(cruiser ? -1.6 : -0.6, 0, tip);
    green.position.set(cruiser ? -1.6 : -0.6, 0, -tip);
    body.add(red, green);

    root.visible = false;
    root.scale.setScalar(cruiser ? 1.6 : 0.85);
    this.scene.add(root);
    const tail = model.userData.engines[0].x;
    return { kind, squad, spin: model.userData.spin, root, body, flames, trails, red, green, tail, active: false, wait, vx: 0, vy: 0, dir: 1, phase: Math.random() * 10 };
  }

  /** Nave abatida no modo piloto: some e volta depois de um tempo. */
  destroy(ship) {
    ship.active = false;
    ship.root.visible = false;
    ship.wait = ship.kind === 'cruiser' ? MathUtils.randFloat(15, 25) : MathUtils.randFloat(1.5, 4);
  }

  /** Lança a esquadrilha em formação de V, todos com a mesma rota. */
  _spawnSquad(view) {
    const [lead, ...wings] = this.squad;
    this._spawnShip(lead, view);
    lead.root.position.z = -4;
    lead.vx = 5.5 * lead.dir;
    lead.vy *= 0.3;
    wings.forEach((ship, i) => {
      const side = i === 0 ? 1 : -1;
      ship.dir = lead.dir;
      ship.vx = lead.vx;
      ship.vy = lead.vy;
      ship.limit = lead.limit + 3;
      ship.root.rotation.copy(lead.root.rotation);
      ship.root.position.set(
        lead.root.position.x - lead.dir * 1.6,
        lead.root.position.y + side * 0.9,
        lead.root.position.z - 1.2,
      );
      ship.phase = lead.phase + i;
      ship.active = true;
      ship.root.visible = true;
    });
  }

  _makeMeteor(wait) {
    const trail = this._trailMesh('#cffafe');
    const head = this._sprite('#ecfeff', 0.6);
    const root = new Group();
    root.add(trail, head);
    root.visible = false;
    this.scene.add(root);
    return { root, trail, head, active: false, wait, life: 0, vx: 0, vy: 0 };
  }

  /* ---------------------------------------------------------------- */

  _spawnShip(ship, view) {
    const cruiser = ship.kind === 'cruiser';
    const z = cruiser ? MathUtils.randFloat(-30, -22) : MathUtils.randFloat(-12, -2);
    const depth = (9 - z) / 9; // meia-largura visível cresce com a distância
    const hw = view.halfW * depth;
    const hh = view.halfH * depth;
    ship.dir = Math.random() < 0.5 ? 1 : -1;
    const speed = cruiser ? MathUtils.randFloat(1.2, 1.8) : MathUtils.randFloat(3.5, 6.5);
    ship.vx = speed * ship.dir;
    ship.vy = MathUtils.randFloatSpread(0.5) * speed * 0.25;
    ship.root.position.set(-ship.dir * (hw + 4), MathUtils.randFloatSpread(1.3) * hh, z);
    ship.root.rotation.set(0, ship.dir === 1 ? 0 : Math.PI, Math.atan2(ship.vy, Math.abs(ship.vx)) * ship.dir);
    ship.limit = hw + 5;
    ship.active = true;
    ship.root.visible = true;
  }

  _spawnMeteor(m, view) {
    const z = MathUtils.randFloat(-45, -25);
    const depth = (9 - z) / 9;
    const hw = view.halfW * depth;
    const hh = view.halfH * depth;
    const angle = MathUtils.degToRad(MathUtils.randFloat(-35, -15)) + (Math.random() < 0.5 ? 0 : Math.PI);
    const speed = MathUtils.randFloat(45, 70);
    m.vx = Math.cos(angle) * speed;
    m.vy = Math.sin(angle) * speed;
    m.root.position.set(MathUtils.randFloatSpread(1.4) * hw, hh * MathUtils.randFloat(0.3, 0.9), z);
    m.root.rotation.z = angle;
    m.life = 0;
    m.active = true;
    m.root.visible = true;
  }

  /**
   * @param {number} dt
   * @param {{ halfW: number, halfH: number, warp: number, intro: number }} view
   */
  update(dt, view) {
    this.time += dt;
    const pace = this.reducedMotion ? 0.3 : 1 + view.warp * 4;

    if (this.squad.length && this.squad.every((s) => !s.active)) {
      this.squadWait -= dt * (view.intro > 0.9 ? 1 : 0);
      if (this.squadWait <= 0) {
        this._spawnSquad(view);
        this.squadWait = MathUtils.randFloat(18, 30);
      }
    }

    for (const ship of this.ships) {
      if (!ship.active) {
        if (ship.squad >= 0) continue;
        ship.wait -= dt * (view.intro > 0.9 ? 1 : 0); // só começam depois da entrada
        if (ship.wait <= 0) this._spawnShip(ship, view);
        continue;
      }
      ship.root.position.x += ship.vx * dt * pace;
      ship.root.position.y += ship.vy * dt * pace;
      // leve rolagem, como se ajustasse a rota
      ship.body.rotation.x = ship.kind === 'cruiser' ? 0.35 + Math.sin(this.time * 0.3) * 0.05 : 0.6 + Math.sin(this.time * 0.9 + ship.phase) * 0.25;
      // rastro: mais longo com a velocidade de dobra
      const len = (ship.kind === 'cruiser' ? 3.5 : 1.8) * (1 + view.warp * 3);
      const flicker = 0.75 + Math.sin(this.time * 30 + ship.phase) * 0.25;
      ship.trails.forEach((trail) => {
        trail.scale.set(len, ship.kind === 'cruiser' ? 0.3 : 0.13, 1);
        trail.position.x = ship.tail - len / 2;
      });
      ship.flames.forEach((flame) => (flame.material.opacity = flicker));
      if (ship.spin) ship.spin.rotation.x += dt * 0.35; // anel habitacional girando
      const blink = Math.sin(this.time * 4 + ship.phase) > 0.6 ? 1 : 0.1;
      ship.red.material.opacity = blink;
      ship.green.material.opacity = 1.1 - blink;

      if (Math.abs(ship.root.position.x) > ship.limit && Math.sign(ship.root.position.x) === ship.dir) {
        ship.active = false;
        ship.root.visible = false;
        ship.wait = ship.kind === 'cruiser' ? MathUtils.randFloat(22, 38) : MathUtils.randFloat(3, 11);
      }
    }

    for (const m of this.meteors) {
      if (!m.active) {
        m.wait -= dt * (view.intro > 0.9 ? 1 : 0);
        if (m.wait <= 0) this._spawnMeteor(m, view);
        continue;
      }
      m.life += dt;
      m.root.position.x += m.vx * dt;
      m.root.position.y += m.vy * dt;
      const fade = Math.sin(Math.min(m.life / 0.9, 1) * Math.PI); // acende e apaga
      m.trail.scale.set(9, 0.18, 1);
      m.trail.position.x = -4.5;
      m.trail.material.opacity = fade;
      m.head.material.opacity = fade;
      if (m.life > 0.9) {
        m.active = false;
        m.root.visible = false;
        m.wait = MathUtils.randFloat(5, 14);
      }
    }
  }
}
