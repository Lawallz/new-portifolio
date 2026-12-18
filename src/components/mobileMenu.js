import { tr } from '../i18n/index.js';

/** Menu hambúrguer para telas pequenas: abre/fecha, fecha ao navegar ou com Esc. */
export function initMobileMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return () => {};

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? tr('Fechar menu', 'Close menu') : tr('Abrir menu', 'Open menu'));
    menu.hidden = !open;
  };
  const onToggle = () => setOpen(menu.hidden);
  const onKey = (e) => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); toggle.focus(); } };
  const onNav = (e) => { if (e.target.closest('a')) setOpen(false); };

  toggle.addEventListener('click', onToggle);
  menu.addEventListener('click', onNav);
  document.addEventListener('keydown', onKey);
  return () => {
    toggle.removeEventListener('click', onToggle);
    menu.removeEventListener('click', onNav);
    document.removeEventListener('keydown', onKey);
  };
}
