# MedKi · RemédioEmCasa-Alerta

Monitor simplificado de continuidade do fornecimento de medicamentos em domicílio.

Familiares, cuidadores e Agentes Comunitários de Saúde avisam quando um medicamento ou insumo de uso contínuo deixou de chegar à casa de um idoso acamado. A farmácia da unidade recebe esses avisos numa fila ordenada por prioridade e atualiza o atendimento com um clique.

**Site:** https://medki-faeterj.vercel.app
**Painel:** https://medki-faeterj.vercel.app/paginas/entrar.html

> Protótipo acadêmico (MVP). Todos os dados são fictícios.

---

## O problema

Idosos acamados dependem da entrega domiciliar de medicamentos e insumos de uso contínuo, como insulina, anti-hipertensivos e fraldas geriátricas. Eles não conseguem ir à unidade buscar o que falta.

Quando a entrega falha, o problema costuma aparecer tarde:

- a família ou o cuidador não tem um canal direto com a farmácia da unidade e depende de telefone, recado pelo ACS ou ida presencial;
- a farmácia recebe pedidos soltos, sem registro, e não sabe qual caso é mais urgente;
- não há como acompanhar se o pedido foi visto, separado ou entregue;
- a unidade não tem números para saber quanto tempo as entregas levam, quais insumos mais faltam e quais pacientes ficam sem medicamento com frequência.

O resultado é a interrupção do tratamento. Para um paciente que usa insulina ou anti-hipertensivo, alguns dias sem o medicamento já trazem risco.

## O que o protótipo resolve

| Dor | Como o MedKi trata |
| --- | --- |
| Falta de canal para avisar | Familiar, cuidador ou ACS registra a falta pelo navegador em até três telas: paciente, insumo e data. |
| Pedidos sem ordem | A farmácia vê uma fila única ordenada por pontuação de prioridade, calculada pelo sistema. |
| Ninguém sabe o andamento | Cada aviso tem status (Pendente, Em separação, Saiu para entrega, Entregue) e histórico com data, hora e responsável. |
| Pedido repetido para a mesma falta | O sistema bloqueia um segundo aviso aberto para o mesmo paciente e insumo e mostra o que já existe. |
| Demora sem cobrança | Prazos de resposta e de entrega; quem passa do prazo recebe a marcação "Em atraso". |
| Falta de dados para gestão | Indicadores de tempo médio de entrega, entregas em até 7 dias, falhas por insumo e microárea e recorrência por paciente, com exportação em CSV e PDF. |
| Exposição de dados do paciente | O sistema guarda apenas código e iniciais. Não registra nome completo, CPF, endereço ou diagnóstico (LGPD). |

## Quem usa

| Perfil | O que faz |
| --- | --- |
| **Notificante** (familiar ou cuidador) | Registra a falta dos pacientes aos quais foi vinculado, acompanha o status e pode cancelar o próprio aviso enquanto estiver Pendente. |
| **ACS** (Agente Comunitário de Saúde) | Cadastra os pacientes da sua microárea, convida familiares por link, registra faltas e acompanha os avisos da microárea. |
| **Farmácia** (farmacêutico ou atendente) | Atende a fila por prioridade, muda o status, registra entrega sem sucesso, cancela com motivo e consulta os indicadores. O farmacêutico responsável também cadastra as contas de ACS e Farmácia e ajusta os prazos. |

Cada usuário tem um único perfil. O que aparece na tela depende dele.

## Como funciona

**1. Registro da falta.** O aviso informa paciente, insumo, categoria (insulina, anti-hipertensivo, fralda geriátrica ou outro), data em que acabou ou deixou de ser entregue e uma observação opcional. Antes de enviar, a pessoa revisa os dados.

**2. Prioridade.** A pontuação de cada aviso é:

```
peso do insumo  +  1 ponto por dia sem o insumo  +  2 pontos se o paciente usa 5 ou mais medicamentos contínuos
  insulina = 5
  anti-hipertensivo = 3
  fralda geriátrica = 2
  outros = 1
```

Em caso de empate, o aviso mais antigo vem primeiro. A pontuação é recalculada todo dia.

**3. Atendimento.** A farmácia avança o status com um clique:

```
Pendente  →  Em separação  →  Saiu para entrega  →  Entregue
    ↑                               │
    └──── entrega sem sucesso ──────┘
```

A farmácia pode cancelar avisos Pendentes ou Em separação, sempre com motivo. Entregue e Cancelada são finais. Se faltar de novo, abre-se um novo aviso.

**4. Prazos.** Primeira resposta em até 2 dias úteis e entrega em até 7 dias corridos. Os prazos podem ser ajustados pela unidade.

**5. Histórico.** Toda mudança de status fica registrada com data e hora do servidor e o usuário que fez a mudança. Esses registros não podem ser alterados nem apagados.

## Demonstração

Na [página de entrar](https://medki-faeterj.vercel.app/paginas/entrar.html), os botões abaixo de "Demonstração com dados fictícios" entram direto em uma conta de cada perfil, sem senha:

| Botão | Conta | Sugestão de roteiro |
| --- | --- | --- |
| Farmácia | Paula, farmacêutica responsável | Ver a fila, abrir um aviso e avançar o status; consultar Indicadores e exportar CSV; ver Contas e Prazos. |
| Agente de Saúde | Joana, ACS da microárea 01 | Cadastrar um paciente, gerar convite para um familiar, registrar uma falta. |
| Familiar | Ana, familiar | Registrar uma falta, ver o status e o histórico dos avisos. |

Os botões só aparecem quando a variável `MEDKI_DEMO_LOGIN=1` está ligada. Qualquer pessoa com o link pode alterar os dados de demonstração.

O painel também pode ser instalado como aplicativo (PWA): "Instalar app" no Android e no computador, ou "Adicionar à Tela de Início" no iPhone, pelo Safari.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Backend | Python 3.12, Django 5.2 LTS. Regras de negócio em `care/services.py`, consultas por perfil em `care/selectors.py` e API JSON em `care/api.py`. |
| Banco de dados | PostgreSQL no Neon em produção; SQLite no desenvolvimento local. Gatilhos no banco impedem editar ou apagar o histórico. |
| Frontend | HTML, CSS e JavaScript sem framework. O painel é uma SPA em `assets/js/app.js`, e o diagrama do ciclo de status é uma ilha React 19 compilada com Vite 7 e Tailwind CSS 4. |
| Aplicativo | PWA com `manifest.json` e service worker que guarda só os arquivos do app. Os dados da API nunca ficam em cache. |
| Hospedagem | Vercel: arquivos estáticos e Django como função Python (`api/index.py`). Cada push na `main` publica uma nova versão. |
| Segurança | Senhas com hash (PBKDF2), sessão com cookie HttpOnly, proteção CSRF, HTTPS obrigatório e HSTS em produção, sessão encerrada após 30 minutos sem uso. |

## Estrutura

```
care/            regras, modelos, API e testes do backend
config/          configuração do Django e rotas
api/index.py     entrada da função Python na Vercel
figma/           página inicial do site
paginas/         páginas do site, tela de entrar e painel (app.html)
assets/          CSS, JavaScript, imagens e fontes
ilhas/           código-fonte da ilha React (compilado para assets/ilha/)
docs/            requisitos consultados, diagramas, rastreabilidade e registro de validação
```

## Rodar localmente

Requer Python 3.12 ou mais recente e Node.js (para compilar a ilha React).

Windows (PowerShell):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.lock
npm install
npm run build
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Linux / macOS:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
npm install
npm run build
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

Abra http://127.0.0.1:8000/. No Windows, `abrir-site.bat` faz os passos do Django e abre o navegador.

O painel precisa da API no mesmo endereço por causa da sessão e do CSRF. Por isso não funciona aberto direto do disco.

O `seed_demo` cria uma unidade fictícia, duas microáreas, o catálogo de insumos, seis pacientes, os vínculos e 90 dias de avisos para os indicadores. Ele pode ser rodado mais de uma vez sem sobrescrever nada. A senha das contas é gerada aleatoriamente e aparece só no terminal; para escolher uma, defina `MEDKI_DEMO_PASSWORD` antes do primeiro seed.

| E-mail | Perfil | Acesso |
| --- | --- | --- |
| `paula@unidade.exemplo` | Farmácia responsável | Unidade, contas e prazos |
| `rafael@unidade.exemplo` | Farmácia | Unidade |
| `joana@unidade.exemplo` | ACS | Microárea 01 |
| `marcos@unidade.exemplo` | ACS | Microárea 02 |
| `ana@familia.exemplo` | Notificante | P-0142 e P-0157 |
| `carlos@familia.exemplo` | Notificante | P-0203 e P-0219 |

## Testes

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe manage.py test --noinput -v 2
node scripts/test_interpreta.cjs
node scripts/test_indicadores.cjs
node --test ilhas/ciclo-status/dados.test.js
```

Os testes do Django usam um banco separado e cobrem permissões por perfil, isolamento de unidade, microárea e vínculo, convites, duplicidade com envios simultâneos, cálculo e desempate da prioridade, transições de status, histórico imutável, prazos, expiração da sessão e login de demonstração. O registro das verificações está em [docs/VALIDACAO.md](docs/VALIDACAO.md). A ligação de cada requisito prioritário à regra, ao endpoint e ao caso de teste, com os cenários CT-01 a CT-03 (resultado esperado e obtido), está em [docs/RASTREABILIDADE.md](docs/RASTREABILIDADE.md).

## Publicar (Vercel + Neon)

1. **Neon:** crie um projeto e copie a connection string (`postgresql://...?sslmode=require`).
2. **Banco:** da sua máquina, uma vez e a cada migração nova:
   ```bash
   DATABASE_URL="postgresql://..." .venv/Scripts/python manage.py migrate
   DATABASE_URL="postgresql://..." .venv/Scripts/python manage.py seed_demo   # só na primeira vez
   ```
3. **Vercel:** importe o repositório com o preset *Other* e defina as variáveis:

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | connection string do Neon |
   | `MEDKI_DEBUG` | `0` |
   | `MEDKI_SECRET_KEY` | saída de `python -c "import secrets; print(secrets.token_urlsafe(50))"` |
   | `MEDKI_ALLOWED_HOSTS` | domínio do projeto, por exemplo `medki-faeterj.vercel.app` |
   | `MEDKI_DEMO_LOGIN` | `1` para mostrar os botões de demonstração; remova para desligar |

4. **Deploy:** cada push na `main` publica sozinho.

No plano gratuito, o Neon pausa o banco quando ninguém usa e volta no primeiro acesso, sem perder dados.

Nunca coloque no Git o `.env`, o `.secret_key`, o banco ou senhas.

## Decisões de implementação

As regras RN01–RN09 e os requisitos RF01–RF16 e RNF01–RNF09 foram lidos no documento do projeto em 23/11/2026 ([texto consultado](docs/REQUISITOS_CONSULTADOS.md), [diagramas](docs/DIAGRAMAS.md)). Onde o documento não define algo, a escolha feita está abaixo.

- **Perfis.** "Responsável" é um atributo da Farmácia, não um quarto perfil. O responsável inicial vem do `seed_demo`. A tela não permite tirar a responsabilidade da própria conta, para a unidade não ficar sem gestor.
- **Paciente.** Guarda código, iniciais, microárea e itens de uso contínuo. O código é único por microárea. A lista de itens pode ficar vazia.
- **Catálogo.** Os insumos pertencem ao catálogo da unidade. O nome é normalizado (Unicode NFKC, maiúsculas e espaços) para evitar duplicatas. Ser ou não medicamento é independente da categoria: fralda não conta como medicamento; um item "Outro" pode contar.
- **Prioridade.** Calculada no momento da consulta, com a data do servidor. Assim não depende de rotina agendada à meia-noite.
- **Duplicidade.** Índice único parcial em `(paciente, insumo)` só para avisos abertos, gravado na mesma transação do histórico. Um segundo envio simultâneo recebe o aviso já existente.
- **Cliques desatualizados.** A mudança de status envia o status esperado; se outra pessoa já mudou o aviso, a ação é recusada.
- **Prazos (decisão provisória).** Dias úteis são de segunda a sexta, sem feriados, porque o documento não traz calendário. A contagem começa no dia seguinte à abertura e mantém o horário: sexta às 10h + 2 dias úteis = terça às 10h. Prazos alterados valem só para avisos novos.
- **Primeira resposta.** É a primeira vez que a farmácia tira o aviso de Pendente, inclusive cancelando. Cancelamento pelo próprio familiar não conta. Uma entrega sem sucesso não reinicia o prazo.
- **Indicadores.** O período seleciona os avisos abertos entre as datas. Média e percentual usam só as entregas desse grupo; sem entregas, o valor aparece como "—". O percentual em até 7 dias é fixo, mesmo se a unidade mudar o prazo. A recorrência conta os avisos por paciente nos últimos 90 dias.
- **Exportação.** O CSV traz os indicadores do período seguidos da lista de avisos, em UTF-8. Células que começam com `=`, `+`, `-` ou `@` são neutralizadas para a planilha não executar fórmulas. O PDF é gerado pela impressão do navegador.
- **Convites.** Link com código aleatório, uso único e validade de 7 dias. Nenhum e-mail é enviado; o ACS copia o link (o RF04 aceita "e-mail ou link"). E-mails de profissionais não podem virar notificantes por convite.
- **Sessão.** O servidor encerra após 30 minutos sem uso. O painel avisa quando faltam 2 minutos e permite continuar. Cliques e teclas renovam a sessão no máximo a cada 15 segundos.
- **Conexão instável.** O rascunho do aviso fica no navegador, por usuário. Se a conexão cair no envio, ele é enviado quando a internet voltar. O rascunho é apagado depois do registro.

## Situação dos requisitos

| Requisito | Situação |
| --- | --- |
| RN01 / RF01–RF02 · perfis, login e contas | Atendido |
| RN02–RN03 / RF03–RF04 · paciente, dados mínimos, convite | Atendido (convite por link) |
| RN04 / RF05–RF06 · registro e bloqueio de duplicidade | Atendido |
| RN05 / RF07–RF09 · prioridade, fila e filtros | Atendido |
| RN06–RN07 / RF10–RF12 · status, entrega sem sucesso, cancelamento | Atendido |
| RN08 / RF14 · prazos e "Em atraso" | Atendido, com a decisão provisória de calendário |
| RN09 / RF13 · histórico e visibilidade | Atendido |
| RF15–RF16 · indicadores e exportação | Atendido |
| RNF01 · navegador, responsivo | Atendido; publicado com HTTPS |
| RNF02 · acessibilidade WCAG 2.2 AA | Parcial: falta auditoria completa, com leitor de tela e zoom de 200% |
| RNF03 · até três telas | Atendido; falta teste com usuários |
| RNF04 · privacidade | Parcial: dados mínimos e política publicada; uso real exige política institucional de retenção e canal do titular |
| RNF05 · segurança | Atendido; sem limite de tentativas de login nesta versão |
| RNF06 · sessão de 30 minutos | Atendido |
| RNF07 · rastreabilidade | Atendido |
| RNF08 · conexão instável | Atendido; falta ensaio de queda de conexão em celular |
| RNF09 · 3 segundos em 4G | Não medido |

## Sobre o projeto

- **Projeto (MVP):** RemédioEmCasa-Alerta: Monitor Simplificado de Continuidade de Fornecimento de Fármacos em Domicílio
- **Artigo:** Idosos Vulneráveis e Continuidade Terapêutica: O Uso de Tecnologias Leves no Monitoramento da Farmácia Básica
- **Revista indicada:** Revista Saúde Coletiva (políticas farmacêuticas, assistência ao idoso e atenção básica)

Este é um protótipo acadêmico, não um sistema de saúde em operação. Use apenas dados fictícios.
