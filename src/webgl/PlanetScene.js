import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  AdditiveBlending,
  NormalBlending,
  Color,
  Vector2,
  Vector3,
  Group,
  Mesh,
  SphereGeometry,
  RingGeometry,
  BackSide,
  DoubleSide,
  MathUtils,
  LinearSRGBColorSpace,
  WebGLRenderTarget,
  HalfFloatType,
  PlaneGeometry,
  Raycaster,
  Sphere,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  planetVertex,
  planetFragment,
  atmosphereVertex,
  atmosphereFragment,
  ringVertex,
  ringFragment,
  moonFragment,
  starVertex,
  starFragment,
  finalPass,
  shockVertex,
  shockFragment,
  nebulaVertex,
  nebulaFragment,
} from './planetShaders.js';
import { Fleet } from './Fleet.js';
import { Pilot } from './Pilot.js';
import { DirectionalLight, AmbientLight, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const COLORS = {
  deep: '#120f3a',
  indigo: '#6366f1',
  violet: '#a855f7',
  emerald: '#34d399',
};

/** Cor "crua" para uniforms de ShaderMaterial (sem conversão sRGB → linear). */
const rawColor = (hex) => new Color().setHex(parseInt(hex.slice(1), 16), LinearSRGBColorSpace);

const RING = { inner: 1.42, outer: 2.45 };
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Cena de fundo: um planeta gasoso estilizado (faixas + tempestade esmeralda),
 * com atmosfera, anel, lua e campo de estrelas. Cada seção da página é um
 * "enquadramento" do planeta, e o scroll interpola entre eles.
 *
 * Mesma API da cena anterior:
 *   const scene = new PlanetScene(canvas, { lowPower, reducedMotion });
 *   scene.reveal();             // entrada
 *   scene.setScroll(0..1);      // progresso de scroll da página
 *   scene.setStops([0, a, b, 1]) // onde cada seção começa (0–1)
 *   scene.destroy();
 */
export class PlanetScene {
  constructor(canvas, { lowPower = false, reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.lowPower = lowPower;
    this.reducedMotion = reducedMotion;

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: !lowPower,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor('#050505', 1);
    this.dprCap = lowPower ? 1.5 : 2;
    this.pixelRatio = Math.min(window.devicePixelRatio, this.dprCap);

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(40, 1, 0.1, 200);
    this.camera.position.set(0, 0, 9);

    this.width = 1;
    this.height = 1;
    this.halfW = 1;
    this.halfH = 1;
    this.wide = true;
    this.time = 0;
    this.spin = 0;
    this.intro = 0;
    this.introTarget = 0;
    this.scroll = 0;
    this.scrollTarget = 0;
    this.stops = [0, 0.12, 0.2, 0.62, 1];
    this.velocity = 0; // px/s do scroll, vindo do ScrollTrigger
    this.warp = 0; //     0–1: "velocidade de dobra" suavizada
    this.shockT = -1; //  segundos desde o último clique no planeta
    this.hovering = false;
    this.raycaster = new Raycaster();
    this.hitSphere = new Sphere();
    this.pointerNdc = new Vector2(9, 9);
    this.pointer = new Vector2();
    this.pointerSmooth = new Vector2();
    this.pointerActive = false;
    this.frames = [];

    this.running = false;
    this.raf = 0;
    this.last = 0;
    this.warmup = 180;
    this.perfFrames = 0;
    this.perfAccum = 0;
    this._resizeTimer = 0;

    this.light = new Vector3(-1.0, 0.45, 0.75).normalize();
    this.shared = {
      uTime: { value: 0 },
      uLight: { value: this.light },
      uColorA: { value: rawColor(COLORS.indigo) },
      uColorB: { value: rawColor(COLORS.violet) },
      uColorC: { value: rawColor(COLORS.emerald) },
    };

    this._buildStars();
    this._buildPlanet();
    this._buildSatellites();
    this._buildNebula();
    this._buildLighting();
    this.fleet = new Fleet(this.scene, { lowPower, reducedMotion, light: this.light, encode: !lowPower });
    this.pilot = new Pilot(this);
    this.piloting = false;
    this._buildComposer();

    this._bindEvents();
    this._applySize();
  }

  /* ------------------------------------------------------------------ */
  /* Construção                                                          */
  /* ------------------------------------------------------------------ */

  _buildStars() {
    const count = this.lowPower ? 1400 : 3200;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Casca esférica ao redor da cena
      const r = MathUtils.randFloat(30, 80);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(MathUtils.randFloatSpread(2));
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi) - 20;
      sizes[i] = Math.random() < 0.06 ? MathUtils.randFloat(5, 8) : MathUtils.randFloat(1.5, 3.6);
      seeds[i] = Math.random();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
    geometry.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));

    this.starUniforms = {
      uTime: this.shared.uTime,
      uPixelRatio: { value: this.pixelRatio },
      uFade: { value: 0 },
      uWarp: { value: 0 },
      uShockCenter: { value: new Vector2() },
      uShockT: { value: -1 },
      uAspect: { value: 1 },
    };
    this.stars = new Points(
      geometry,
      new ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: this.starUniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.scene.add(this.stars);
  }

  _buildPlanet() {
    const segments = this.lowPower ? 64 : 128;

    // anchor: posição/escala na tela. tilt: inclinação do eixo. spinner: rotação.
    this.anchor = new Group();
    this.tilt = new Group();
    this.tilt.rotation.set(0.32, 0, 0.42);
    this.anchor.add(this.tilt);
    this.scene.add(this.anchor);

    this.planetUniforms = {
      ...this.shared,
      uDeep: { value: rawColor(COLORS.deep) },
      uOctaves: { value: this.lowPower ? 3 : 5 },
      uDim: { value: 1 },
      uSeed: { value: 0 },
      uStorm: { value: 1 },
      uBands: { value: 1 },
    };
    this.planet = new Mesh(
      new SphereGeometry(1, segments, segments),
      new ShaderMaterial({
        vertexShader: planetVertex,
        fragmentShader: planetFragment,
        uniforms: this.planetUniforms,
      }),
    );
    this.tilt.add(this.planet);

    this.atmoUniforms = {
      uLight: this.shared.uLight,
      uColorA: this.shared.uColorA,
      uColorB: this.shared.uColorB,
      uIntensity: { value: 0 },
    };
    this.atmosphere = new Mesh(
      new SphereGeometry(1.22, segments, segments),
      new ShaderMaterial({
        vertexShader: atmosphereVertex,
        fragmentShader: atmosphereFragment,
        uniforms: this.atmoUniforms,
        side: BackSide,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.anchor.add(this.atmosphere); // fora do tilt: é uma esfera, não precisa girar

    this.ringUniforms = {
      uLight: this.shared.uLight,
      uColorA: this.shared.uColorA,
      uColorC: this.shared.uColorC,
      uInner: { value: RING.inner },
      uOuter: { value: RING.outer },
      uOpacity: { value: 0 },
      uCenter: { value: new Vector3() },
      uRadius: { value: 1 },
    };
    this.ring = new Mesh(
      new RingGeometry(RING.inner, RING.outer, 160, 1),
      new ShaderMaterial({
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: this.ringUniforms,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
      }),
    );
    this.ring.rotation.x = Math.PI / 2;
    this.tilt.add(this.ring);

    this.moonUniforms = { uLight: this.shared.uLight, uDim: { value: 1 } };
    this.moon = new Mesh(
      new SphereGeometry(0.11, 32, 32),
      new ShaderMaterial({
        vertexShader: planetVertex,
        fragmentShader: moonFragment,
        uniforms: this.moonUniforms,
      }),
    );
    this.anchor.add(this.moon);

    // Anel da onda de choque (fica invisível até um clique)
    this.shockUniforms = { uLife: { value: 1 }, uColorA: this.shared.uColorB, uColorC: this.shared.uColorC };
    this.shockRing = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: shockVertex,
        fragmentShader: shockFragment,
        uniforms: this.shockUniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.shockRing.visible = false;
    this.anchor.add(this.shockRing);
  }

  /**
   * Planetas menores que cruzam a tela em seções diferentes do scroll.
   * at: progresso (0–1) em que o planeta passa pelo centro vertical da tela.
   * fx: posição horizontal (fração da meia-largura). speed: quanto ele "sobe"
   * por unidade de scroll (maior = parece mais perto).
   */
  _buildSatellites() {
    const segments = this.lowPower ? 32 : 64;
    const configs = [
      { // ciano gelado bem ao fundo, acima do nome, na abertura
        at: 0, fy: 0.62, fx: -0.12, z: -22, size: 0.75, speed: 9, seed: 21.3, bands: 1.3,
        deep: '#062a33', a: '#22d3ee', b: '#e0f2fe', c: '#818cf8', ring: false,
      },
      { // esmeralda pequenino no canto de baixo da abertura
        at: 0, fy: -0.72, fx: 0.18, z: -12, size: 0.3, speed: 14, seed: 5.9, bands: 2.4,
        deep: '#052e16', a: '#10b981', b: '#bbf7d0', c: '#22d3ee', ring: false,
      },
      { // gelado esmeralda, cruza a entrada dos projetos pela esquerda
        at: 0.3, fx: -0.68, z: -5, size: 0.55, speed: 30, seed: 3.1, bands: 1.6,
        deep: '#03211c', a: '#34d399', b: '#a5f3fc', c: '#6366f1', ring: false,
      },
      { // magenta com anel fino, passa pela direita no meio da pista
        at: 0.72, fx: 0.7, z: -8, size: 0.75, speed: 24, seed: 7.4, bands: 0.7,
        deep: '#2a0a3a', a: '#c026d3', b: '#f0abfc', c: '#34d399', ring: true,
      },
      { // pequeno e distante, índigo pálido, no "Sobre"
        at: 0.88, fx: -0.85, z: -16, size: 0.5, speed: 16, seed: 12.7, bands: 2.2,
        deep: '#0b1033', a: '#818cf8', b: '#e0e7ff', c: '#a855f7', ring: false,
      },
    ];

    this.satellites = configs.map((cfg) => {
      const group = new Group();
      const uniforms = {
        uTime: this.shared.uTime,
        uLight: this.shared.uLight,
        uDeep: { value: rawColor(cfg.deep) },
        uColorA: { value: rawColor(cfg.a) },
        uColorB: { value: rawColor(cfg.b) },
        uColorC: { value: rawColor(cfg.c) },
        uOctaves: { value: this.lowPower ? 2 : 4 },
        uDim: { value: 0 },
        uSeed: { value: cfg.seed },
        uStorm: { value: 0 },
        uBands: { value: cfg.bands },
      };
      const body = new Mesh(
        new SphereGeometry(1, segments, segments),
        new ShaderMaterial({ vertexShader: planetVertex, fragmentShader: planetFragment, uniforms }),
      );
      body.rotation.z = MathUtils.randFloatSpread(0.8);
      group.add(body);

      const atmoUniforms = {
        uLight: this.shared.uLight,
        uColorA: uniforms.uColorA,
        uColorB: uniforms.uColorB,
        uIntensity: { value: 0 },
      };
      group.add(
        new Mesh(
          new SphereGeometry(1.2, segments, segments),
          new ShaderMaterial({
            vertexShader: atmosphereVertex,
            fragmentShader: atmosphereFragment,
            uniforms: atmoUniforms,
            side: BackSide,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
          }),
        ),
      );

      let ringUniforms = null;
      if (cfg.ring) {
        ringUniforms = {
          uLight: this.shared.uLight,
          uColorA: uniforms.uColorB,
          uColorC: uniforms.uColorC,
          uInner: { value: 1.5 },
          uOuter: { value: 2.1 },
          uOpacity: { value: 0 },
          uCenter: { value: new Vector3() },
          uRadius: { value: cfg.size },
        };
        const ring = new Mesh(
          new RingGeometry(1.5, 2.1, 128, 1),
          new ShaderMaterial({
            vertexShader: ringVertex,
            fragmentShader: ringFragment,
            uniforms: ringUniforms,
            side: DoubleSide,
            transparent: true,
            depthWrite: false,
          }),
        );
        ring.rotation.set(Math.PI / 2 - 0.35, 0.2, 0);
        group.add(ring);
      }

      group.scale.setScalar(cfg.size);
      this.scene.add(group);
      return { cfg, group, body, uniforms, atmoUniforms, ringUniforms };
    });
  }

  /**
   * Luz e reflexo de ambiente para os materiais PBR (só as naves usam).
   * Os shaders do planeta calculam a própria luz e ignoram tudo isso.
   */
  _buildLighting() {
    const sun = new DirectionalLight('#ffffff', 3.2);
    sun.position.copy(this.light).multiplyScalar(30);
    const rim = new DirectionalLight('#a855f7', 1.6);
    rim.position.set(20, -6, -25);
    this.scene.add(sun, rim, new AmbientLight('#4c3d99', 0.5));
    const pmrem = new PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.85;
  }

  /** Nuvem de gás colorida bem ao fundo, atrás das estrelas (só desktop). */
  _buildNebula() {
    this.nebula = null;
    if (this.lowPower) return;
    this.nebulaUniforms = {
      uTime: this.shared.uTime,
      uScroll: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: rawColor('#1e1b4b') },
      uColorB: { value: rawColor('#4c1d95') },
      uColorC: { value: rawColor('#064e3b') },
    };
    this.nebula = new Mesh(
      new PlaneGeometry(260, 150),
      new ShaderMaterial({
        vertexShader: nebulaVertex,
        fragmentShader: nebulaFragment,
        uniforms: this.nebulaUniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.nebula.position.z = -70;
    this.nebula.renderOrder = -1;
    this.scene.add(this.nebula);
  }

  /**
   * Pós-processamento: bloom (brilho cinematográfico) + aberração cromática
   * que cresce com a velocidade do scroll. Em aparelho fraco, desligado.
   */
  _buildComposer() {
    this.composer = null;
    if (this.lowPower) return;
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.55, 0.65, 0.42);
    this.composer.addPass(this.bloom);
    this.finalPass = new ShaderPass(finalPass);
    this.composer.addPass(this.finalPass);
  }

  /* ------------------------------------------------------------------ */
  /* API pública                                                         */
  /* ------------------------------------------------------------------ */

  reveal() {
    this.introTarget = 1;
  }

  setScroll(progress) {
    if (this.piloting) return; // no modo piloto o planeta fica no enquadramento do hero
    this.scrollTarget = MathUtils.clamp(progress, 0, 1);
  }

  /** Easter egg: assume o controle de um caça. */
  startPilot(hud) {
    this._savedScroll = this.scrollTarget;
    this.scrollTarget = 0;
    this.piloting = true;
    this.pilot.start(hud);
  }

  stopPilot() {
    this.pilot.stop();
    this.piloting = false;
    this.scrollTarget = this._savedScroll ?? this.scrollTarget;
  }

  /** Velocidade do scroll em px/s (positivo = descendo). */
  setVelocity(pxPerSecond) {
    this.velocity = this.reducedMotion ? 0 : pxPerSecond;
  }

  /** Onde cada enquadramento acontece (hero, mergulho, projetos, sobre, contato), em progresso 0–1. */
  setStops(stops) {
    if (Array.isArray(stops) && stops.length === 5) this.stops = stops;
  }

  /** 0–1: quão perto o scroll está do ponto de mergulho. */
  _diveAmount(p) {
    const [a, d, b] = this.stops;
    const w = Math.max((b - a) * 0.3, 0.0001);
    return this.reducedMotion ? 0 : Math.exp(-(((p - d) / w) ** 2));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this._unbindEvents();
    clearTimeout(this._resizeTimer);
    this.scene.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    this.composer?.dispose();
    this.fleet?.glow.dispose();
    this.envMap?.dispose();
    this.fleet?.trail.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /* ------------------------------------------------------------------ */
  /* Eventos                                                             */
  /* ------------------------------------------------------------------ */

  _bindEvents() {
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('click', this._onClick);
    document.documentElement.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored);
  }

  _unbindEvents() {
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('click', this._onClick);
    document.documentElement.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
  }

  _onPointerMove = (event) => {
    if (event.pointerType !== 'mouse') return; // no toque, o planeta não "segue o dedo"
    this.pointer.set((event.clientX / this.width) * 2 - 1, -((event.clientY / this.height) * 2 - 1));
    this.pointerNdc.copy(this.pointer);
    this.pointerActive = true;
    this._updateHover(event.target);
  };

  /** O cursor está sobre o planeta (e não sobre um link/botão/card)? */
  _isOverPlanet(ndc) {
    this.raycaster.setFromCamera(ndc, this.camera);
    this.anchor.getWorldPosition(this.hitSphere.center);
    this.hitSphere.radius = this.anchor.scale.x * 1.05;
    return this.raycaster.ray.intersectsSphere(this.hitSphere);
  }

  _blocked(target) {
    return Boolean(target?.closest?.('a, button, input, textarea, .project-card, .featured-project, nav'));
  }

  _updateHover(target) {
    const over = this.intro > 0.9 && !this._blocked(target) && this._isOverPlanet(this.pointerNdc);
    if (over === this.hovering) return;
    this.hovering = over;
    document.documentElement.classList.toggle('planet-hover', over);
    document.dispatchEvent(new CustomEvent('planethover', { detail: over }));
  }

  _onClick = (event) => {
    if (this.piloting || this._blocked(event.target)) return;
    const ndc = new Vector2((event.clientX / this.width) * 2 - 1, -((event.clientY / this.height) * 2 - 1));
    if (this._isOverPlanet(ndc)) this.shockwave();
  };

  /** Dispara a onda de choque a partir do centro do planeta. */
  shockwave() {
    const center = this.anchor.getWorldPosition(new Vector3()).project(this.camera);
    this.starUniforms.uShockCenter.value.set(center.x, center.y);
    this.shockT = 0;
    this.shockRing.visible = true;
    document.dispatchEvent(new CustomEvent('planetshock'));
  }

  _onPointerLeave = () => {
    this.pointerActive = false;
  };

  _onResize = () => {
    clearTimeout(this._resizeTimer);
    this._resizeTimer = setTimeout(() => this._applySize(), 100);
  };

  _onVisibility = () => {
    if (document.hidden) this.stop();
    else this.start();
  };

  _onContextLost = (event) => {
    event.preventDefault();
    this.stop();
  };

  _onContextRestored = () => this.start();

  /* ------------------------------------------------------------------ */
  /* Layout: um enquadramento do planeta por seção                       */
  /* ------------------------------------------------------------------ */

  _applySize() {
    this.width = this.canvas.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio, this.dprCap);

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.starUniforms.uPixelRatio.value = this.pixelRatio;
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(this.width, this.height);
    }

    const aspect = this.width / this.height;
    this.starUniforms.uAspect.value = aspect;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Enquadramentos medidos na lente e distância "de repouso" (fov 40, z 9)
    this.halfH = Math.tan(MathUtils.degToRad(20)) * 9;
    this.halfW = this.halfH * aspect;
    this.wide = aspect > 1.05;

    const W = this.halfW;
    const H = this.halfH;
    // x, y, z (profundidade), s (escala), dim (brilho), ring (opacidade do anel)
    if (this.wide) {
      const s = Math.min(1.75, H * 0.62);
      this.frames = [
        { x: W * 0.64, y: -H * 0.08, z: 0, s: s * 1.22, dim: 1, ring: 1 }, // hero: enorme, cortado pela borda direita
        { x: 0, y: -H * 0.1, z: 2.6, s: s * 3.3, dim: 1.15, ring: 0 }, //       mergulho: a superfície ocupa a tela
        { x: W * 0.62, y: H * 0.42, z: -9, s: s * 0.9, dim: 0.5, ring: 0.6 }, // projetos: longe, canto
        { x: -W * 0.05, y: -H * 0.2 - s * 2.1, z: 0, s: s * 2.1, dim: 1, ring: 0.25 }, // sobre: horizonte
        { x: W * 0.28, y: H * 0.7, z: -3, s: s * 0.55, dim: 1, ring: 1 }, //    contato: alto, à direita
      ];
    } else {
      const s = MathUtils.clamp(W * 0.5, 0.55, 1.2);
      this.frames = [
        { x: W * 0.42, y: H * 0.45, z: 0, s: s * 1.15, dim: 1, ring: 1 },
        { x: 0, y: 0, z: 2.6, s: 5.2, dim: 1.15, ring: 0 },
        { x: W * 0.5, y: H * 0.55, z: -8, s: s * 0.8, dim: 0.45, ring: 0.6 },
        { x: 0, y: -H * 0.55 - s * 2, z: 0, s: s * 2, dim: 0.7, ring: 0.25 },
        { x: W * 0.3, y: H * 0.6, z: -2, s: s * 0.8, dim: 1, ring: 1 },
      ];
    }
    this._calmFrames();
  }

  /** Com "reduzir movimento", o mergulho vira uma transição comum (sem zoom brusco). */
  _calmFrames() {
    if (!this.reducedMotion || this.frames.length < 3) return;
    const [a, , c] = this.frames;
    this.frames[1] = Object.fromEntries(Object.keys(a).map((k) => [k, (a[k] + c[k]) / 2]));
  }

  /** Interpola entre os enquadramentos conforme o scroll. */
  _frameAt(p) {
    const st = this.stops;
    const f = this.frames;
    let i = 0;
    while (i < f.length - 2 && p > st[i + 1]) i++;
    // Fração de cada trecho em que o planeta fica parado antes de seguir viagem
    // (hero → mergulho sai andando já; projetos e "sobre" seguram o quadro enquanto você lê).
    const hold = [0, 0.08, 0.75, 0.3][i] ?? 0;
    const span = Math.max(st[i + 1] - st[i], 0.0001);
    const local = MathUtils.clamp((p - st[i]) / span, 0, 1);
    const t = smooth(MathUtils.clamp((local - hold) / (1 - hold), 0, 1));
    const a = f[i];
    const b = f[i + 1];
    return {
      x: MathUtils.lerp(a.x, b.x, t),
      y: MathUtils.lerp(a.y, b.y, t),
      z: MathUtils.lerp(a.z, b.z, t),
      s: MathUtils.lerp(a.s, b.s, t),
      dim: MathUtils.lerp(a.dim, b.dim, t),
      ring: MathUtils.lerp(a.ring, b.ring, t),
    };
  }

  /* ------------------------------------------------------------------ */
  /* Loop                                                                */
  /* ------------------------------------------------------------------ */

  _tick = (now) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._tick);

    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this._monitorPerformance(dt);

    const motion = this.reducedMotion ? 0.2 : 1;
    this.time += dt * motion;
    this.shared.uTime.value = this.time;

    this.intro = MathUtils.damp(this.intro, this.introTarget, 1.6, dt);
    this.scroll = MathUtils.damp(this.scroll, this.scrollTarget, this.reducedMotion ? 20 : 3.5, dt);

    const follow = this.pointerActive && !this.reducedMotion;
    this.pointerSmooth.x = MathUtils.damp(this.pointerSmooth.x, follow ? this.pointer.x : 0, 3, dt);
    this.pointerSmooth.y = MathUtils.damp(this.pointerSmooth.y, follow ? this.pointer.y : 0, 3, dt);

    const fr = this._frameAt(this.scroll);
    const intro = smooth(MathUtils.clamp(this.intro, 0, 1));

    // Velocidade de dobra: sobe rápido quando o scroll acelera, desce devagar.
    const warpTarget = MathUtils.clamp(Math.abs(this.velocity) / 3200, 0, 1);
    this.warp = MathUtils.damp(this.warp, warpTarget, warpTarget > this.warp ? 6 : 2.2, dt);
    this.velocity *= Math.exp(-dt * 4); // sem novos eventos, a velocidade se dissipa
    const arrival = 1 - intro; //            1 no começo da entrada, 0 quando chegou

    // Onda de choque: dura ~1,8 s
    let shock = 0; // envelope 1 → 0
    if (this.shockT >= 0) {
      this.shockT += dt;
      shock = Math.exp(-this.shockT * 3);
      if (this.shockT > 1.8) {
        this.shockT = -1;
        this.shockRing.visible = false;
      }
    }
    this.starUniforms.uShockT.value = this.shockT;
    const dive = this._diveAmount(this.scroll);
    const warp = Math.min(1, this.warp + arrival * 0.9 + dive * 0.45);

    // Entrada: o planeta sobe de baixo e cresce até o tamanho final
    this.anchor.position.set(
      fr.x + this.pointerSmooth.x * 0.18,
      fr.y - (1 - intro) * this.halfH * 0.9 + this.pointerSmooth.y * 0.12,
      fr.z,
    );
    const bounce = this.shockT >= 0 ? 1 + Math.sin(this.shockT * 16) * 0.05 * shock : 1;
    this.anchor.scale.setScalar(fr.s * (0.7 + intro * 0.3) * bounce);
    if (this.shockT >= 0) {
      const life = this.shockT / 1.8;
      this.shockUniforms.uLife.value = life;
      this.shockRing.scale.setScalar(1.15 + Math.pow(life, 0.6) * 7);
      this.shockRing.quaternion.copy(this.camera.quaternion);
    }

    // Rotação própria + o scroll "gira o mundo"
    this.spin += dt * (0.06 * motion + this.warp * Math.sign(this.velocity || 1) * 0.9);
    this.planet.rotation.y = this.spin + this.scroll * Math.PI * 1.6;
    this.tilt.rotation.x = 0.32 - this.pointerSmooth.y * 0.12;
    this.tilt.rotation.y = this.pointerSmooth.x * 0.2;

    // Lua em órbita inclinada
    const orbit = this.time * 0.22 + 1.2;
    this.moon.position.set(Math.cos(orbit) * 2.7, Math.sin(orbit) * 0.45, Math.sin(orbit) * 2.7);

    // Câmera: chega do espaço na entrada, abre a lente com a velocidade
    // e tem leve paralaxe com o mouse.
    this.camera.position.set(this.pointerSmooth.x * 0.25, this.pointerSmooth.y * 0.15, 9 + arrival * 18);
    this.camera.fov = 40 + this.warp * 14;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0, 0);

    // Brilhos
    this.planetUniforms.uDim.value = fr.dim * (0.25 + intro * 0.75);
    this.moonUniforms.uDim.value = fr.dim * intro;
    this.atmoUniforms.uIntensity.value = fr.dim * intro * 1.15 + shock * 2.2;
    this.ringUniforms.uOpacity.value = fr.ring * intro * 0.85;
    this.starUniforms.uFade.value = 0.35 + intro * 0.65;
    this.starUniforms.uWarp.value = warp;
    this.stars.rotation.y = this.scroll * 0.35;
    this.stars.position.y = this.scroll * 6;

    // Planetas menores: atravessam a tela de baixo pra cima com o scroll
    for (const sat of this.satellites) {
      const { cfg, group, body, uniforms, atmoUniforms, ringUniforms } = sat;
      const depth = (9 - cfg.z) / 9;
      const y = (cfg.fy ?? 0) * this.halfH * depth + (this.scroll - cfg.at) * cfg.speed;
      group.position.set(
        // meia-largura visível cresce com a distância até a câmera (z de repouso = 9)
        cfg.fx * this.halfW * depth + this.pointerSmooth.x * 0.3,
        y + this.pointerSmooth.y * 0.2,
        cfg.z,
      );
      body.rotation.y = this.time * 0.08 + cfg.seed + this.scroll * 3;
      const travel = (this.scroll - cfg.at) * cfg.speed; // brilho máximo no momento da passagem
      const near = MathUtils.clamp(1 - Math.abs(travel) / (this.halfH * 2.6), 0, 1);
      uniforms.uDim.value = intro * (0.4 + near * 0.6);
      atmoUniforms.uIntensity.value = intro * (0.4 + near * 0.7);
      if (ringUniforms) {
        ringUniforms.uOpacity.value = intro * 0.7;
        group.updateMatrixWorld();
        group.getWorldPosition(ringUniforms.uCenter.value);
      }
    }
    this.fleet.update(dt, { halfW: this.halfW, halfH: this.halfH, warp, intro });
    this.pilot.update(dt);

    if (this.nebula) {
      this.nebulaUniforms.uScroll.value = this.scroll;
      this.nebulaUniforms.uOpacity.value = 0.55 * intro + warp * 0.35;
    }

    // Sombra do planeta no anel
    this.anchor.updateMatrixWorld();
    this.anchor.getWorldPosition(this.ringUniforms.uCenter.value);
    this.ringUniforms.uRadius.value = this.anchor.scale.x;

    if (this.composer) {
      this.finalPass.uniforms.uAmount.value = warp * 0.06 + shock * 0.08;
      this.bloom.strength = 0.55 + warp * 0.5 + shock * 0.9;
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  /** Se o aparelho não sustenta ~40 fps, reduz o pixel ratio aos poucos. */
  _monitorPerformance(dt) {
    if (this.warmup > 0) {
      this.warmup--;
      return;
    }
    this.perfAccum += dt;
    if (++this.perfFrames < 90) return;
    const average = this.perfAccum / this.perfFrames;
    this.perfFrames = 0;
    this.perfAccum = 0;
    if (average > 0.026 && this.pixelRatio > 1) {
      this.dprCap = Math.max(1, this.pixelRatio - 0.5);
      this._applySize();
    }
  }
}
