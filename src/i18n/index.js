/**
 * Idioma do site: português (padrão) ou inglês.
 * Ordem de decisão: ?lang= na URL > escolha salva > idioma do navegador.
 *
 * - Textos fixos do HTML: o português fica no próprio HTML e o inglês num
 *   atributo data-en (ou data-en-html, data-en-aria-label, data-en-title…).
 * - Textos gerados em JS: tr('português', 'English').
 * - Dados (projetos, estudos de caso, site): traduzidos por localizeData().
 */
const KEY = 'lang';

function detect() {
  const param = new URLSearchParams(location.search).get('lang');
  if (param === 'en' || param === 'pt') return param;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'pt') return saved;
  } catch {
    /* armazenamento indisponível: segue para o idioma do navegador */
  }
  return (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export const lang = detect();
export const isEN = lang === 'en';

/** Escolhe o texto do idioma atual. */
export const tr = (pt, en) => (isEN ? en : pt);

/** Troca os textos fixos do HTML para inglês (no português não faz nada). */
export function applyStaticText() {
  document.documentElement.lang = isEN ? 'en' : 'pt-BR';
  if (!isEN) return;
  document.querySelectorAll('[data-en]').forEach((el) => {
    el.textContent = el.dataset.en;
  });
  document.querySelectorAll('[data-en-html]').forEach((el) => {
    el.innerHTML = el.dataset.enHtml;
  });
  ['aria-label', 'title', 'content'].forEach((attr) => {
    const data = `data-en-${attr}`;
    document.querySelectorAll(`[${data}]`).forEach((el) => el.setAttribute(attr, el.getAttribute(data)));
  });
  document.title = document.querySelector('meta[name="title-en"]')?.content ?? document.title;
}

/** Alterna o idioma e recarrega (o site inteiro é montado no idioma certo). */
export function switchLanguage() {
  const next = isEN ? 'pt' : 'en';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* sem armazenamento: o ?lang= da URL resolve */
  }
  const url = new URL(location.href);
  url.searchParams.set('lang', next);
  location.href = url.toString();
}
