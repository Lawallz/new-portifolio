import { gsap } from './gsap.js';
import { prefersReducedMotion } from '../utils/env.js';

const LINES = '[data-hero-line] > span';
const FADES = '[data-hero-fade]';
const NAV = '.site-nav';

/** Esconde os elementos do hero antes do preloader terminar (evita "flash"). */
export function prepareHero() {
  if (prefersReducedMotion()) return;
  gsap.set(LINES, { yPercent: 115 });
  gsap.set(FADES, { opacity: 0, y: 24 });
  gsap.set(NAV, { opacity: 0, y: -16 });
}

/** A única sequência de entrada "orquestrada" da página. */
export function playHeroIntro() {
  if (prefersReducedMotion()) return null;
  return gsap
    .timeline()
    .to(LINES, { yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: 0.12 })
    .to(FADES, { opacity: 1, y: 0, duration: 1.1, stagger: 0.1 }, '-=1.05')
    .to(NAV, { opacity: 1, y: 0, duration: 1 }, '<');
}

/**
 * Palavras que alternam no subtítulo ("Sou …").
 * As palavras ficam empilhadas na mesma célula do grid (a largura é a da maior).
 */
export function initRotator(container) {
  if (!container) return;
  const words = gsap.utils.toArray(container.children);
  if (words.length < 2) return;

  // O CSS deixa só a 1ª palavra visível (fallback p/ "reduzir movimento").
  // y: 0 zera o translateY(110%) do CSS; sem isso o GSAP soma os dois e a palavra some.
  gsap.set(words, { y: 0, yPercent: 110, opacity: 1 });
  gsap.set(words[0], { yPercent: 0 });

  const tl = gsap.timeline({ repeat: -1, delay: 3 });
  words.forEach((word, i) => {
    const next = words[(i + 1) % words.length];
    tl.to(word, { yPercent: -110, duration: 0.8, ease: 'expo.inOut' }, '+=1.9').fromTo(
      next,
      { yPercent: 110 },
      { yPercent: 0, duration: 0.8, ease: 'expo.inOut', immediateRender: false }, // senão o último passo esconde a 1ª palavra já na criação
      '<',
    );
  });
}
