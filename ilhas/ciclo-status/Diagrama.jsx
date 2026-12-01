import { useEffect, useRef, useState } from 'react';
import { CICLO, ESTACOES, EXCECOES, FALHA, amostra, estacaoDe } from './dados.js';

// Geometria do palco (unidades do viewBox).
const CX = [170, 450, 730, 1010]; // centro de cada plataforma
const CY = 250; // centro do topo das plataformas
const W = 112; // meia-largura do losango
const HH = 56; // meia-altura (proporção isométrica 2:1)
const T = 22; // espessura da base
const LINHA = CY + 16; // eixo do trilho
const VAN0 = CX[2] - 6; // van parada na estação 3
const VAN1 = CX[3] - 122; // van encosta na casa
const TETO = 46; // altura do teto da van, onde o pacote vai

// Traço editorial: um só peso, pontas e cantos arredondados.
const TINTA = '#0F172A';
const GRAFITE = '#334155';
const CINZA = '#94A3B8';
const LINHA_CLARA = '#CBD5E1';
const traco = { stroke: TINTA, strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };

const { PI, sin, exp, min } = Math;
const lerp = (a, b, f) => a + (b - a) * f;
const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
const pts = (...p) => p.map(([x, y]) => `${x},${y}`).join(' ');

// Ponto de parada do pacote em cada estação; na 3 ele fica no teto da van.
const PARADA = [[CX[0], LINHA], [CX[1], LINHA], [VAN0 - 6, LINHA - TETO], [CX[3] + 18, LINHA]]; // na casa, ao lado da porta para ela aparecer abrindo

// Pacote e van para um u contínuo (0 = Pendente … 3 = Entregue).
function cena(u) {
  if (u < 2) {
    const i = Math.floor(u);
    const f = u - i;
    const [a, b] = [PARADA[i], PARADA[i + 1]];
    return { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f) - sin(PI * f) * 22, van: VAN0 };
  }
  const g = min(u - 2, 1);
  if (g < 0.75) {
    const van = lerp(VAN0, VAN1, g / 0.75);
    return { x: van - 6, y: LINHA - TETO, van };
  }
  const h = (g - 0.75) / 0.25; // pacote desce do teto até a porta
  return { x: lerp(VAN1 - 6, PARADA[3][0], h), y: lerp(LINHA - TETO, LINHA, h) - sin(PI * h) * 22, van: VAN1 };
}

// Volta para a fila: sai de onde a van parou e passa por baixo das estações até Pendente.
const P_FALHA = cena(2.5);
const VOLTA = `M ${P_FALHA.x} ${P_FALHA.y} C ${P_FALHA.x + 75} ${P_FALHA.y}, ${P_FALHA.x + 70} 405, ${P_FALHA.x - 80} 405 L ${CX[0] + 60} 405 C ${CX[0] - 110} 405, ${CX[0] - 120} ${LINHA}, ${CX[0]} ${LINHA + 2}`;

// Início de cada estação na linha do tempo, para retomar o ciclo de onde o pedido está.
const inicioParado = (segs, est) => {
  let t = 0;
  for (const g of segs) {
    if (g.k === 'parado' && g.u === est) return t;
    t += g.d;
  }
  return 0;
};

export default function Diagrama({ modo, alvo, pausado, reduzido, onEstacao, onFalhaFim, onEscolher }) {
  const tempo = useRef(0);
  const uAtual = useRef(0);
  const vanX = useRef(VAN0);
  const vista = useRef(0);
  const avisouFim = useRef(false);
  const corVista = useRef(null);
  const pacote = useRef();
  const fita = useRef();
  const van = useRef();
  const rastro = useRef();
  const volta = useRef();
  const props = useRef({});
  const [ativa, setAtiva] = useState(0);
  props.current = { modo, alvo, pausado, reduzido, onEstacao, onFalhaFim };

  // Troca de modo: recomeça a linha do tempo a partir da estação em que o pedido está.
  useEffect(() => {
    const est = Math.min(Math.round(uAtual.current), 2);
    avisouFim.current = false;
    if (modo === 'falha') tempo.current = inicioParado(FALHA, est);
    if (modo === 'auto') tempo.current = inicioParado(CICLO, Math.round(uAtual.current));
  }, [modo]);

  // Um laço só, mexendo direto nos atributos do SVG: o React só re-renderiza quando a estação muda.
  useEffect(() => {
    let id;
    let antes = performance.now();
    const quadro = (agora) => {
      const dt = Math.min((agora - antes) / 1000, 0.05);
      antes = agora;
      const { modo, alvo, pausado, reduzido, onEstacao, onFalhaFim } = props.current;
      const segue = (modo === 'auto' || modo === 'falha') && !reduzido;
      if (segue && !pausado) tempo.current += dt;

      let k = 'parado';
      let f = 0;
      let falhou = false;
      let escala = 1;
      if (segue) {
        const s = amostra(modo === 'falha' ? FALHA : CICLO, tempo.current, modo !== 'falha');
        ({ k, f } = s);
        falhou = s.falhou;
        uAtual.current = s.u;
        if (modo === 'auto' && s.i === 0) escala = Math.min(1, f * 4); // pedido novo surge em Pendente
        if (s.fim && !avisouFim.current) { avisouFim.current = true; onFalhaFim(); }
      } else {
        uAtual.current = damp(uAtual.current, alvo, 4, dt);
      }
      if (k === 'some') escala = 1 - f;

      const c = cena(uAtual.current);
      let { x, y } = c;
      if (k === 'volta') {
        const p = volta.current.getPointAtLength(f * volta.current.getTotalLength());
        ({ x, y } = p);
        vanX.current = damp(vanX.current, VAN0, 2.5, dt); // van volta vazia para a estação
      } else {
        vanX.current = c.van;
      }
      if (falhou) x += sin(agora / 25) * 1.5;
      pacote.current.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${Math.max(escala * 1.3, 0.001).toFixed(3)})`);
      van.current.setAttribute('transform', `translate(${vanX.current.toFixed(2)} ${LINHA})`);
      rastro.current.style.opacity = k === 'vai' && uAtual.current > 2 && uAtual.current < 2.75 ? 1 : 0;

      const est = k === 'volta' ? 0 : estacaoDe({ k, u: uAtual.current });
      const cor = k === 'volta' || falhou ? EXCECOES.falha.cor : ESTACOES[est].cor;
      if (cor !== corVista.current) {
        corVista.current = cor;
        fita.current.setAttribute('stroke', cor);
      }
      if (est !== vista.current) {
        vista.current = est;
        setAtiva(est);
        onEstacao(est);
      }
      id = requestAnimationFrame(quadro);
    };
    id = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(id);
  }, []);

  const entregue = ativa === 3 && modo !== 'falha';
  const cancelar = modo === 'cancelar';

  return (
    <svg
      viewBox="40 88 1100 335"
      className={`tw:block tw:h-auto tw:w-full ${reduzido || pausado ? 'cs-parado' : ''}`}
      role="img"
      aria-label="Ilustração do trajeto do aviso, da farmácia até a casa"
    >
      {/* bases */}
      {ESTACOES.map((e, i) => (
        <g key={e.id} className="tw:cursor-pointer" onClick={() => onEscolher(i)}>
          <Base cx={CX[i]} cor={e.cor} ativa={ativa === i} />
        </g>
      ))}

      {/* volta para a fila: só aparece na simulação; contorna as bases por baixo, de 3 para 1 */}
      <path
        ref={volta}
        d={VOLTA}
        fill="none"
        stroke={EXCECOES.falha.cor}
        strokeWidth="1.75"
        strokeLinecap="round"
        pathLength="1"
        strokeDasharray="1"
        markerEnd="url(#cs-seta)"
        style={{ strokeDashoffset: modo === 'falha' ? 0 : 1, opacity: modo === 'falha' ? 1 : 0, transition: 'stroke-dashoffset .9s cubic-bezier(.22,1,.36,1), opacity .3s' }}
      />
      <defs>
        <marker id="cs-seta" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M 1.5 1.5 L 7.5 5 L 1.5 8.5" fill="none" stroke={EXCECOES.falha.cor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {/* trilho: faixa contínua pelo centro das bases; o trecho da entrega é roxo */}
      <path d={`M ${CX[0]} ${LINHA} H ${CX[3]}`} stroke={LINHA_CLARA} strokeWidth="15" strokeLinecap="round" />
      <path d={`M ${CX[0]} ${LINHA} H ${CX[3]}`} stroke="#F8FAFC" strokeWidth="12" strokeLinecap="round" />
      <path d={`M ${CX[0]} ${LINHA} H ${CX[2]}`} stroke={CINZA} strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round" />
      <path d={`M ${CX[2]} ${LINHA} H ${CX[3]}`} stroke={ESTACOES[2].cor} strokeWidth="2" strokeLinecap="round" />

      {/* estações */}
      <Receita cx={CX[0]} cor={ESTACOES[0].cor} ativa={ativa === 0} />
      <Caixa cx={CX[1]} cor={ESTACOES[1].cor} ativa={ativa === 1} />
      <Casa cx={CX[3]} cor={ESTACOES[3].cor} entregue={entregue} />

      {/* van de entrega */}
      <g ref={van} transform={`translate(${VAN0} ${LINHA})`}>
        <Van cor={ESTACOES[2].cor} />
        <g ref={rastro} stroke={CINZA} strokeWidth="1.5" strokeLinecap="round" style={{ opacity: 0, transition: 'opacity .2s' }}>
          <path d="M -44 -34 H -60" />
          <path d="M -44 -24 H -68" />
          <path d="M -44 -14 H -56" />
        </g>
      </g>

      {/* o pacote */}
      <g ref={pacote} transform={`translate(${CX[0]} ${LINHA})`}>
        {modo === 'atraso' && (
          <g fill="none" stroke={EXCECOES.atraso.cor} strokeWidth="1.5">
            <ellipse cx="0" cy="-12" rx="25" ry="14" className="cs-pulso" />
            <ellipse cx="0" cy="-12" rx="25" ry="14" />
          </g>
        )}
        <g {...traco} strokeWidth="1.25">
          <polygon points={pts([-14, -21], [0, -14], [0, 0], [-14, -7])} fill="#F1F5F9" />
          <polygon points={pts([0, -14], [14, -21], [14, -7], [0, 0])} fill="#E2E8F0" />
          <polygon points={pts([0, -28], [14, -21], [0, -14], [-14, -21])} fill="#FFFFFF" />
        </g>
        <path ref={fita} d="M -7 -24.5 L 7 -17.5 M 7 -17.5 V -4" fill="none" stroke={ESTACOES[0].cor} strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* cancelamento: X onde pode cancelar, cadeado onde não pode */}
      {CX.map((cx, i) => (
        <g key={cx} transform={`translate(${cx + 80} ${CY - 26})`}>
          <g className={`cs-pop ${cancelar ? 'cs-pop--on' : ''}`}>
            <circle r="13" fill="#FFFFFF" stroke={GRAFITE} strokeWidth="1.5" />
            <g fill="none" stroke={GRAFITE} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              {i < 2 ? (
                <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" />
              ) : (
                <>
                  <rect x="-5" y="-1.5" width="10" height="7.5" rx="1.5" />
                  <path d="M -3 -1.5 V -4 a 3 3 0 0 1 6 0 V -1.5" />
                </>
              )}
            </g>
          </g>
        </g>
      ))}
    </svg>
  );
}

// Base isométrica: sombra de contato sólida, lado esquerdo mais escuro, topo claro.
function Base({ cx, cor, ativa }) {
  const losango = (dx, dy, w = W, h = HH) => pts([cx + dx, CY + dy - h], [cx + dx + w, CY + dy], [cx + dx, CY + dy + h], [cx + dx - w, CY + dy]);
  return (
    <g>
      <polygon points={losango(0, T + 7, W + 2, HH + 1)} fill={LINHA_CLARA} fillOpacity=".3" />
      <g stroke={LINHA_CLARA} strokeWidth="1" strokeLinejoin="round">
        <polygon points={pts([cx - W, CY], [cx, CY + HH], [cx, CY + HH + T], [cx - W, CY + T])} fill="#E2E8F0" />
        <polygon points={pts([cx, CY + HH], [cx + W, CY], [cx + W, CY + T], [cx, CY + HH + T])} fill="#EEF2F6" />
        <polygon points={losango(0, 0)} fill="#F8FAFC" />
      </g>
      <polygon
        points={losango(0, 0, W - 14, HH - 7)}
        fill="none"
        stroke={cor}
        strokeWidth="1.5"
        strokeLinejoin="round"
        style={{ opacity: ativa ? 1 : 0, transition: 'opacity .3s ease' }}
      />
    </g>
  );
}

// 1. Pendente: prancheta com receita (canto dobrado) e um relógio-carimbo pulsando
function Receita({ cx, cor, ativa }) {
  return (
    <g>
      <g transform={`matrix(1 0.5 0 1 ${cx - 70} ${CY - 132})`} {...traco}>
        <rect width="76" height="100" rx="6" fill="#E2E8F0" />
        <path d="M 7 14 H 57 L 69 26 V 93 H 7 Z" fill="#FFFFFF" />
        <path d="M 57 14 V 26 H 69" fill="#F1F5F9" />
        <rect x="24" y="5" width="28" height="13" rx="3.5" fill={GRAFITE} />
        <text x="14" y="42" fontSize="17" fontFamily="'EB Garamond', Georgia, serif" fill={cor} stroke="none">℞</text>
        <path d="M 31 36 H 52 M 14 52 H 58 M 14 62 H 50 M 14 72 H 56" stroke={CINZA} />
        <path d="M 14 83 H 38" stroke={cor} strokeWidth="2.5" />
      </g>
      <g transform={`translate(${cx + 50} ${CY - 54})`}>
        <circle r="24" fill="none" stroke={cor} strokeWidth="1.5" className="cs-pulso" style={{ animationDuration: ativa ? '1.8s' : '3.2s' }} />
        <circle r="24" fill="#FFFFFF" {...traco} />
        <circle r="18.5" fill="none" stroke={cor} strokeWidth="1.5" strokeDasharray="2 4.3" strokeLinecap="round" />
        <path d="M 0 0 V -9" {...traco} strokeWidth="2" className="cs-gira" style={{ animationDuration: '30s' }} />
        <path d="M 0 0 V -13" stroke={cor} strokeWidth="1.75" strokeLinecap="round" className="cs-gira" style={{ animationDuration: ativa ? '3s' : '8s' }} />
        <circle r="2.4" fill={TINTA} />
      </g>
    </g>
  );
}

// 2. Em separação: caixa de farmácia aberta recebendo um frasco e uma cartela
function Caixa({ cx, cor, ativa }) {
  const x = cx + 4;
  const y0 = CY - 62; // centro da boca
  const a = 48;
  const b = 24;
  const h = 46;
  return (
    <g {...traco}>
      {/* abas de trás */}
      <polygon points={pts([x - a, y0], [x, y0 - b], [x - 10, y0 - b - 20], [x - a - 10, y0 - 20])} fill="#F8FAFC" />
      <polygon points={pts([x, y0 - b], [x + a, y0], [x + a + 10, y0 - 20], [x + 10, y0 - b - 20])} fill="#FFFFFF" />
      {/* fundo de dentro */}
      <polygon points={pts([x, y0 - b], [x + a, y0], [x, y0 + b], [x - a, y0])} fill="#CBD5E1" />
      {/* itens entrando */}
      <g className={ativa ? 'cs-ativo' : ''}>
        <g transform={`translate(${x - 14} ${y0 + 2})`}>
          <g className="cs-cai">
            <rect x="-8" y="-34" width="16" height="30" rx="4" fill="#FFFFFF" />
            <rect x="-9" y="-42" width="18" height="9" rx="2" fill={cor} />
            <path d="M -4 -22 H 4" stroke={cor} strokeWidth="2" />
          </g>
        </g>
        <g transform={`translate(${x + 16} ${y0 + 4})`}>
          <g className="cs-cai" style={{ animationDelay: '1.3s' }}>
            <rect x="-15" y="-30" width="30" height="22" rx="3" fill="#DBEAFE" transform="rotate(-8 0 -19)" />
            <g transform="rotate(-8 0 -19)" fill="#FFFFFF" strokeWidth="1.25">
              {[-8, 0, 8].map((dx) => [-24, -14].map((dy) => <circle key={`${dx}${dy}`} cx={dx} cy={dy} r="3" />))}
            </g>
          </g>
        </g>
      </g>
      {/* faces da frente: cobrem o que entrou */}
      <polygon points={pts([x - a, y0], [x, y0 + b], [x, y0 + b + h], [x - a, y0 + h])} fill="#FFFFFF" />
      <polygon points={pts([x, y0 + b], [x + a, y0], [x + a, y0 + h], [x, y0 + b + h])} fill="#E2E8F0" />
      <g transform={`matrix(1 -0.5 0 1 ${x + a / 2} ${y0 + h / 2 + 12})`} fill={cor} stroke="none">
        <rect x="-9" y="-3" width="18" height="6" rx="1" />
        <rect x="-3" y="-9" width="6" height="18" rx="1" />
      </g>
      {/* etiqueta na face esquerda */}
      <g transform={`matrix(1 0.5 0 1 ${x - a + 10} ${y0 + 14})`}>
        <rect width="26" height="14" rx="2" fill="#F1F5F9" />
        <path d="M 5 5 H 20 M 5 9.5 H 15" stroke={CINZA} strokeWidth="1.25" />
      </g>
    </g>
  );
}

// 3. Saiu para entrega: van utilitária em perfil 3/4, formas geométricas simples
function Van({ cor }) {
  return (
    <g {...traco}>
      <ellipse cx="2" cy="1" rx="40" ry="5" fill={LINHA_CLARA} fillOpacity=".45" stroke="none" />
      {/* teto e frente (profundidade) */}
      <polygon points={pts([-38, -40], [14, -40], [22, -46], [-30, -46])} fill="#F8FAFC" />
      <polygon points={pts([14, -40], [36, -22], [44, -28], [22, -46])} fill={LINHA_CLARA} />
      <polygon points={pts([36, -22], [44, -28], [44, -12], [36, -6])} fill="#E2E8F0" />
      {/* lateral */}
      <path d="M -38 -6 V -40 H 14 L 36 -22 V -6 Z" fill="#FFFFFF" />
      <polygon points={pts([17, -36], [31, -24], [17, -24])} fill="#E2E8F0" />
      <path d="M 12 -36 V -6" />
      <rect x="-38" y="-20" width="50" height="5" fill={cor} stroke="none" />
      <path d="M -24 -31 H -6 M -15 -36 V -26" stroke={cor} strokeWidth="2.25" />
      {/* rodas */}
      {[-22, 22].map((wx) => (
        <g key={wx}>
          <circle cx={wx} cy="-5" r="7.5" fill={GRAFITE} />
          <circle cx={wx} cy="-5" r="2.5" fill="#FFFFFF" strokeWidth="1" />
        </g>
      ))}
    </g>
  );
}

// 4. Entregue: casa de duas águas; a porta abre, a janela acende e entra um selo de confirmação
function Casa({ cx, cor, entregue }) {
  const b = CY + 4; // canto da frente no chão
  const quente = entregue ? '#FCD34D' : '#FFFFFF';
  const tr = { transition: 'fill .4s ease' };
  return (
    <g {...traco}>
      {/* parede esquerda, com porta e janela */}
      <polygon points={pts([cx - 58, b - 29], [cx, b], [cx, b - 52], [cx - 58, b - 81])} fill="#FFFFFF" />
      <g transform={`matrix(1 0.5 0 1 ${cx - 58} ${b - 81})`}>
        <rect x="8" y="16" width="16" height="14" rx="1.5" fill={quente} style={tr} />
        <path d="M 16 16 V 30 M 8 23 H 24" strokeWidth="1.25" />
        <path d="M 34 52 V 30 a 7 7 0 0 1 14 0 V 52" fill={entregue ? '#FDE68A' : GRAFITE} style={tr} />
        <g className={`cs-porta ${entregue ? 'cs-porta--aberta' : ''}`}>
          <path d="M 34 52 V 30 a 7 7 0 0 1 14 0 V 52 Z" fill={LINHA_CLARA} />
          <circle cx="44" cy="42" r="1.2" fill={TINTA} stroke="none" />
        </g>
      </g>
      {/* parede direita */}
      <polygon points={pts([cx, b], [cx + 46, b - 23], [cx + 46, b - 75], [cx, b - 52])} fill="#E2E8F0" />
      <g transform={`matrix(1 -0.5 0 1 ${cx} ${b - 52})`}>
        <rect x="15" y="14" width="16" height="14" rx="1.5" fill={quente} style={tr} />
        <path d="M 23 14 V 28" strokeWidth="1.25" />
      </g>
      {/* empena e telhado */}
      <polygon points={pts([cx, b - 52], [cx + 46, b - 75], [cx + 23, b - 106])} fill="#F8FAFC" />
      <polygon points={pts([cx - 58, b - 81], [cx, b - 52], [cx + 23, b - 106], [cx - 35, b - 135])} fill={GRAFITE} />
      <path d={`M ${cx - 46} ${b - 75} L ${cx + 12} ${b - 46}`} stroke="#475569" strokeWidth="1" />
      {/* chaminé */}
      <polygon points={pts([cx - 22, b - 117], [cx - 12, b - 112], [cx - 12, b - 128], [cx - 22, b - 133])} fill="#E2E8F0" />
      {/* selo de confirmação */}
      <g transform={`translate(${cx + 58} ${b - 120})`}>
        <g className={`cs-pop ${entregue ? 'cs-pop--on' : ''}`}>
          <circle r="16" fill="#FFFFFF" stroke={cor} strokeWidth="1.5" />
          <circle r="12" fill="none" stroke={cor} strokeWidth="1" strokeDasharray="1.5 3" />
          <path d="M -5.5 0.5 L -1.5 4.5 L 6 -4" fill="none" stroke={cor} strokeWidth="2" pathLength="1" className={entregue ? 'cs-risca' : ''} />
        </g>
      </g>
    </g>
  );
}
