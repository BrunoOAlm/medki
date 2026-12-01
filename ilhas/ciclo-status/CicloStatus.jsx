import { useCallback, useEffect, useRef, useState } from 'react';
import Diagrama from './Diagrama.jsx';
import { ESTACOES, EXCECOES } from './dados.js';

const SIMULACOES = [
  { modo: 'falha', rotulo: 'Simular falha' },
  { modo: 'atraso', rotulo: 'Simular atraso' },
  { modo: 'cancelar', rotulo: 'Cancelamento' },
];

const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function CicloStatus() {
  const palco = useRef(null);
  const [modo, setModo] = useState('auto');
  const [alvo, setAlvo] = useState(0);
  const [estacao, setEstacao] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reduzido] = useState(reduzMovimento);

  // Fora da tela o laço automático fica parado.
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { rootMargin: '120px' });
    io.observe(palco.current);
    return () => io.disconnect();
  }, []);

  const escolher = useCallback((i) => {
    setAlvo(i);
    setModo((m) => (m === 'foco' && alvo === i ? 'auto' : 'foco'));
  }, [alvo]);

  const simular = (m) => {
    if (m === 'atraso') setAlvo(estacao); // atraso marca o pedido onde ele está
    if (m === 'cancelar') setAlvo(0);
    setModo((atual) => (atual === m ? 'auto' : m));
  };

  const voltarAoCiclo = useCallback(() => setModo('auto'), []);

  const vista = modo === 'foco' ? alvo : estacao;
  const excecao = modo === 'falha' || modo === 'atraso' || modo === 'cancelar';
  const cartao = excecao ? { ...EXCECOES[modo], rotulo: EXCECOES[modo].titulo } : { ...ESTACOES[vista], rotulo: `${vista + 1}. ${ESTACOES[vista].titulo}` };

  return (
    <div className="tw:font-sans">
      {/* barra da etapa: fora do desenho, nada cobre a ilustração */}
      <div
        aria-live={modo === 'auto' ? 'off' : 'polite'}
        className="tw:mb-3 tw:flex tw:min-h-12 tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2"
      >
        <span
          className="tw:inline-flex tw:h-8 tw:shrink-0 tw:items-center tw:gap-2 tw:rounded-full tw:px-3 tw:text-sm tw:font-semibold tw:transition-colors tw:duration-300"
          style={{ background: `${cartao.cor}14`, color: cartao.cor, boxShadow: `inset 0 0 0 1px ${cartao.cor}33` }}
        >
          <span className="tw:size-1.5 tw:rounded-full" style={{ background: cartao.cor }} />
          {cartao.rotulo}
        </span>
        <p className="tw:m-0 tw:text-[.95rem] tw:leading-snug tw:text-texto-2">
          {cartao.texto}
          {modo === 'atraso' && <strong className="tw:ml-1 tw:font-semibold tw:text-marinho">Status atual: {ESTACOES[alvo].titulo}.</strong>}
        </p>
        {modo !== 'auto' && (
          <button
            type="button"
            onClick={voltarAoCiclo}
            className="tw:ml-auto tw:inline-flex tw:h-8 tw:items-center tw:rounded-full tw:border tw:border-transparent tw:bg-transparent tw:px-1 tw:text-sm tw:font-semibold tw:text-[#0a6ff0] tw:underline tw:underline-offset-4"
          >
            Retomar o ciclo
          </button>
        )}
      </div>

      <div ref={palco} className="tw:overflow-hidden tw:rounded-2xl tw:border tw:border-slate-200/80 tw:bg-white tw:px-2 tw:py-4 tw:sm:px-6">
        <Diagrama
          modo={modo}
          alvo={alvo}
          pausado={pausado || !visivel}
          reduzido={reduzido}
          onEstacao={setEstacao}
          onFalhaFim={voltarAoCiclo}
          onEscolher={escolher}
        />
      </div>

      <div className="tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4">
        <div role="group" aria-label="Etapas do aviso" className="tw:inline-flex tw:flex-wrap tw:gap-1 tw:rounded-full tw:border tw:border-slate-200/80 tw:bg-white tw:p-1">
          {ESTACOES.map((e, i) => {
            const marcada = modo === 'foco' ? alvo === i : modo === 'auto' && estacao === i;
            return (
              <button
                key={e.id}
                type="button"
                aria-pressed={modo === 'foco' && alvo === i}
                onClick={() => escolher(i)}
                className={`tw:inline-flex tw:h-9 tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-transparent tw:pl-1.5 tw:pr-3.5 tw:text-sm tw:font-semibold tw:transition-colors tw:duration-200 ${
                  marcada ? 'tw:bg-marinho tw:text-white' : 'tw:bg-transparent tw:text-marinho tw:hover:bg-slate-100'
                }`}
              >
                <span
                  className="tw:inline-flex tw:size-6 tw:items-center tw:justify-center tw:rounded-full tw:text-[11px] tw:font-bold tw:text-white"
                  style={{ background: e.cor }}
                >
                  {i + 1}
                </span>
                {e.titulo}
              </button>
            );
          })}
        </div>

        <div role="group" aria-label="Simulações" className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {SIMULACOES.map((s) => (
            <button
              key={s.modo}
              type="button"
              aria-pressed={modo === s.modo}
              onClick={() => simular(s.modo)}
              className={`tw:inline-flex tw:h-11 tw:items-center tw:gap-2 tw:rounded-full tw:border tw:px-4 tw:text-sm tw:font-medium tw:transition-colors tw:duration-200 ${
                modo === s.modo ? 'tw:border-marinho tw:bg-slate-100 tw:text-marinho' : 'tw:border-slate-200/80 tw:bg-white tw:text-texto-2 tw:hover:text-marinho'
              }`}
            >
              <span className="tw:size-2 tw:rounded-full" style={{ background: EXCECOES[s.modo].cor }} />
              {s.rotulo}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPausado((p) => !p)}
            aria-label={pausado ? 'Retomar animação' : 'Pausar animação'}
            aria-pressed={pausado}
            className="tw:inline-flex tw:size-11 tw:items-center tw:justify-center tw:rounded-full tw:border tw:border-slate-200/80 tw:bg-white tw:text-marinho tw:transition-colors tw:hover:bg-slate-100"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              {pausado ? <path d="M8 5.5v13l10.5-6.5z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Texto completo para leitores de tela. */}
      <div className="tw:sr-only">
        <ol>
          {ESTACOES.map((e) => <li key={e.id}>{e.titulo}: {e.texto}</li>)}
        </ol>
        <ul>
          {Object.values(EXCECOES).map((e) => <li key={e.titulo}>{e.titulo}: {e.texto}</li>)}
        </ul>
      </div>
    </div>
  );
}
