/**
 * Gatilho do modo piloto: digitar "voar" (fora de campos de texto) ou o
 * código Konami (↑ ↑ ↓ ↓ ← → ← → B A). Esc ou o botão "Sair" encerram.
 *
 * @param {{ scene: object|null, smoothScroll: { stop: () => void, start: () => void } }} deps
 * @returns {() => void} limpeza
 */
export function initPilotMode({ scene, smoothScroll }) {
  const hud = document.getElementById('pilot-hud');
  if (!scene || !hud) {
    hud?.remove();
    document.querySelector('.pilot-hint')?.remove();
    return () => {};
  }

  const main = document.getElementById('main');
  const header = document.querySelector('.site-nav');
  const toast = document.getElementById('toast');
  const konami = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  const keys = [];
  let active = false;

  const start = () => {
    if (active || document.documentElement.classList.contains('case-open')) return;
    active = true;
    document.documentElement.classList.add('pilot-mode');
    hud.hidden = false;
    main.inert = true;
    if (header) header.inert = true;
    smoothScroll?.stop();
    scene.startPilot(hud);
    if (toast) toast.textContent = 'Modo piloto ativado. Use W, A, S, D para voar, F para atirar e Esc para sair.';
    hud.querySelector('[data-pilot-exit]')?.focus({ preventScroll: true });
  };

  const end = () => {
    if (!active) return;
    active = false;
    scene.stopPilot();
    document.documentElement.classList.remove('pilot-mode');
    hud.hidden = true;
    main.inert = false;
    if (header) header.inert = false;
    smoothScroll?.start();
    if (toast) toast.textContent = 'Modo piloto encerrado.';
  };

  const onKey = (event) => {
    if (active) return;
    if (event.target.closest?.('input, textarea, [contenteditable]')) return;
    keys.push(event.key.toLowerCase());
    if (keys.length > 10) keys.shift();
    const typed = keys.slice(-4).join('');
    const isKonami = keys.length === 10 && keys.every((k, i) => k === konami[i]);
    if (typed === 'voar' || isKonami) {
      keys.length = 0;
      start();
    }
  };
  const onExit = (event) => {
    if (event.target.closest('[data-pilot-exit]')) end();
  };

  window.addEventListener('keydown', onKey);
  hud.addEventListener('click', onExit);
  document.addEventListener('pilot:end', end);
  document.addEventListener('pilot:start', start);

  // Pra quem abre o console :)
  console.log(
    '%c🚀 Psiu, dev: digite "voar" em qualquer lugar do site.',
    'font: 600 14px system-ui; color: #34d399',
  );

  return () => {
    end();
    window.removeEventListener('keydown', onKey);
    hud.removeEventListener('click', onExit);
    document.removeEventListener('pilot:end', end);
    document.removeEventListener('pilot:start', start);
  };
}
