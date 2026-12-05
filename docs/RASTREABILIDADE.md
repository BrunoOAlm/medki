# Rastreabilidade: requisito → regra → código → endpoint → teste

Fonte dos requisitos: [REQUISITOS_CONSULTADOS.md](REQUISITOS_CONSULTADOS.md) (RN01–RN09, RF01–RF16, RNF01–RNF09).

**Requisitos prioritários.** São os que o servidor garante no fluxo principal do BPMN (registrar, priorizar, atender, acompanhar): RF01–RF14, RNF05 e RNF07. RF15–RF16 também estão na matriz, mas são calculados no navegador sobre os dados que a API devolve (ver [Lacunas](#lacunas)).

Camadas do backend, como no README:

- **Regras:** `care/services.py` (escrita), `care/permissions.py` (perfil), `care/models.py` (invariantes do banco).
- **Consultas por perfil:** `care/selectors.py` (`patients_for`, `notifications_for`, `queue`).
- **API:** `care/api.py`, rotas em `config/urls.py`, todas sob `/api/`. O decorador `protegido` converte os erros de domínio: `PermissionDenied` → 403, `ValidationError` → 400, registro fora do escopo → 404, sem sessão → 401.

## Matriz

Testes: `T:` = `care/tests/test_api.py`, `D:` = `care/tests/test_domain.py`, `CT-xx` = `care/tests/test_rastreabilidade.py`, `JS:` = `scripts/test_indicadores.cjs`.

| Requisito | Regra | Onde a regra é aplicada | Endpoint | Casos de teste |
| --- | --- | --- | --- | --- |
| RF01 Autenticação | RN01 | `api.entrar`, `api.protegido`, `permissions.require_role` | `POST /api/entrar`, `GET /api/estado` | T: `test_sem_sessao_nao_ve_dados`, `test_login_errado_e_conta_desativada`; CT-03 |
| RF02 Contas da unidade | RN01 | `api.contas`, `api.conta_alternar` (só o responsável da Farmácia) | `POST /api/contas`, `/api/contas/<id>`, `/api/contas/<id>/alternar` | T: `test_rf02_contas_e_rn08_prazos_so_para_o_responsavel` |
| RF03 Cadastrar paciente | RN02, RN03 | `api.pacientes` com `require_role(ACS)`; microárea vem da conta | `POST /api/pacientes` | T: `test_rn02_rf03_cadastro_de_paciente` |
| RF04 Vincular notificante | RN02 | `api.convites`, `api.convite_aceitar`, modelo `Invitation` | `POST /api/convites`, `/api/convites/aceitar` | T: `test_rf04_convite_novo_e_conta_existente`; D: `test_multi_patient_multi_notifier` |
| RF05 Registrar falta | RN02, RN04 | `services.register` (perfil, vínculo, insumo da unidade, data não futura) | `POST /api/avisos` | **CT-01**; T: `test_notificante_sem_vinculo_e_data_futura`; D: `test_isolation_and_registration_roles`, `test_future_date_foreign_supply_and_inactive_rejected` |
| RF06 Bloquear duplicidade | RN04 | `services.register` + índice único parcial `one_open_notification` | `POST /api/avisos` (200 `duplicada`) | **CT-01**; T: `test_rn04_rf06_duplicidade_e_categoria_do_catalogo`; D: `test_duplicate_returns_existing_and_final_allows_new`, `test_database_constraint_rejects_bypass`, `test_simultaneous_submissions` |
| RF07 Calcular prioridade | RN05 | `Notification.priority`, `api.aviso_json` (campo `prioridade`) | `GET /api/estado` | **CT-01**; T: `test_rn05_prioridade_ignora_fralda`; D: `test_priority_weights_days_and_only_medications_count` |
| RF08 Fila de prioridade | RN05 | `selectors.queue` (servidor); ordenação exibida por `fila()` em `assets/js/dados.js` | `GET /api/estado` | D: `test_queue_tie_oldest_first`, `test_queue_has_no_per_row_queries` |
| RF09 Filtrar a fila | RN05, RN08 | `selectors.queue` (servidor); filtros da tela em `assets/js/app.js` | `GET /api/estado` | Só `selectors.queue` coberto, sem teste HTTP |
| RF10 Atualizar status | RN06 | `services.transition` (`advance`, só Farmácia, estado esperado) | `POST /api/avisos/<id>/status` `acao=avancar` | **CT-02**, **CT-03**; T: `test_rn06_rn07_ciclo_de_status`; D: `test_valid_transitions_failed_delivery_and_history`, `test_stale_update_rejected`, `test_simultaneous_status_updates_only_one_advances` |
| RF11 Tentativa sem sucesso | RN06 | `services.transition` (`failed`, só de Saiu para entrega, motivo obrigatório) | `POST /api/avisos/<id>/status` `acao=sem_sucesso` | **CT-02**; T: `test_rn06_rn07_ciclo_de_status`; D: `test_first_response_preserved_after_failed_delivery` |
| RF12 Cancelar | RN07 | `services.transition` (`cancel`: Farmácia em Pendente/Em separação com motivo; notificante autor só em Pendente) | `POST /api/avisos/<id>/status` `acao=cancelar` | **CT-02**, **CT-03**; T: `test_rn07_notificante_cancela_o_proprio_pendente`; D: `test_unauthorized_transitions_and_cancellations`, `test_notifier_only_cancels_own_pending` |
| RF13 Acompanhar | RN09 | `selectors.notifications_for`, `History` | `GET /api/estado` (`historico`) | **CT-01**; T: `test_rn09_visibilidade_por_perfil`; D: `test_isolation_and_registration_roles` |
| RF14 Marcar atraso | RN08 | `services.deadline`, `Notification.overdue`; prazos da unidade em `api.prazos` | `GET /api/estado` (`atraso`), `POST /api/prazos` | D: `test_deadlines_weekend_boundary_and_overdue`; T: `test_rf02_contas_e_rn08_prazos_so_para_o_responsavel` |
| RF15 Painel de indicadores | RN08 (prazo de 7 dias), RN09 (só a unidade da Farmácia) | `indicadores()` em `assets/js/dados.js`, sobre os avisos que `selectors.notifications_for` libera | `GET /api/estado` | JS: média, percentual em até 7 dias, falhas por insumo e microárea, recorrência em 90 dias, período sem entregas |
| RF16 Exportar relatório | — | `csvIndicadores()` em `assets/js/dados.js` (CSV); PDF pela impressão do navegador | `GET /api/estado` | JS: linhas do CSV, BOM UTF-8, fórmula neutralizada; PDF sem teste automatizado |
| RNF05 Controle de acesso | RN01, RN09 | `require_role`, seletores por perfil, CSRF | todos | **CT-03**; T: `test_historico_nao_muda_e_api_exige_csrf` |
| RNF07 Histórico imutável | RN09 | `History.save/delete`, gatilhos da migração `0002_history_immutable` | — | D: `test_history_immutable_even_queryset_and_sql`; T: `test_historico_nao_muda_e_api_exige_csrf` |

## Casos de teste com resultado esperado e obtido

Dados fictícios, criados pelo próprio teste num banco descartável: unidade "UBS Fictícia Jardim das Flores", microárea 07, Farmácia `lia.farmacia@ficticio.exemplo`, ACS `beto.acs@ficticio.exemplo`, familiar `rosa.familia@ficticio.exemplo` vinculada ao paciente `P-0901` (iniciais `T. M.`), insumo "Insulina NPH 100 UI/mL" (categoria insulina). Nenhum dado real.

Execução: 04/12/2026, Windows, Python 3.12.10, Django 5.2.19, SQLite.

```powershell
.\.venv\Scripts\python.exe manage.py test care.tests.test_rastreabilidade --noinput -v 2
```

Saída: `Ran 3 tests ... OK`. A suíte inteira (`manage.py test`) rodou 35 testes, todos OK.

### CT-01 · Registro de falta de medicamento

Rastreia RN02, RN04, RN05, RN09 · RF05, RF06, RF07, RF13 · `POST /api/avisos`.

Pré-condição: Rosa logada; P-0901 vinculado a ela; nenhum aviso aberto.

| Passo | Entrada | Resultado esperado | Resultado obtido |
| --- | --- | --- | --- |
| 1 | `POST /api/avisos` `{pacienteId: "P-0901", insumo: "Insulina NPH 100 UI/mL", categoria: "insulina", dataFalta: hoje − 2 dias, observacao: "Acabou no fim de semana."}` | HTTP 201 com `{ok: "N-…"}` | HTTP 201, `{ok: "N-1001"}` |
| 2 | `GET /api/estado` | Aviso em `Pendente`, categoria `insulina`, autor Rosa, prioridade 5 (insulina) + 2 (dias) + 0 (1 medicamento, sem bônus) = 7, histórico com 1 entrada `Pendente` | Igual ao esperado: `prioridade = {total: 7, peso: 5, dias: 2, extra: 0}`, histórico `["Pendente"]` |
| 3 | Mesmo `POST` de novo | HTTP 200 com `{duplicada: <mesmo id>}`; nada gravado | HTTP 200, `{duplicada: "N-1001"}`; 1 aviso e 1 histórico no banco |

Situação: **aprovado**.

### CT-02 · Transição inválida de status

Rastreia RN06, RN07 · RF10, RF11, RF12 · `POST /api/avisos/<id>/status`.

Pré-condição: aviso de CT-01 em `Pendente`; Lia (Farmácia) logada.

| Passo | Entrada | Resultado esperado | Resultado obtido |
| --- | --- | --- | --- |
| 1 | `acao: "sem_sucesso"`, `motivo: "Ninguém em casa."` com o aviso em Pendente | HTTP 400 `Transição não permitida.`; status, primeira resposta e histórico intactos | HTTP 400 `{erro: "Transição não permitida."}`; status `pending`, `first_response_at` vazio, 1 entrada no histórico |
| 2 | `acao: "avancar"` três vezes | Pendente → Em separação → Saiu para entrega → Entregue | HTTP 200 nas três; status `delivered` |
| 3 | `acao: "avancar"` com o aviso Entregue | HTTP 400 `Notificações finalizadas não podem ser alteradas.` | HTTP 400 com essa mensagem |
| 4 | `acao: "cancelar"`, `motivo: "Engano."` com o aviso Entregue | HTTP 400, mesma mensagem; aviso não reabre | HTTP 400 com essa mensagem; status `delivered`, 4 entradas no histórico (abertura + 3 avanços) |

Situação: **aprovado**.

### CT-03 · Ação de perfil sem permissão

Rastreia RN01, RN06, RN07 · RF01, RF10, RF12, RNF05 · `POST /api/avisos/<id>/status`.

Pré-condição: aviso de CT-01 em `Pendente`.

| Passo | Perfil | Entrada | Resultado esperado | Resultado obtido |
| --- | --- | --- | --- | --- |
| 1 | Notificante (Rosa, autora) | `acao: "avancar"` | HTTP 403: só a Farmácia muda o status (RN06) | HTTP 403 `{erro: "Você não tem permissão para esta ação."}` |
| 2 | ACS (Beto, da microárea do paciente) | `acao: "avancar"` | HTTP 403 | HTTP 403, mesma mensagem |
| 3 | ACS (Beto) | `acao: "cancelar"`, `motivo: "Teste."` | HTTP 403: ACS não cancela (RN07) | HTTP 403, mesma mensagem |
| 4 | — | Conferência no banco | Aviso continua Pendente, sem primeira resposta, sem histórico novo | status `pending`, `first_response_at` vazio, 1 entrada no histórico |

Situação: **aprovado**.

## Lacunas

- **RF15–RF16 (indicadores e exportação).** Calculados no navegador (`assets/js/dados.js`) a partir de `GET /api/estado`, sem endpoint próprio. O cálculo e o CSV têm teste (`scripts/test_indicadores.cjs`); o PDF sai pela impressão do navegador e é conferido manualmente.
- **RF08–RF09 pela API.** A ordenação e os filtros mostrados na tela rodam em `assets/js/dados.js`. `selectors.queue` aplica as mesmas regras no servidor e está testado, mas não é chamado por nenhum endpoint.
- Os RNF de interface (RNF02, RNF03, RNF08, RNF09) não têm caso de teste automatizado; a situação está no README.
