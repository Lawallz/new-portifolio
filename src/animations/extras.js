import { gsap } from './gsap.js';
import { hasFinePointer } from '../utils/env.js';

/** Quebra o texto de um elemento em <span class="char">, um por letra. */
export function splitChars(el) {
  if (!el || el.dataset.split) return [];
  const text = el.textContent;
  el.textContent = '';
  const chars = [...text].map((ch) => {
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = ch === ' ' ? '\u00a0' : ch;
    el.appendChild(span);
    return span;
  });
  el.dataset.split = 'true';
  return chars;
}

/**
 * Nome do hero: cada letra muda de peso (eixo wght da fonte variável)
 * conforme a distância até o cursor. Só com mouse.
 */
export function heroWeightField() {
  if (!hasFinePointer()) return () => {};
  const hero = document.getElementById('hero');
  const chars = gsap.utils.toArray('.hero-title .char');
  if (!hero || !chars.length) return () => {};

  const setters = chars.map((ch) => gsap.quickTo(ch, '--wght', { duration: 0.6, ease: 'power3.out' }));
  const RADIUS = 420;

  const onMove = (event) => {
    chars.forEach((ch, i) => {
      const r = ch.getBoundingClientRect();
      const dist = Math.hypot(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2));
      const near = 1 - Math.min(dist / RADIUS, 1);
      setters[i](420 + near * near * 280); // longe: fino; perto do cursor: bem grosso
    });
  };
  const onLeave = () => setters.forEach((set) => set(600));

  hero.addEventListener('pointermove', onMove);
  hero.addEventListener('pointerleave', onLeave);
  return () => {
    hero.removeEventListener('pointermove', onMove);
    hero.removeEventListener('pointerleave', onLeave);
    gsap.set(chars, { '--wght': 600 });
  };
}

/** "Vamos criar" sobe letra por letra quando o rodapé entra na tela. */
export function wordmarkChars() {
  const chars = splitChars(document.getElementById('footer-wordmark'));
  if (!chars.length) return;
  gsap.fromTo(
    chars,
    { yPercent: 105, rotate: 6 },
    {
      yPercent: 0,
      rotate: 0,
      ease: 'none',
      stagger: 0.06,
      scrollTrigger: { trigger: '#contact', start: 'top 70%', end: 'bottom bottom', scrub: 0.8 },
    },
  );
}

/**
 * Cards que entortam com a velocidade do scroll e voltam ao lugar com mola.
 * @returns {(velocity: number) => void}
 */
export function velocitySkew(targets) {
  const els = gsap.utils.toArray(targets);
  if (!els.length) return () => {};
  const proxy = { skew: 0 };
  const setSkew = gsap.quickSetter(els, 'skewX', 'deg');
  const clamp = gsap.utils.clamp(-9, 9);
  return (velocity) => {
    const skew = clamp(velocity / -320);
    if (Math.abs(skew) > Math.abs(proxy.skew)) {
      proxy.skew = skew;
      gsap.to(proxy, {
        skew: 0,
        duration: 0.9,
        ease: 'power3',
        overwrite: true,
        onUpdate: () => setSkew(proxy.skew),
      });
    }
  };
}

