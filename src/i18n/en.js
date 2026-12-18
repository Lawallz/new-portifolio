import { isEN } from './index.js';
import { site } from '../data/site.js';
import { projects } from '../data/projects.js';
import { cases } from '../data/cases.js';

/** Conteúdo em inglês dos dados. Mesmos fatos do português, só traduzidos. */
const EN = {
  site: {
    location: 'São Paulo, Brazil',
    roles: [
      'a fullstack developer',
      'studying Systems Analysis',
      'building immersive UIs',
      'powered by React and Node.js',
    ],
    stats: ['repositories on GitHub', 'featured projects below', 'technologies used across them'],
    facts: [
      ['Based in', 'São Paulo, Brazil'],
      ['Current focus', 'Systems Analysis & Development at IFSP • fullstack with React, Node.js and PostgreSQL'],
      ['Hosting', 'Sites deployed on Cloudflare, on custom domains'],
    ],
    skillGroups: { 'Cloud & ferramentas': 'Cloud & tools' },
  },
  projects: {
    'litoral-raro': {
      kind: 'E-commerce',
      description:
        'A curated store for rare sneakers and limited editions. Dynamic catalog, persistent cart and an admin panel with authentication and Supabase security rules.',
    },
    'nails-by-ananrs': {
      kind: 'SaaS',
      description:
        'Booking platform for a nail design studio, with real-time sync to prevent double bookings and an AI style advisor that suggests looks with Gemini.',
    },
    'ca-ads-nexus': {
      kind: 'Institutional site',
      description:
        'Official site of the IFSP Systems Analysis student association: Three.js background tuned to the hardware, GSAP animations, an interactive class schedule and a vector campus map. Works as a PWA.',
    },
    'transporte-pauliceia': {
      kind: 'Web app',
      description:
        'Portal for a school transport company with a real-time contract simulator: it prices by route, neighborhood and discounts, generates the contract as a PDF and sends the data to Google Sheets.',
    },
    'elo-crm': {
      kind: 'CRM',
      description:
        'A mini CRM that follows a sale from first contact to closed deal: clients, drag-and-drop pipeline, interaction history, real conversion rate and light/dark theme. Data lives in the browser, with JSON export.',
    },
    'aurora-synth': {
      kind: 'Experiment',
      description:
        'An audio synthesizer that runs entirely in the browser, no server. Instrument library and an effects rack with reverb, chorus and delay, processed in real time with the Web Audio API.',
    },
  },
  cases: {
    'litoral-raro': {
      tagline: 'Rare-sneaker e-commerce with an admin panel and a database locked down by security rules.',
      challenge:
        'A curated store needs a catalog that changes without a redeploy, and a panel where only admins edit products — with the database reached straight from the browser and still secure.',
      built: [
        'Dynamic catalog with brand and model filters, read from the database in real time.',
        'A cart that persists in the browser (localStorage) and survives a page reload.',
        'Admin sign-in with Supabase Auth and a panel to create, edit and delete products.',
        'Row Level Security in PostgreSQL: any visitor can read the catalog, only signed-in admins can write.',
      ],
    },
    'nails-by-ananrs': {
      tagline: 'A booking platform with an AI style advisor for a nail design studio.',
      challenge:
        'A nail studio needed a calendar with no double bookings, a way for clients to find the right service on their own, and a panel to update services and prices without a developer.',
      built: [
        'Step-by-step booking that validates duration and service and blocks conflicts, synced in real time.',
        'Appointment confirmation straight through WhatsApp.',
        'Style advisor: a short quiz (occasion, shape, nail condition) becomes a recommendation and color palette with Google Gemini.',
        'Protected admin area for services, prices and duration; the AI key stays on the server.',
      ],
    },
    'ca-ads-nexus': {
      tagline: 'The IFSP Systems Analysis student association portal, with a 3D background and offline support.',
      challenge:
        'Course information was scattered across group chats and files: past exams, class schedules, rooms, community links and guides for the SUAP and Moodle systems.',
      built: [
        'Past exams and study material organized by semester.',
        'Interactive class schedule and room finder for the evening courses.',
        'A vector campus map you can navigate building by building (A to H).',
        'A hub for student communities and freshman guides (SUAP, Moodle).',
        'Three.js background that adapts its quality to the hardware, and a PWA with offline cache.',
      ],
    },
    'transporte-pauliceia': {
      tagline: 'Website and contract simulator for a school transport company.',
      challenge:
        'Every quote was done by hand: neighborhood, school shift, number of siblings, extra trips and payment method all change the price — and then it all had to become a contract.',
      built: [
        'Pricing by neighborhood and route, day and evening, across São Bernardo do Campo and nearby areas.',
        'Several students per family, with automatic sibling discounts and an extra-trip rate.',
        'A contract draft generated on the spot, with registration and health information for each student.',
        'PDF export and data sent to a Google Sheets spreadsheet through a webhook.',
      ],
    },
    'elo-crm': {
      tagline: 'A mini CRM that follows a sale from first contact to closed deal.',
      challenge:
        'A Software Engineering I project: model the lifecycle of a sale (one client has many opportunities and interactions) and show metrics computed from the records, with no decorative numbers.',
      built: [
        'Clients with create/edit, accent-insensitive search, filters and a side-panel profile.',
        'Opportunity pipeline with drag and drop on desktop and an accessible selector on mobile.',
        'Interaction history by channel, with the next follow-up scheduled.',
        'Dashboard with a real conversion rate: won ÷ (won + lost), open deals excluded.',
        'Data saved in the browser, with validated JSON export/import and a light/dark theme.',
      ],
    },
    'aurora-synth': {
      tagline: 'An audio synthesizer that runs entirely in the browser.',
      challenge: 'A sound design studio with nothing to install and no audio sent to the cloud.',
      built: [
        'Instrument library organized by category.',
        'Effects rack with reverb, chorus and delay, tweaked in real time.',
        'A custom audio engine on top of the native Web Audio API, with low latency.',
        'Runs 100% locally and offline.',
      ],
    },
  },
  layers: {
    'Front-end': 'Front-end',
    'Back-end': 'Back-end',
    IA: 'AI',
    'Movimento e 3D': 'Motion & 3D',
    Plataforma: 'Platform',
    Documentos: 'Documents',
    Integração: 'Integration',
    Dados: 'Data',
    Áudio: 'Audio',
  },
};

/** Número verificável: tecnologias distintas citadas nos projetos e estudos de caso. */
export function countTechnologies() {
  const all = new Set();
  projects.forEach((p) => p.tags.forEach((t) => all.add(t.toLowerCase())));
  Object.values(cases).forEach((c) => c.stack.forEach(([, items]) => items.forEach((t) => all.add(t.toLowerCase()))));
  return all.size;
}

/** Troca, no lugar, os textos dos dados para inglês (antes de qualquer render). */
export function localizeData() {
  // O 3º número vale nos dois idiomas
  site.stats[2] = { value: countTechnologies(), suffix: '', label: site.stats[2].label };
  if (!isEN) return;

  site.location = EN.site.location;
  site.roles = EN.site.roles;
  site.stats.forEach((s, i) => (s.label = EN.site.stats[i] ?? s.label));
  site.facts = EN.site.facts.map(([term, description]) => ({ term, description }));
  site.skills.forEach((g) => (g.group = EN.site.skillGroups[g.group] ?? g.group));

  projects.forEach((p) => Object.assign(p, EN.projects[p.id] ?? {}));
  Object.entries(cases).forEach(([id, c]) => {
    Object.assign(c, EN.cases[id] ?? {});
    c.stack = c.stack.map(([layer, items]) => [EN.layers[layer] ?? layer, items]);
  });
}
