import { gsap } from '../animations/gsap.js';
import { projects } from '../data/projects.js';
import { cases } from '../data/cases.js';
import { escapeHTML, prefersReducedMotion } from '../utils/env.js';
import { icons } from '../utils/icons.js';
import { splitChars } from '../animations/extras.js';
import { tr } from '../i18n/index.js';

const ROUTE = '#/projeto/';
const idFromHash = (hash) => (hash.startsWith(ROUTE) ? decodeURIComponent(hash.slice(ROUTE.length)) : null);

/**
 * Página de estudo de caso de cada projeto, aberta por cima do site.
 * - Rota em hash (#/projeto/id): dá pra compartilhar o link e usar o "voltar".
 * - A capa "voa" do card até o topo da página (técnica FLIP).
 * - Diálogo acessível: foco preso dentro, Esc fecha, foco volta pro card.
 *
 * @param {{ smoothScroll: { stop: () => void, start: () => void } }} deps
 * @returns {() => void} limpeza
 */
export function initCaseView({ smoothScroll }) {
  const root = document.getElementById('case');
  const main = document.getElementById('main');
  const header = document.querySelector('.site-nav');
  if (!root || !main) return () => {};

  const order = projects.filter((p) => cases[p.id]).map((p) => p.id);
  let currentId = null;
  let opener = null;
  let pushedState = false;

  /* ------------------------------------------------------------ */

  const cover = (project) => {
    if (project.image) {
      return `<img src="${escapeHTML(project.image)}" alt="${tr('Tela inicial do projeto', 'Home screen of')} ${escapeHTML(project.title)}" decoding="async" />`;
    }
    // Sem print: reaproveita a arte do card
    const art = document.querySelector(`[data-project="${project.id}"] .preview-media`);
    return art ? `<div class="case__art">${art.innerHTML}</div>` : '';
  };

  const render = (id) => {
    const project = projects.find((p) => p.id === id);
    const data = cases[id];
    const index = order.indexOf(id);
    const next = projects.find((p) => p.id === order[(index + 1) % order.length]);

    const live = project.live
      ? `<a class="case__link case__link--primary" href="${escapeHTML(project.live)}" target="_blank" rel="noopener noreferrer">${tr('Ver online', 'Visit live site')} ${icons.arrowUpRight(16)}</a>`
      : '';
    const repo = project.repo
      ? `<a class="case__link" href="${escapeHTML(project.repo)}" target="_blank" rel="noopener noreferrer">${icons.github(16)} ${tr('Ver código no GitHub', 'View code on GitHub')}</a>`
      : '';

    root.innerHTML = `
      <div class="case__bar section">
        <button type="button" class="case__close" data-case-close>${tr('Fechar', 'Close')} <kbd>Esc</kbd></button>
        <span class="case__count">${tr('Projeto', 'Project')} ${index + 1} ${tr('de', 'of')} ${order.length}</span>
      </div>

      <article class="case__body section">
        <p class="case__meta" data-case-fade>${escapeHTML(project.kind)}, ${escapeHTML(project.year)}</p>
        <h2 id="case-title" class="case__title">${escapeHTML(project.title)}</h2>
        <p class="case__tagline" data-case-fade>${escapeHTML(data.tagline)}</p>

        <div class="case__cover" style="--accent-rgb: var(--case-accent)">${cover(project)}</div>

        <div class="case__grid">
          <section class="case__block" data-case-fade>
            <h3>${tr('O desafio', 'The challenge')}</h3>
            <p>${escapeHTML(data.challenge)}</p>
          </section>
          <section class="case__block" data-case-fade>
            <h3>${tr('O que eu construí', 'What I built')}</h3>
            <ul class="case__built">${data.built.map((item) => `<li>${escapeHTML(item)}</li>`).join('')}</ul>
          </section>
          <aside class="case__block case__stack" data-case-fade aria-label="${tr('Tecnologias', 'Technologies')}">
            <h3>Stack</h3>
            <dl>${data.stack
              .map(
                ([layer, items]) =>
                  `<div><dt>${escapeHTML(layer)}</dt><dd>${items.map((t) => `<span>${escapeHTML(t)}</span>`).join('')}</dd></div>`,
              )
              .join('')}</dl>
          </aside>
        </div>

        <div class="case__links" data-case-fade>${live}${repo}</div>
      </article>

      <a class="case__next section" href="${ROUTE}${escapeHTML(next.id)}" data-case-next="${escapeHTML(next.id)}">
        <span class="case__next-label">${tr('Próximo projeto', 'Next project')}</span>
        <span class="case__next-title">${escapeHTML(next.title)}</span>
      </a>`;
    root.scrollTop = 0;
  };

  /* ------------------------------------------------------------ */

  const focusables = () =>
    [...root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.offsetParent !== null,
    );

  const setBackground = (locked) => {
    main.inert = locked;
    if (header) header.inert = locked;
    document.documentElement.classList.toggle('case-open', locked);
    if (locked) smoothScroll?.stop();
    else smoothScroll?.start();
  };

  const animateIn = (fromEl) => {
    const reduced = prefersReducedMotion();
    const coverEl = root.querySelector('.case__cover');
    const chars = splitChars(root.querySelector('.case__title'));
    if (reduced) {
      gsap.set(root, { autoAlpha: 1 });
      return;
    }
    const tl = gsap.timeline();
    tl.fromTo(root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' });

    // FLIP: a capa começa exatamente onde estava a prévia do card
    const from = fromEl?.getBoundingClientRect();
    const to = coverEl?.getBoundingClientRect();
    if (from && to && to.width) {
      tl.fromTo(
        coverEl,
        {
          x: from.left - to.left,
          y: from.top - to.top,
          scaleX: from.width / to.width,
          scaleY: from.height / to.height,
          transformOrigin: '0 0',
          borderRadius: 16,
        },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 1.05, ease: 'expo.inOut', clearProps: 'transform' },
        0,
      );
    } else if (coverEl) {
      tl.from(coverEl, { y: 60, autoAlpha: 0, duration: 0.9, ease: 'expo.out' }, 0.15);
    }
    tl.from(chars, { yPercent: 110, rotateX: -80, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.025 }, 0.3);
    tl.from(root.querySelectorAll('[data-case-fade]'), { y: 30, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 }, 0.45);
  };

  const open = (id, { fromEl = null, push = true } = {}) => {
    if (!cases[id]) return;
    const switching = currentId !== null;
    currentId = id;
    if (!switching) opener = fromEl ?? document.activeElement;

    render(id);
    root.hidden = false;
    setBackground(true);
    if (push) {
      history.pushState({ caseId: id }, '', `${ROUTE}${id}`);
      pushedState = true;
    }
    animateIn(switching ? null : fromEl);
    // foca depois que o diálogo ficou visível (elemento invisível não recebe foco)
    requestAnimationFrame(() => requestAnimationFrame(() => root.querySelector('[data-case-close]')?.focus({ preventScroll: true })));
    document.dispatchEvent(new CustomEvent('caseopen', { detail: { id } }));
  };

  const finishClose = () => {
    root.hidden = true;
    root.innerHTML = '';
    setBackground(false);
    opener?.focus?.({ preventScroll: true });
    opener = null;
    currentId = null;
  };

  const close = ({ fromHistory = false } = {}) => {
    if (currentId === null) return;
    if (!fromHistory) {
      if (pushedState) {
        pushedState = false;
        history.back(); // o popstate chama close({ fromHistory: true })
        return;
      }
      history.replaceState(null, '', '#work');
    }
    pushedState = false;
    if (prefersReducedMotion()) {
      finishClose();
      return;
    }
    gsap.to(root, { autoAlpha: 0, y: 30, duration: 0.45, ease: 'power2.in', onComplete: () => {
      gsap.set(root, { clearProps: 'transform' });
      finishClose();
    } });
  };

  /* ------------------------------------------------------------ */

  const onClick = (event) => {
    const trigger = event.target.closest('[data-case]');
    if (trigger && !root.contains(trigger)) {
      event.preventDefault();
      const card = trigger.closest('[data-project]');
      const preview = card?.querySelector('.project-preview') ?? trigger;
      open(trigger.dataset.case, { fromEl: preview });
      return;
    }
    if (event.target.closest('[data-case-close]')) {
      close();
      return;
    }
    const nextLink = event.target.closest('[data-case-next]');
    if (nextLink) {
      event.preventDefault();
      const id = nextLink.dataset.caseNext;
      history.replaceState({ caseId: id }, '', `${ROUTE}${id}`);
      gsap.to(root.querySelector('.case__body'), {
        autoAlpha: 0,
        y: -40,
        duration: prefersReducedMotion() ? 0 : 0.35,
        ease: 'power2.in',
        onComplete: () => open(id, { push: false }),
      });
    }
  };

  const onKey = (event) => {
    if (currentId === null) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    // Foco preso dentro do diálogo
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const onPop = () => {
    const id = idFromHash(location.hash);
    if (id && cases[id]) {
      if (id !== currentId) open(id, { push: false });
      pushedState = false;
    } else if (currentId !== null) {
      close({ fromHistory: true });
    }
  };

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('popstate', onPop);

  // Link direto para um projeto (ex.: compartilhado no WhatsApp)
  const initial = idFromHash(location.hash);
  if (initial && cases[initial]) open(initial, { push: false });

  return () => {
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('popstate', onPop);
  };
}
