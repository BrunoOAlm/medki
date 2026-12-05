// Testes dos indicadores (RF15) e da exportação CSV (RF16) em assets/js/dados.js. Rode: node scripts/test_indicadores.cjs
// Dados fictícios. O estado vem de um GET /api/estado simulado, no mesmo formato que care/api.py devolve.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const DIA = 864e5, agora = Date.now();
const iso = dias => new Date(agora - dias * DIA).toISOString();
const aviso = (id, pac, insumo, categoria, abertoHa, status, extra = {}) => ({
  id, pacienteId: pac, insumo, categoria, dataFalta: iso(abertoHa + 1).slice(0, 10), criadoEm: iso(abertoHa), status,
  historico: [{ status: "Pendente", data: iso(abertoHa) }].concat(extra.entregueHa != null ? [{ status: "Entregue", data: iso(extra.entregueHa) }] : []),
  prioridade: { total: 3, peso: 1, dias: 2, extra: 0 }, atraso: !!extra.atraso,
});
const estado = {
  usuario: "U1",
  unidade: { nome: "UBS Fictícia Jardim das Flores", prazoRespostaUteis: 2, prazoEntregaDias: 7 },
  usuarios: [{ id: "U1", nome: "Lia", perfil: "farmacia", ativo: true }],
  pacientes: [
    { id: "P-0901", iniciais: "T. M.", microarea: "07", medicamentos: [] },
    { id: "P-0902", iniciais: "R. S.", microarea: "07", medicamentos: [] },
    { id: "P-0903", iniciais: "L. C.", microarea: "08", medicamentos: [] },
  ],
  notificacoes: [
    aviso("N-1001", "P-0901", "Insulina NPH", "insulina", 20, "Entregue", { entregueHa: 15 }),   // 5 dias
    aviso("N-1002", "P-0902", "Fralda G", "fralda", 29, "Entregue", { entregueHa: 19 }),          // 10 dias
    aviso("N-1003", "P-0901", "Insulina NPH", "insulina", 5, "Pendente", { atraso: true }),
    aviso("N-1004", "P-0903", "=SOMA(1;1)", "outro", 3, "Cancelada"),                             // nome malicioso
    aviso("N-1005", "P-0902", "Fralda G", "fralda", 200, "Entregue", { entregueHa: 196 }),       // 4 dias, fora dos 90
  ],
};

// dados.js é script de navegador: roda com window, fetch e armazenamento simulados
const window = {};
const fetch = () => Promise.resolve({ status: 200, json: () => Promise.resolve(estado) });
const localStorage = { setItem() {}, removeItem() {} };
new Function("window", "fetch", "localStorage", "document", "location", fs.readFileSync(path.join(__dirname, "../assets/js/dados.js"), "utf8"))(
  window, fetch, localStorage, { cookie: "" }, { pathname: "/paginas/app.html", replace() {} });
const D = window.MedKiDB;

D.carregar().then(() => {
  // RF15 · últimos 90 dias: N-1001 a N-1004
  const i90 = D.indicadores(90);
  assert.deepStrictEqual(
    { total: i90.total, abertas: i90.abertas, atrasadas: i90.atrasadas, entregues: i90.entregues, canceladas: i90.canceladas },
    { total: 4, abertas: 1, atrasadas: 1, entregues: 2, canceladas: 1 });
  assert.strictEqual(i90.mediaDias, 7.5);            // (5 + 10) / 2
  assert.strictEqual(i90.pctAte7, 50);               // só a de 5 dias
  assert.deepStrictEqual(i90.porInsumo, { "Insulina NPH": 2, "Fralda G": 1, "=SOMA(1;1)": 1 });
  assert.deepStrictEqual(i90.porMicroarea, { "07": 3, "08": 1 });
  assert.deepStrictEqual(i90.porCategoria, { insulina: 2, fralda: 1, outro: 1 });
  assert.deepStrictEqual(i90.recorrencia, { "P-0901": 2, "P-0902": 1, "P-0903": 1 }); // N-1005 fora dos 90 dias

  // Período maior inclui N-1005; a recorrência continua presa a 90 dias
  const i365 = D.indicadores(365);
  assert.strictEqual(i365.total, 5);
  assert.ok(Math.abs(i365.mediaDias - 19 / 3) < 1e-9);
  assert.ok(Math.abs(i365.pctAte7 - 200 / 3) < 1e-9);
  assert.deepStrictEqual(i365.recorrencia, i90.recorrencia);

  // Sem entregas no período: média e percentual indefinidos, não zero
  const i7 = D.indicadores(7);
  assert.strictEqual(i7.total, 2);
  assert.strictEqual(i7.mediaDias, null);
  assert.strictEqual(i7.pctAte7, null);

  // RF16 · CSV
  const csv = D.csvIndicadores(90);
  assert.ok(csv.startsWith("﻿"), "CSV em UTF-8 com BOM para o Excel");
  const linhas = csv.slice(1).split("\r\n");
  assert.strictEqual(linhas[0], '"indicador";"valor"');
  for (const l of ['"avisos_no_periodo";"4"', '"entregas";"2"', '"tempo_medio_ate_entrega_dias";"7,5"', '"percentual_entregas_ate_7_dias";"50"', '"em_atraso";"1"', '"cancelados";"1"',
                   '"Insulina NPH";"2"', '"07";"3"', '"08";"1"', '"P-0901";"2"'])
    assert.ok(linhas.includes(l), "falta a linha " + l);
  assert.ok(linhas.includes(`"'=SOMA(1;1)";"1"`), "fórmula neutralizada com apóstrofo");
  assert.ok(!linhas.some(l => l.startsWith('"=')), "nenhuma célula começa com =");
  const lista = linhas.slice(linhas.indexOf('"protocolo";"paciente";"microarea";"insumo";"categoria";"data_falta";"aberto_em";"status";"em_atraso";"prioridade"') + 1);
  assert.deepStrictEqual(lista.map(l => l.split(";")[0]), ['"N-1001"', '"N-1002"', '"N-1003"', '"N-1004"']);
  assert.ok(lista[2].includes('"Pendente";"sim";"3"'));
  assert.ok(D.csvIndicadores(7).includes('"tempo_medio_ate_entrega_dias";"—"'));

  console.log("indicadores: RF15 e RF16 ok");
}).catch(e => { console.error(e); process.exit(1); });
