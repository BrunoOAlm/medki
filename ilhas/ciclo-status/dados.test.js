// node --test ilhas/ciclo-status/dados.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { CICLO, FALHA, amostra, duracao, estacaoDe } from './dados.js';

test('ciclo começa em Pendente e repete', () => {
  assert.equal(amostra(CICLO, 0).u, 0);
  assert.equal(amostra(CICLO, duracao(CICLO) + 0.1).u, 0);
});

test('estação só muda quando o pedido chega', () => {
  const meioDoCaminho = amostra(CICLO, 1.8 + 0.55); // metade de 0 → 1
  assert.equal(estacaoDe(meioDoCaminho), 0);
  assert.equal(estacaoDe(amostra(CICLO, 1.8 + 1.1 + 0.1)), 1);
});

test('falha volta para Pendente e termina sem repetir', () => {
  const t = FALHA.slice(0, 7).reduce((s, g) => s + g.d, 0) + 0.1;
  const s = amostra(FALHA, t, false);
  assert.equal(s.k, 'volta');
  assert.equal(estacaoDe(s), 0);
  assert.equal(amostra(FALHA, duracao(FALHA) + 1, false).fim, true);
});
