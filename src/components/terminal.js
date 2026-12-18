import { projects } from '../data/projects.js';
import { site } from '../data/site.js';
import { tr, isEN, switchLanguage } from '../i18n/index.js';
import { escapeHTML } from '../utils/env.js';

/**
 * Terminal escondido (Ctrl/⌘ + K ou a tecla `): comandos para navegar pelo
 * portfólio como se fosse um shell. Aceita os nomes em português e em inglês.
 * Tab completa, ↑/↓ navegam no histórico, Esc fecha.
 *
 * @param {{ smoothScroll: { stop: () => void, start: () => void, scrollTo: (t: string) => void }, scene: object|null }} deps
 * @returns {() => void} limpeza
 */
export function initTerminal({ smoothScroll, scene }) {
  const root = document.getElementById('terminal');
  if (!root) return () => {};
  const out = root.querySelector('[data-term-output]');
  const form = root.querySelector('form');
  const input = root.querySelector('input');

  let opener = null;
  const history = [];
  let cursor = -1;

  const print = (html, cls = '') => {
    const line = document.createElement('p');
    line.className = `term__line ${cls}`;
    line.innerHTML = html;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  };
  const link = (href, text) => `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(text)}</a>`;

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    document.documentElement.classList.remove('term-open');
    smoothScroll?.start();
    opener?.focus?.({ preventScroll: true });
  };
  const go = (target) => {
    close();
    smoothScroll?.scrollTo(target);
  };

  /* -------------------------------------------------------------- */
  /* Comandos                                                        */
  /* -------------------------------------------------------------- */

  const commands = [
    {
      names: ['ajuda', 'help'],
      about: tr('lista os comandos', 'lists the commands'),
      run: () => {
        commands.forEach((c) => {
          const name = isEN ? c.names[1] ?? c.names[0] : c.names[0];
          print(`<span class="term__cmd">${escapeHTML(name)}${c.args ? ` ${escapeHTML(c.args)}` : ''}</span> <span class="term__dim">— ${escapeHTML(c.about)}</span>`);
        });
      },
    },
    {
      names: ['whoami'],
      about: tr('quem sou eu', 'who I am'),
      run: () => print(escapeHTML(tr(`${site.name} — desenvolvedor fullstack em ${site.location}.`, `${site.name} — fullstack developer based in ${site.location}.`))),
    },
    {
      names: ['projetos', 'projects'],
      about: tr('lista os projetos', 'lists the projects'),
      run: () => {
        projects.forEach((p) =>
          print(`<span class="term__cmd">${escapeHTML(p.id)}</span> <span class="term__dim">${escapeHTML(p.title)} · ${escapeHTML(p.kind)}</span>`),
        );
        print(`<span class="term__dim">${escapeHTML(tr('Use: abrir <id>', 'Use: open <id>'))}</span>`);
      },
    },
    {
      names: ['abrir', 'open'],
      args: '<id>',
      about: tr('abre o estudo de caso de um projeto', 'opens a project case study'),
      run: ([id]) => {
        const project = projects.find((p) => p.id === id || p.title.toLowerCase() === (id ?? '').toLowerCase());
        if (!project) {
          print(escapeHTML(tr(`Projeto "${id ?? ''}" não encontrado. Digite "projetos" para ver a lista.`, `Project "${id ?? ''}" not found. Type "projects" to see the list.`)), 'term__error');
          return;
        }
        close();
        location.hash = `#/projeto/${project.id}`;
      },
    },
    { names: ['sobre', 'about'], about: tr('vai para a seção Sobre', 'jumps to About'), run: () => go('#about') },
    { names: ['contato', 'contact'], about: tr('vai para o Contato', 'jumps to Contact'), run: () => go('#contact') },
    {
      names: ['email'],
      about: tr('copia meu e-mail', 'copies my email'),
      run: async () => {
        try {
          await navigator.clipboard.writeText(site.email);
          print(escapeHTML(tr(`${site.email} copiado.`, `${site.email} copied.`)), 'term__ok');
        } catch {
          print(escapeHTML(site.email));
        }
      },
    },
    {
      names: ['github', 'linkedin'],
      about: tr('meus perfis', 'my profiles'),
      run: () => site.socials.forEach((s) => print(link(s.href, `${s.label}: ${s.href.replace('https://', '')}`))),
    },
    {
      names: ['stack'],
      about: tr('ferramentas que eu uso', 'tools I use'),
      run: () => site.skills.forEach((g) => print(`<span class="term__cmd">${escapeHTML(g.group)}</span> <span class="term__dim">${escapeHTML(g.items.join(', '))}</span>`)),
    },
    {
      names: ['voar', 'fly'],
      about: tr('modo piloto', 'pilot mode'),
      run: () => {
        close();
        document.dispatchEvent(new CustomEvent('pilot:start'));
      },
    },
    {
      names: ['choque', 'shock'],
      about: tr('onda de choque no planeta', 'shockwave from the planet'),
      run: () => {
        if (!scene) return print(escapeHTML(tr('A cena 3D não está ativa aqui.', 'The 3D scene is not running here.')), 'term__error');
        scene.shockwave();
        print(escapeHTML(tr('Boom.', 'Boom.')), 'term__ok');
      },
    },
    {
      names: ['som', 'sound'],
      about: tr('liga/desliga o som', 'toggles sound'),
      run: () => document.querySelector('.sound-toggle')?.click(),
    },
    {
      names: ['idioma', 'lang'],
      about: tr('troca para inglês', 'switches to Portuguese'),
      run: () => switchLanguage(),
    },
    {
      names: ['sudo'],
      about: tr('tenta a sorte', 'try your luck'),
      run: () => print(escapeHTML(tr('Permissão negada. Mas dá pra me contratar: digite "email".', 'Permission denied. But you can hire me: type "email".')), 'term__error'),
    },
    { names: ['limpar', 'clear'], about: tr('limpa a tela', 'clears the screen'), run: () => (out.innerHTML = '') },
    { names: ['sair', 'exit'], about: tr('fecha o terminal', 'closes the terminal'), run: () => close() },
  ];
  const allNames = commands.flatMap((c) => c.names);

  const exec = (raw) => {
    const value = raw.trim();
    print(`<span class="term__prompt">pedro@lawallz:~$</span> ${escapeHTML(value)}`, 'term__echo');
    if (!value) return;
    history.unshift(value);
    cursor = -1;
    const [name, ...args] = value.split(/\s+/);
    const cmd = commands.find((c) => c.names.includes(name.toLowerCase()));
    if (cmd) cmd.run(args);
    else print(escapeHTML(tr(`Comando não encontrado: ${name}. Digite "ajuda".`, `Command not found: ${name}. Type "help".`)), 'term__error');
  };

  /* -------------------------------------------------------------- */

  const open = () => {
    if (!root.hidden || document.documentElement.classList.contains('pilot-mode')) return;
    opener = document.activeElement;
    root.hidden = false;
    document.documentElement.classList.add('term-open');
    smoothScroll?.stop();
    if (!out.childElementCount) {
      print(escapeHTML(tr('Bem-vindo ao terminal do portfólio. Digite "ajuda" para ver os comandos.', 'Welcome to the portfolio terminal. Type "help" to see the commands.')), 'term__dim');
    }
    requestAnimationFrame(() => input.focus());
  };

  const onKey = (event) => {
    const combo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    const backtick = event.key === '`' && !event.target.closest?.('input, textarea, [contenteditable]');
    if (combo || backtick) {
      event.preventDefault();
      if (root.hidden) open();
      else close();
      return;
    }
    if (root.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const onInputKey = (event) => {
    if (event.key === 'ArrowUp' && history.length) {
      event.preventDefault();
      cursor = Math.min(cursor + 1, history.length - 1);
      input.value = history[cursor];
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      cursor = Math.max(cursor - 1, -1);
      input.value = cursor === -1 ? '' : history[cursor];
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const [first, ...rest] = input.value.split(' ');
      if (rest.length) {
        // completa o id do projeto em "abrir <id>"
        const match = projects.map((p) => p.id).filter((id) => id.startsWith(rest.join(' ')));
        if (match.length === 1) input.value = `${first} ${match[0]}`;
        else if (match.length) print(`<span class="term__dim">${escapeHTML(match.join('  '))}</span>`);
      } else {
        const match = allNames.filter((n) => n.startsWith(first.toLowerCase()));
        if (match.length === 1) input.value = `${match[0]} `;
        else if (match.length) print(`<span class="term__dim">${escapeHTML(match.join('  '))}</span>`);
      }
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    exec(input.value);
    input.value = '';
  };
  const onBackdrop = (event) => {
    if (event.target === root) close();
  };

  window.addEventListener('keydown', onKey);
  input.addEventListener('keydown', onInputKey);
  form.addEventListener('submit', onSubmit);
  root.addEventListener('click', onBackdrop);
  document.addEventListener('terminal:open', open);

  return () => {
    close();
    window.removeEventListener('keydown', onKey);
    input.removeEventListener('keydown', onInputKey);
    form.removeEventListener('submit', onSubmit);
    root.removeEventListener('click', onBackdrop);
    document.removeEventListener('terminal:open', open);
  };
}
