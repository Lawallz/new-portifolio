import { gsap } from '../animations/gsap.js';
import { hasFinePointer, prefersReducedMotion } from '../utils/env.js';

/**
 * Distorção líquida nas prévias dos projetos (filtro SVG: turbulência +
 * deslocamento + separação do canal vermelho). A arte dos cards é vetorial,
 * então o filtro deforma o próprio desenho, sem precisar de textura.
 * Um filtro só, aplicado apenas no card sob o mouse (o resto fica sem custo).
 *
 * @returns {() => void} limpeza
 */
export function initLiquidPreviews() {
  if (!hasFinePointer() || prefersReducedMotion()) return () => {};

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `
    <filter id="liquid" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.008 0.018" numOctaves="2" seed="7" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" result="disp"/>
      <feColorMatrix in="disp" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
      <feOffset in="red" dx="0" dy="0" result="redShift"/>
      <feColorMatrix in="disp" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cyan"/>
      <feBlend in="redShift" in2="cyan" mode="screen"/>
    </filter>`;
  document.body.appendChild(svg);

  const turbulence = svg.querySelector('feTurbulence');
  const displace = svg.querySelector('feDisplacementMap');
  const offset = svg.querySelector('feOffset');
  const state = { scale: 0, freq: 0 };
  const render = () => {
    displace.setAttribute('scale', state.scale.toFixed(2));
    offset.setAttribute('dx', (state.scale * 0.18).toFixed(2));
    turbulence.setAttribute('baseFrequency', `${(0.008 + state.freq * 0.004).toFixed(4)} ${(0.018 + state.freq * 0.01).toFixed(4)}`);
  };

  let active = null;
  let lastX = 0;
  let lastY = 0;
  let drift = null;

  const enter = (event) => {
    const media = event.currentTarget.querySelector('.preview-media');
    if (!media) return;
    active?.classList.remove('is-liquid');
    active = media;
    media.classList.add('is-liquid');
    lastX = event.clientX;
    lastY = event.clientY;
    // "Splash" de entrada e depois uma ondulação contínua bem leve
    gsap.timeline({ onUpdate: render, overwrite: true })
      .to(state, { scale: 70, freq: 1, duration: 0.35, ease: 'power2.out' })
      .to(state, { scale: 14, freq: 0.2, duration: 1.1, ease: 'elastic.out(1, 0.45)' });
    drift?.kill();
    drift = gsap.to(state, { freq: '+=0.6', duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: render });
  };

  const move = (event) => {
    // Mexer o mouse rápido sobre o card agita o "líquido"
    const speed = Math.hypot(event.clientX - lastX, event.clientY - lastY);
    lastX = event.clientX;
    lastY = event.clientY;
    if (speed > 4) {
      gsap.to(state, { scale: Math.min(14 + speed * 1.6, 90), duration: 0.2, ease: 'power2.out', onUpdate: render, overwrite: 'auto' });
      gsap.to(state, { scale: 14, duration: 0.9, delay: 0.2, ease: 'power3.out', onUpdate: render, overwrite: false });
    }
  };

  const leave = (event) => {
    const media = event.currentTarget.querySelector('.preview-media');
    drift?.kill();
    gsap.to(state, {
      scale: 0,
      freq: 0,
      duration: 0.6,
      ease: 'power3.out',
      overwrite: true,
      onUpdate: render,
      onComplete: () => media?.classList.remove('is-liquid'),
    });
  };

  const previews = document.querySelectorAll('.project-preview');
  previews.forEach((el) => {
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
  });

  return () => {
    previews.forEach((el) => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    });
    drift?.kill();
    svg.remove();
  };
}
