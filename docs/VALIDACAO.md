# Validação observada

Dados exclusivamente fictícios em todas as rodadas. Instalação reproduzível no README. A ligação requisito → regra → endpoint → caso de teste está em [RASTREABILIDADE.md](RASTREABILIDADE.md).

## Rodada atual — 04/12/2026

Ambiente: Windows, Python 3.12.10, Django 5.2.19, SQLite em arquivo, Node 24.18.0. Branch `feat/pwa-admin-ciclo`, commit `5e63a2d`.

Arquitetura verificada: regras em `care/services.py`, `care/permissions.py` e `care/models.py`; consultas por perfil em `care/selectors.py`; API JSON em `care/api.py` (rotas em `config/urls.py`); front estático em `figma/`, `paginas/` e `assets/`.

| Comando | Resultado observado |
| --- | --- |
| `.venv\Scripts\python.exe manage.py check` | `System check identified no issues (0 silenced).` |
| `.venv\Scripts\python.exe manage.py makemigrations --check --dry-run` | `No changes detected` |
| `.venv\Scripts\python.exe -m pip check` | `No broken requirements found.` |
| `.venv\Scripts\python.exe manage.py test --noinput` | **35 testes, todos OK** (`test_api.py`, `test_domain.py`, `test_rastreabilidade.py`) |
| `.venv\Scripts\python.exe manage.py test care.tests.test_rastreabilidade --noinput -v 2` | CT-01, CT-02 e CT-03 OK; esperado e obtido em [RASTREABILIDADE.md](RASTREABILIDADE.md#casos-de-teste-com-resultado-esperado-e-obtido) |
| `node scripts/test_interpreta.cjs` | `interpreta: 12 casos ok` |
| `node scripts/test_indicadores.cjs` | `indicadores: RF15 e RF16 ok` |
| `node --test ilhas/ciclo-status/dados.test.js` | 3 testes, 3 aprovados, 0 falhas |
| `git check-ignore db.sqlite3 .secret_key .venv .env` | Os quatro destinos ignorados |
| CI GitHub Actions `Django checks` (push e PR #1) | `success` |

## Evidências de aceitação

`T:` = `care/tests/test_api.py`, `D:` = `care/tests/test_domain.py`, `CT-xx` = `care/tests/test_rastreabilidade.py`.

| Área / requisito | Evidência executada | Resultado |
| --- | --- | --- |
| RN04 / RF05–RF07, RF13 · registro de falta | CT-01: familiar registra insulina para `P-0901` pela API; reenvio igual | 201 em Pendente, prioridade 7, 1 histórico; reenvio devolve `duplicada` sem gravar |
| RN06–RN07 / RF10–RF12 · transição inválida | CT-02; T: `test_rn06_rn07_ciclo_de_status`; D: `test_valid_transitions_failed_delivery_and_history`, `test_unauthorized_transitions_and_cancellations` | 400 em tentativa sem sucesso a partir de Pendente e em qualquer ação após Entregue; estado intacto |
| RN01 / RNF05 · perfil sem permissão | CT-03; T: `test_rn07_notificante_cancela_o_proprio_pendente`, `test_rf02_contas_e_rn08_prazos_so_para_o_responsavel` | 403 para familiar e ACS ao mudar status; nada gravado |
| RN01 / RF01 · login | T: `test_sem_sessao_nao_ve_dados`, `test_login_errado_e_conta_desativada` | 401 sem sessão, 400 senha errada, 403 conta desativada |
| RN02 / RF03–RF04 · paciente e convite | T: `test_rn02_rf03_cadastro_de_paciente`, `test_rf04_convite_novo_e_conta_existente` | Microárea vem da conta do ACS; iniciais validadas; convite de uso único |
| RN09 / RF13 · visibilidade | T: `test_rn09_visibilidade_por_perfil`; D: `test_isolation_and_registration_roles` | Cada perfil vê só o seu escopo |
| RN04 / RF06 · concorrência | D: `test_simultaneous_submissions`, `test_database_constraint_rejects_bypass` | Um aviso criado, o outro envio recebe o existente; índice bloqueia inserção direta |
| RN05 / RF07–RF08 · prioridade e fila | T: `test_rn05_prioridade_ignora_fralda`; D: `test_priority_weights_days_and_only_medications_count`, `test_queue_tie_oldest_first`, `test_queue_has_no_per_row_queries` | Pesos, dias, bônus de 5 medicamentos e desempate conferidos |
| Atendimento concorrente | D: `test_stale_update_rejected`, `test_simultaneous_status_updates_only_one_advances` | Um avanço aceito, o outro recusado como desatualizado |
| RN08 / RF14 · prazos | D: `test_deadlines_weekend_boundary_and_overdue`, `test_first_response_preserved_after_failed_delivery` | Sexta + 2 dias úteis = terça; atraso só em abertos |
| RN09 / RNF07 · histórico imutável | D: `test_history_immutable_even_queryset_and_sql`; T: `test_historico_nao_muda_e_api_exige_csrf` | Edição/exclusão bloqueadas por instância, QuerySet e SQL |
| RNF05 / RNF06 · CSRF e sessão | T: `test_historico_nao_muda_e_api_exige_csrf`, `test_sessao_expira_apos_30_min_parado_e_renova` | 403 sem CSRF; sessão expira após 30 min e renova |
| RF15 · indicadores | `scripts/test_indicadores.cjs` com 5 avisos fictícios (entregas em 5, 10 e 4 dias; um atrasado; um cancelado) | 90 dias: média 7,5, 50% em até 7 dias, falhas por insumo e microárea, recorrência só dos últimos 90 dias; 365 dias inclui o aviso antigo; 7 dias sem entregas dá "—", não zero |
| RF16 · exportação CSV | Mesmo script, `csvIndicadores(90)` | BOM UTF-8, linhas de indicadores e lista de avisos do período; insumo `=SOMA(1;1)` sai como `'=SOMA(1;1)` |
| Login de demonstração | T: `test_entrar_demo_so_nas_contas_ficticias`, `test_entrar_demo_desligado` | Só contas fictícias e só com `DEMO_LOGIN` ligado |

## Limitações da verificação

- **RF16 em PDF** sai pela impressão do navegador e não tem teste automatizado; conferir manualmente no painel. O cálculo do RF15 e o CSV do RF16 têm teste.
- **RF08–RF09:** a ordenação e os filtros da tela rodam no navegador. `selectors.queue` aplica as mesmas regras no servidor e está testado, mas nenhum endpoint o usa.
- Não houve inspeção visual automatizada no navegador nesta rodada: responsividade, leitor de tela, zoom de 200%, aviso de sessão e reconexão (RNF02, RNF06 no cliente, RNF08) devem ser conferidos pelo grupo.
- Não foram feitos auditoria integral WCAG/LGPD, teste de carga ou de rede 4G (RNF09) nem teste em celular real.

## Revisão de segurança delimitada

Examinados `services.py`, `permissions.py`, `selectors.py`, `api.py`, `middleware.py` e a configuração. Toda ação passa por `protegido` (sessão obrigatória) e pela verificação de perfil no serviço; as consultas limitam paciente e unidade pelo perfil antes de buscar detalhe ou duplicidade (registro fora do escopo dá 404). Horário, status, autor e unidade vêm do servidor, nunca do corpo da requisição. API com CSRF e só POST para escrita.

Limites: sem limite de tentativas de login, sem auditoria contra administrador do banco, rascunho do aviso depende do navegador. Esta revisão não é auditoria externa nem certificação.

## Histórico — rodada de 23/11/2026

A primeira rodada validou a versão inicial do MVP, com páginas geradas pelo servidor (`care/views.py`, `care/forms.py`, `care/reports.py`, `templates/`) e PDF por ReportLab (`scripts/verify_exports.py`). Esses arquivos foram removidos quando o front passou a ser estático e consumir a API JSON; o PDF hoje é gerado pela impressão do navegador. Resultado daquela rodada: 30 testes OK, migrações aplicadas, `seed_demo` idempotente, servidor local com HTTP 200 em `/entrar/`, CSV e PDF exportados. Os detalhes estão no histórico do Git deste arquivo.
