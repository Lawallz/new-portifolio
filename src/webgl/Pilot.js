import { Group, Mesh, Sprite, SpriteMaterial, MeshBasicMaterial, PlaneGeometry, AdditiveBlending, DoubleSide, Vector3, MathUtils } from 'three';
import { buildFighter } from './ships.js';

/**
 * Modo piloto (easter egg): um caça controlado pelo teclado, voando no plano
 * da tela. Lasers que acertam o planeta disparam a onda de choque; os que
 * acertam naves da frota fazem elas explodirem.
 *
 * Controles: WASD/setas movem, Espaço = turbo, F ou clique = atirar, Esc = sair.
 */
export class Pilot {
  /** @param {import('./PlanetScene.js').PlanetScene} world */
  constructor(world) {
    this.world = world;
    this.active = false;
    this.keys = new Set();
    this.vel = new Vector3();
    this.facing = 1;
    this.cooldown = 0;
    this.score = 0;
    this.hud = null;

    this.ship = new Group();
    const model = buildFighter({ accent: '#34d399', engine: '#a7f3d0', seed: 42 });
    world.fleet._encode(model);
    this.model = model;
    this.ship.add(model);
    this.flames = model.userData.engines.map((e) => {
      const s = world.fleet._sprite('#a7f3d0', 0.6);
      s.position.set(e.x, 0, e.y);
      model.add(s);
      return s;
    });
    this.trails = model.userData.engines.map((e) => {
      const t = world.fleet._trailMesh('#5eead4');
      t.position.set(e.x, 0, e.y);
      model.add(t);
      return t;
    });
    this.ship.visible = false;
    this.ship.scale.setScalar(0.55);
    world.scene.add(this.ship);

    // Lasers (pool) e explosões (pool)
    const laserGeo = new PlaneGeometry(1.8, 0.11);
    this.lasers = Array.from({ length: 24 }, () => {
      const m = new Mesh(
        laserGeo,
        new MeshBasicMaterial({ color: '#bbf7d0', blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide }),
      );
      m.visible = false;
      world.scene.add(m);
      return { mesh: m, vx: 0, life: 0 };
    });
    this.blasts = Array.from({ length: 8 }, () => {
      const s = new Sprite(
        new SpriteMaterial({ map: world.fleet.glow, color: '#fde68a', blending: AdditiveBlending, transparent: true, depthWrite: false }),
      );
      s.visible = false;
      world.scene.add(s);
      return { sprite: s, life: 0 };
    });
  }

  /* -------------------------------------------------------------- */

  start(hud) {
    if (this.active) return;
    this.active = true;
    this.hud = hud;
    this.score = 0;
    this._renderHud();
    this.vel.set(0, 0, 0);
    this.facing = 1;
    this.ship.position.set(-this.world.halfW * 0.6, 0, 3);
    this.ship.rotation.set(0, 0, 0);
    this.ship.visible = true;
    window.addEventListener('keydown', this._down);
    window.addEventListener('keyup', this._up);
    window.addEventListener('pointerdown', this._shootClick);
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.ship.visible = false;
    this.keys.clear();
    this.lasers.forEach((l) => (l.mesh.visible = false));
    window.removeEventListener('keydown', this._down);
    window.removeEventListener('keyup', this._up);
    window.removeEventListener('pointerdown', this._shootClick);
  }

  _down = (event) => {
    const k = event.key.toLowerCase();
    if (k === 'escape') {
      document.dispatchEvent(new CustomEvent('pilot:end'));
      return;
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'f'].includes(k)) {
      event.preventDefault();
      this.keys.add(k);
    }
  };

  _up = (event) => this.keys.delete(event.key.toLowerCase());

  _shootClick = (event) => {
    if (event.target.closest?.('button, a')) return;
    this._fire();
  };

  _renderHud() {
    const el = this.hud?.querySelector('[data-pilot-score]');
    if (el) el.textContent = String(this.score);
  }

  /* -------------------------------------------------------------- */

  _fire() {
    if (this.cooldown > 0) return;
    this.cooldown = 0.16;
    const tips = [0.32, -0.32]; // sai dos dois canhões (escala da nave aplicada)
    for (const z of tips) {
      const laser = this.lasers.find((l) => !l.mesh.visible);
      if (!laser) return;
      laser.mesh.visible = true;
      laser.mesh.position.set(this.ship.position.x + this.facing * 0.5, this.ship.position.y + z * 0.4, this.ship.position.z);
      laser.vx = this.facing * 24 + this.vel.x;
      laser.life = 1.1;
    }
    document.dispatchEvent(new CustomEvent('pilot:fire'));
  }

  _blast(position, scale = 2.2) {
    const b = this.blasts.find((x) => x.life <= 0) ?? this.blasts[0];
    b.sprite.position.copy(position);
    b.sprite.visible = true;
    b.life = 0.6;
    b.scale = scale;
  }

  /** Distância em tela (NDC, com proporção corrigida) entre dois pontos 3D. */
  _screenDist(a, b) {
    const pa = a.clone().project(this.world.camera);
    const pb = b.clone().project(this.world.camera);
    return Math.hypot((pa.x - pb.x) * this.world.camera.aspect, pa.y - pb.y);
  }

  update(dt) {
    if (!this.active) return;
    const { world, keys } = this;
    const k = (name, alt) => keys.has(name) || keys.has(alt);
    const turbo = keys.has(' ');
    const accel = turbo ? 38 : 22;

    const ax = (k('d', 'arrowright') ? 1 : 0) - (k('a', 'arrowleft') ? 1 : 0);
    const ay = (k('w', 'arrowup') ? 1 : 0) - (k('s', 'arrowdown') ? 1 : 0);
    this.vel.x += ax * accel * dt;
    this.vel.y += ay * accel * dt;
    this.vel.multiplyScalar(Math.exp(-dt * 2.6)); // amortecimento
    if (ax !== 0) this.facing = ax;

    // Limites da tela na profundidade da nave
    const depth = (9 - this.ship.position.z) / 9;
    const hw = world.halfW * depth * 0.95;
    const hh = world.halfH * depth * 0.9;
    this.ship.position.x = MathUtils.clamp(this.ship.position.x + this.vel.x * dt, -hw, hw);
    this.ship.position.y = MathUtils.clamp(this.ship.position.y + this.vel.y * dt, -hh, hh);

    // Vira para o lado em que está indo e inclina nas curvas
    const yaw = this.facing === 1 ? 0 : Math.PI;
    this.ship.rotation.y = MathUtils.damp(this.ship.rotation.y, yaw, 8, dt);
    this.ship.rotation.z = MathUtils.damp(this.ship.rotation.z, MathUtils.clamp(this.vel.y * 0.06, -0.6, 0.6) * this.facing, 6, dt);
    this.model.rotation.x = MathUtils.damp(this.model.rotation.x, 0.5 - this.vel.y * 0.05, 6, dt);

    // Motor e rastro
    const thrust = Math.min(1, this.vel.length() / 10) + (turbo ? 0.6 : 0);
    const len = 0.8 + thrust * 3.2;
    this.trails.forEach((t) => {
      t.scale.set(len, 0.14, 1);
      t.position.x = this.model.userData.engines[0].x - len / 2;
    });
    this.flames.forEach((f) => (f.material.opacity = 0.6 + Math.random() * 0.4));
    if (turbo) world.setVelocity(4200);

    // Tiros
    this.cooldown -= dt;
    if (k('f', 'f') || keys.has('enter')) this._fire();

    const planetCenter = world.anchor.getWorldPosition(new Vector3());
    const planetRadius = world.anchor.scale.x;

    for (const laser of this.lasers) {
      if (!laser.mesh.visible) continue;
      laser.mesh.position.x += laser.vx * dt;
      laser.life -= dt;
      laser.mesh.material.opacity = Math.min(1, laser.life * 3);
      if (laser.life <= 0) {
        laser.mesh.visible = false;
        continue;
      }
      // Acertou uma nave da frota?
      for (const enemy of world.fleet.ships) {
        if (!enemy.active) continue;
        const hitRadius = enemy.kind === 'cruiser' ? 0.16 : 0.07;
        if (this._screenDist(laser.mesh.position, enemy.root.position) < hitRadius) {
          this._blast(enemy.root.position, enemy.kind === 'cruiser' ? 6 : 3);
          world.fleet.destroy(enemy);
          laser.mesh.visible = false;
          this.score += enemy.kind === 'cruiser' ? 5 : 1;
          this._renderHud();
          document.dispatchEvent(new CustomEvent('pilot:hit'));
          break;
        }
      }
      if (!laser.mesh.visible) continue;
      // Acertou o planeta? (laser passa na frente: compara em tela)
      const ndcDist = this._screenDist(laser.mesh.position, planetCenter);
      const screenRadius = planetRadius / ((9 - planetCenter.z) * Math.tan(MathUtils.degToRad(world.camera.fov / 2)));
      if (ndcDist < screenRadius * 0.95 && world.shockT < 0) {
        laser.mesh.visible = false;
        this._blast(laser.mesh.position, 2.5);
        world.shockwave();
        this.score += 3;
        this._renderHud();
      }
    }

    for (const b of this.blasts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const t = 1 - b.life / 0.6;
      b.sprite.scale.setScalar(b.scale * (0.4 + t * 1.6));
      b.sprite.material.opacity = Math.max(0, 1 - t);
      if (b.life <= 0) b.sprite.visible = false;
    }
  }
}
