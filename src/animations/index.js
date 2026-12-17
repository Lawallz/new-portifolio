import { gsap, ScrollTrigger } from './gsap.js';
import { initRotator } from './hero.js';
import {
  revealHeadings,
  animateProjectCards,
  revealFeatured,
  revealFadeUps,
  scrubStatement,
  countUpStats,
  drawSkillLines,
  scrubMarquee,
  parallaxHero,
  initNavBehaviour,
  initSectionDots,
  horizontalProjects,
} from './sections.js';
import { heroWeightField, wordmarkChars } from './extras.js';

/** Camadas de cor que acompanham o scroll — ver .scroll-tint no CSS.
 * Cada uma tem um "centro" (0–1, posição na página) e um "raio" de
 * influência; a opacidade cai suavemente à medida que o scroll se afasta
 * do centro, criando uma transição de cor entre as seções. */
const TINT_ZONES = [
  { selector: '.scroll-tint--indigo', center: 0.04, spread: 0.16 },
  { selector: '.scroll-tint--violet', center: 0.45, spread: 0.32 },
  { selector: '.scroll-tint--emerald', center: 0.92, spread: 0.28 },
];

function setupTintLayers() {
  return TINT_ZONES.map(({ selector, center, spread }) => {
    const el = document.querySelector(selector);
    return el ? { center, spread, set: gsap.quickSetter(el, 'opacity') } : null;
  }).filter(Boolean);
}

/**
 * Orquestra todas as animações de scroll.
 *
 * - O que depende de movimento roda dentro de gsap.matchMedia():
 *   com "reduzir movimento" ativo, o conteúdo simplesmente aparece estático.
 * - O elo cena 3D ↔ scroll, a barra de progresso, o tingimento de fundo e os
 *   pontos de navegação funcionam em qualquer caso (não são decoração pura).
 *
 * @param {{ scene: object|null, cards: Element[], featuredVisual: Element|null }} deps
 * @returns {() => void} função de limpeza
 */
export function initAnimations({ scene, cards, featuredVisual }) {
  const progressBar = document.getElementById('progress');
  const setProgress = gsap.quickSetter(progressBar, 'scaleX');
  const tintLayers = setupTintLayers();

  const link = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      scene?.setScroll(self.progress);
      scene?.setVelocity(self.getVelocity());
      setProgress(self.progress);
      tintLayers.forEach(({ center, spread, set }) => {
        const falloff = Math.max(0, 1 - Math.abs(self.progress - center) / spread);
        set(falloff * 0.16);
      });
    },
  });

  initSectionDots();

  const mm = gsap.matchMedia();
  mm.add(
    { motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 1024px)' },
    ({ conditions }) => {
      if (!conditions.motion) return undefined;
      initRotator(document.querySelector('[data-rotator]'));
      parallaxHero();
      revealHeadings();
      revealFeatured(featuredVisual);
      // PC: pista horizontal. Celular: cards surgem um a um, em lista.
      const undoHorizontal = conditions.desktop ? horizontalProjects() : null;
      if (!conditions.desktop) animateProjectCards(cards);
      revealFadeUps();
      scrubStatement();
      countUpStats();
      drawSkillLines();
      scrubMarquee();
      wordmarkChars();
      initNavBehaviour();
      const undoWeight = heroWeightField();
      return () => {
        undoHorizontal?.();
        undoWeight();
      };
    },
  );

  // Onde cada seção começa, em progresso 0–1: cada uma é um enquadramento do planeta.
  const updateStops = () => {
    const max = ScrollTrigger.maxScroll(window) || 1;
    const top = (id) => {
      const el = document.getElementById(id);
      return el ? (el.getBoundingClientRect().top + window.scrollY) / max : 1;
    };
    scene?.setStops([0, Math.min(top('work'), 0.98), Math.min(top('about'), 0.99), 1]);
  };
  ScrollTrigger.addEventListener('refresh', updateStops);
  updateStops();

  // Alturas mudam quando fontes/SVG terminam de carregar
  const refresh = () => ScrollTrigger.refresh();
  window.addEventListener('load', refresh);

  return () => {
    window.removeEventListener('load', refresh);
    ScrollTrigger.removeEventListener('refresh', updateStops);
    link.kill();
    mm.revert();
  };
}
