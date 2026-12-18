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
 * Campo de peso: cada letra muda de peso (eixo wght da fonte variável) e,
 * opcionalmente, de brilho (--near, 0–1) conforme a distância até o cursor.
 */
function weightField({ area, chars, min, max, rest, radius }) {
  if (!hasFinePointer() || !area || !chars.length) return () => {};
  const weight = chars.map((ch) => gsap.quickTo(ch, '--wght', { duration: 0.6, ease: 'power3.out' }));
  const glow = chars.map((ch) => gsap.quickTo(ch, '--near', { duration: 0.6, ease: 'power3.out' }));
  gsap.set(chars, { '--wght': rest, '--near': 0 });

  const onMove = (event) => {
    chars.forEach((ch, i) => {
      const r = ch.getBoundingClientRect();
      const dist = Math.hypot(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2));
      const near = 1 - Math.min(dist / radius, 1);
      weight[i](min + near * near * (max - min));
      glow[i](near * near);
    });
  };
  const onLeave = () => chars.forEach((_, i) => { weight[i](rest); glow[i](0); });

  area.addEventListener('pointermove', onMove);
  area.addEventListener('pointerleave', onLeave);
  return () => {
    area.removeEventListener('pointermove', onMove);
    area.removeEventListener('pointerleave', onLeave);
    gsap.set(chars, { '--wght': rest, '--near': 0 });
  };
}

/** Nome do hero: longe do cursor fino, perto bem grosso. */
export function heroWeightField() {
  return weightField({
    area: document.getElementById('hero'),
    chars: gsap.utils.toArray('.hero-title .char'),
    min: 420,
    max: 700,
    rest: 600,
    radius: 420,
  });
}

/** "Vamos criar": as letras engrossam e acendem perto do cursor. */
export function wordmarkWeightField() {
  return weightField({
    area: document.getElementById('contact'),
    chars: gsap.utils.toArray('#footer-wordmark .char'),
    min: 300,
    max: 700,
    rest: 500,
    radius: 380,
  });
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

