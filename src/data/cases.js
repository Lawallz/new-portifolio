/**
 * Estudos de caso de cada projeto. Tudo aqui vem dos READMEs dos repositórios
 * (github.com/Lawallz) — nada de métricas inventadas.
 *
 * - tagline:   uma frase sobre o que o projeto é.
 * - challenge: o problema que o projeto resolve.
 * - built:     o que foi construído, item por item.
 * - stack:     tecnologias agrupadas por camada.
 */
export const cases = {
  'litoral-raro': {
    tagline: 'E-commerce de sneakers raros com painel administrativo e banco protegido por regras de segurança.',
    challenge:
      'Uma loja de curadoria precisa de um catálogo que muda sem novo deploy e de um painel onde só a administração altera produtos — com o banco acessado direto do navegador e, mesmo assim, seguro.',
    built: [
      'Catálogo dinâmico com filtros por marca e modelo, lido do banco em tempo real.',
      'Sacola persistente no navegador (localStorage), que sobrevive a recarregar a página.',
      'Login de administradores com Supabase Auth e painel com cadastro, edição e exclusão de produtos.',
      'Row Level Security no PostgreSQL: qualquer visitante lê o catálogo, mas só quem está autenticado escreve.',
    ],
    stack: [
      ['Front-end', ['React', 'TypeScript', 'Vite', 'Tailwind CSS']],
      ['Back-end', ['Supabase', 'PostgreSQL', 'Row Level Security', 'SQL']],
    ],
  },

  'nails-by-ananrs': {
    tagline: 'Plataforma de agendamento com consultor de estilo por IA para um studio de nail design.',
    challenge:
      'Um studio de unhas precisava de agenda sem horários duplicados, de um jeito de a cliente descobrir o procedimento ideal sozinha e de um painel para atualizar serviços e preços sem depender de programador.',
    built: [
      'Agendamento em etapas que valida duração e serviço e bloqueia conflitos, sincronizado em tempo real.',
      'Confirmação do atendimento direto pelo WhatsApp.',
      'Consultor de estilo: um questionário (ocasião, formato, condição das unhas) vira recomendação e paleta de cores com o Google Gemini.',
      'Área administrativa protegida para serviços, preços e duração; a chave da IA fica só no servidor.',
    ],
    stack: [
      ['Front-end', ['React', 'TypeScript', 'Tailwind CSS', 'Lucide']],
      ['Back-end', ['Supabase', 'PostgreSQL', 'Realtime', 'Row Level Security', 'Node.js']],
      ['IA', ['Google Gemini (GenAI SDK)']],
    ],
  },

  'ca-ads-nexus': {
    tagline: 'Portal do Centro Acadêmico de ADS do IFSP, com fundo 3D e funcionamento offline.',
    challenge:
      'As informações do curso viviam espalhadas por grupos e arquivos: provas antigas, grade de horários, salas, links das comunidades e tutoriais do SUAP e do Moodle.',
    built: [
      'Banco de provas e conteúdos organizado por período do curso.',
      'Grade de horários e salas interativa para as aulas noturnas.',
      'Planta vetorial do campus com navegação pelos blocos A a H.',
      'Central de comunidades e tutoriais para calouros (SUAP, Moodle).',
      'Fundo 3D em Three.js que ajusta a qualidade ao hardware, e PWA com cache para uso offline.',
    ],
    stack: [
      ['Front-end', ['React', 'TypeScript', 'TanStack Router', 'Tailwind CSS', 'Vite']],
      ['Movimento e 3D', ['Three.js', 'GSAP']],
      ['Plataforma', ['PWA (Vite Plugin PWA)']],
    ],
  },

  'transporte-pauliceia': {
    tagline: 'Site e simulador de contratos para uma empresa de transporte escolar.',
    challenge:
      'Cada orçamento era feito à mão: bairro, turno, número de irmãos, contraturno e forma de pagamento mudam o valor, e depois tudo ainda precisava virar um contrato.',
    built: [
      'Cálculo por bairro e rota, diurna e noturna, em São Bernardo do Campo e arredores.',
      'Vários alunos por família, com desconto automático para irmãos e tarifa de contraturno.',
      'Minuta de contrato gerada na hora, com dados cadastrais e informações de saúde dos alunos.',
      'Exportação em PDF e envio dos dados para uma planilha do Google Sheets via webhook.',
    ],
    stack: [
      ['Front-end', ['JavaScript (ES6+)', 'HTML', 'CSS']],
      ['Documentos', ['jsPDF', 'html2canvas']],
      ['Integração', ['Google Apps Script', 'Google Sheets']],
    ],
  },

  'elo-crm': {
    tagline: 'Mini CRM que acompanha uma venda do primeiro contato à conquista.',
    challenge:
      'Projeto de Engenharia de Software I: modelar o ciclo de uma venda (um cliente tem várias oportunidades e interações) e mostrar métricas calculadas a partir dos registros, sem números de enfeite.',
    built: [
      'Clientes com cadastro, busca sem acentos, filtros e perfil em painel lateral.',
      'Funil de oportunidades com arrastar e soltar no desktop e seletor acessível no celular.',
      'Histórico de interações por canal, com próximo acompanhamento agendado.',
      'Painel com conversão real: ganhos ÷ (ganhos + perdidos), sem contar negócios em aberto.',
      'Dados salvos no navegador, com exportação e importação em JSON validada, e tema claro/escuro.',
    ],
    stack: [
      ['Front-end', ['React', 'Vite', 'JavaScript', 'Lucide']],
      ['Dados', ['localStorage', 'JSON']],
    ],
  },

  'aurora-synth': {
    tagline: 'Sintetizador de áudio que roda inteiro no navegador.',
    challenge: 'Ter um estúdio de síntese e design sonoro sem instalar nada e sem mandar áudio para a nuvem.',
    built: [
      'Biblioteca de instrumentos organizada por categoria.',
      'Rack de efeitos com reverb, chorus e delay, ajustados em tempo real.',
      'Motor de áudio próprio sobre a Web Audio API nativa, com baixa latência.',
      'Funciona 100% local e offline.',
    ],
    stack: [
      ['Front-end', ['React', 'TypeScript', 'Vite']],
      ['Áudio', ['Web Audio API']],
    ],
  },
};
