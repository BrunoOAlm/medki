// Ciclo de status do aviso: textos, cores e a linha do tempo da animação.
// Os textos são os mesmos da página (paginas/como-funciona.html); mudar a regra aqui e lá.

export const ESTACOES = [
  { id: 'pendente', titulo: 'Pendente', texto: 'Aviso registrado, aguardando a farmácia.', cor: '#D97706' },
  { id: 'separacao', titulo: 'Em separação', texto: 'A farmácia está preparando o insumo.', cor: '#2563EB' },
  { id: 'saiu', titulo: 'Saiu para entrega', texto: 'O remédio está a caminho da sua casa.', cor: '#7C3AED' },
  { id: 'entregue', titulo: 'Entregue', texto: 'O remédio chegou. O tratamento segue.', cor: '#16A34A' },
];

export const EXCECOES = {
  falha: {
    titulo: 'Volta para a fila',
    texto: 'Se a entrega não for concluída, a farmácia registra a tentativa e o aviso volta para Pendente.',
    cor: '#D97706',
  },
  atraso: {
    titulo: 'Em atraso não é um status',
    texto: 'É uma marcação automática para avisos que passaram do prazo. O status continua o mesmo.',
    cor: '#DC2626',
  },
  cancelar: {
    titulo: 'Quem pode cancelar',
    texto: 'A farmácia, com motivo, enquanto Pendente ou Em separação. A família, apenas enquanto Pendente.',
    cor: '#64748B',
  },
};

// Segmentos da animação. u é a posição do pedido no caminho (0 = Pendente … 3 = Entregue).
// parado: fica em u; vai: anda de `de` até `ate`; volta: faz a alça de retorno até Pendente; some: encolhe e recomeça.
export const CICLO = [
  { k: 'parado', u: 0, d: 1.8 },
  { k: 'vai', de: 0, ate: 1, d: 1.1 },
  { k: 'parado', u: 1, d: 2.2 },
  { k: 'vai', de: 1, ate: 2, d: 1.1 },
  { k: 'parado', u: 2, d: 1.0 },
  { k: 'vai', de: 2, ate: 3, d: 2.4 },
  { k: 'parado', u: 3, d: 2.6 },
  { k: 'some', u: 3, d: 0.6 },
];

export const FALHA = [
  { k: 'parado', u: 0, d: 0.6 },
  { k: 'vai', de: 0, ate: 1, d: 0.9 },
  { k: 'parado', u: 1, d: 0.6 },
  { k: 'vai', de: 1, ate: 2, d: 0.9 },
  { k: 'parado', u: 2, d: 0.5 },
  { k: 'vai', de: 2, ate: 2.5, d: 1.3 },
  { k: 'parado', u: 2.5, d: 1.1, falhou: true },
  { k: 'volta', d: 2.6 },
  { k: 'parado', u: 0, d: 1.6 },
];

export const duracao = (segs) => segs.reduce((s, g) => s + g.d, 0);

const suave = (f) => f * f * (3 - 2 * f);

// Onde o pedido está no instante t. `repete` faz o ciclo voltar ao início; sem ele, o fim é segurado.
export function amostra(segs, t, repete = true) {
  const total = duracao(segs);
  let resto = repete ? ((t % total) + total) % total : Math.min(Math.max(t, 0), total - 1e-6);
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    if (resto < g.d || i === segs.length - 1) {
      const f = Math.min(resto / g.d, 1);
      const u = g.k === 'vai' ? g.de + (g.ate - g.de) * suave(f) : g.k === 'volta' ? 0 : g.u;
      return { i, k: g.k, f, u, falhou: !!g.falhou, fim: !repete && t >= total };
    }
    resto -= g.d;
  }
}

// Estação mostrada nos controles enquanto o pedido anda: só muda quando ele chega.
export const estacaoDe = ({ k, u }) => (k === 'volta' ? 0 : u >= 2.95 ? 3 : Math.floor(u + 0.05));
