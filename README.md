# EEVEE / CEFET Code Lab

Plataforma para criacao, execucao e avaliacao de atividades de programacao. O sistema permite que professores criem tarefas e templates de testes, que estudantes escrevam/submetam codigo pelo navegador, e que a plataforma execute validacoes em workers isolados dentro de um cluster Kubernetes.

## Diagrama C4

![Diagrama C4 do EEVEE / CEFET Code Lab](./c4-view-codelab.png)

## Visao Geral

Este repositorio agrupa varios projetos que trabalham juntos:

- `CEFETCodeLab-Web`: aplicacao web em Next.js usada por estudantes, professores e administradores.
- `CEFETCodeLab-SchedulerApi`: API principal em NestJS. Controla usuarios, turmas, atividades, templates, tentativas, agendamento de execucoes, workers, upload/sync de arquivos e integracoes.
- `CEFETCodeLab-Node`: imagens base dos workers que executam codigo e testes em ambientes isolados.
- `filestash`: biblioteca TypeScript local para armazenamento de arquivos no navegador.
- `CEFETCodeLab-Infrastructure`: configuracoes de infraestrutura, incluindo Helm charts para banco e instrucoes de Minikube.

Apesar de estarem na mesma pasta, os projetos possuem seus proprios `package.json`, locks, scripts e dependencias.

## Arquitetura

O fluxo principal e:

1. O usuario acessa o `CEFETCodeLab-Web`.
2. O frontend chama a API NestJS (`CEFETCodeLab-SchedulerApi`).
3. A API salva dados de dominio no Postgres.
4. Submissoes de codigo sao registradas como tentativas.
5. A API pode publicar mensagens no Kafka para processamento assincrono.
6. O scheduler consome a mensagem, cria um worker Kubernetes e espera o resultado.
7. O worker executa o codigo do usuario contra os testes da atividade.
8. O resultado volta para a API e e salvo como tentativa, nota, status e relatorio.

Componentes principais:

- Web client: interface de autenticacao, administracao, atividades, editor Monaco e workspace.
- Scheduler/API: modulo NestJS com controllers, services, guards, DTOs e entidades TypeORM.
- Database: Postgres usado por usuarios, turmas, atividades, templates, tentativas e arquivos.
- Queue: Kafka usado para processamento assincrono.
- Workers: jobs Kubernetes efemeros baseados em imagens Node/NestJS.
- File stash local: armazenamento client-side usado para preservar edicoes no navegador.
- File saver remoto: modulo que registra uploads e sincroniza arquivos com repositorio GitHub.

## Estrutura

```text
.
|-- CEFETCodeLab-Web/
|   |-- src/app/                 # Rotas Next.js App Router
|   |-- src/components/          # Componentes de UI e workspace
|   |-- src/hooks/               # Hooks de dados/autenticacao/workspace
|   |-- src/app/integration/     # Clients de integracao com API e filestash
|   `-- package.json
|
|-- CEFETCodeLab-SchedulerApi/
|   |-- src/auth/                # Login, JWT e guards
|   |-- src/user/                # Usuarios
|   |-- src/class/               # Turmas
|   |-- src/assignment/          # Atividades
|   |-- src/template/            # Templates de testes
|   |-- src/attempt/             # Tentativas e resultados
|   |-- src/scheduling/          # Agendamento e processamento de execucoes
|   |-- src/worker/              # Criacao de workers
|   |-- src/kubernetes/          # Integracao com Kubernetes
|   |-- src/kafka/               # Producer/consumer Kafka
|   |-- src/file-saver/          # Upload e sync de arquivos
|   `-- package.json
|
|-- CEFETCodeLab-Node/
|   |-- node/                    # Worker Node default
|   `-- nest.js/                 # Worker NestJS
|
|-- filestash/                   # Biblioteca local de armazenamento
|-- CEFETCodeLab-Infrastructure/ # Helm charts e infra local
`-- c4-view-codelab.png
```

## Stack

Frontend:

- Next.js 15
- React 19
- TypeScript
- Tailwind CSS
- Radix UI / shadcn-style components
- Monaco Editor
- TanStack React Query
- Axios

Backend:

- NestJS 11
- TypeORM
- PostgreSQL
- JWT / Passport
- KafkaJS
- Kubernetes client
- Swagger

Workers e infraestrutura:

- Docker
- Kubernetes / Minikube
- Helm
- Kafka
- Postgres

## Como Rodar Localmente

### 1. Instalar dependencias

Cada projeto precisa instalar suas dependencias separadamente.

```bash
cd CEFETCodeLab-SchedulerApi
npm install

cd ../CEFETCodeLab-Web
npm install

cd ../filestash
pnpm install
```

Instale tambem as dependencias dos workers se for desenvolver neles:

```bash
cd CEFETCodeLab-Node/node
npm install

cd ../nest.js
npm install
```

### 2. Configurar API

Crie um arquivo `.env` em `CEFETCodeLab-SchedulerApi` com base em `.env.example`.

Exemplo:

```env
ENV=local
PORT=3010

JWT_SECRET=replace-with-a-secret

PG_TYPE=postgres
PG_HOST=localhost
PG_PORT=5432
PG_USERNAME=postgres
PG_PASSWORD=code-lab
PG_DATABASE=postgres

KAFKA_BROKER=localhost:9092
```

Para funcionalidades de sync com GitHub, tambem podem ser necessarias:

```env
GITHUB_TOKEN=
GITHUB_REPO_OWNER=
GITHUB_REPO_NAME=
```

### 3. Subir banco local

```bash
docker run --name code-lab-db -e POSTGRES_PASSWORD=code-lab -d -p 5432:5432 postgres
```

### 4. Subir Kafka local

Existe um `docker-compose.yml` em `CEFETCodeLab-SchedulerApi`.

```bash
cd CEFETCodeLab-SchedulerApi
docker compose up -d
```

### 5. Rodar a API

```bash
cd CEFETCodeLab-SchedulerApi
npm run start:dev
```

Por padrao, a API usa versionamento por URI e roda em:

```text
http://localhost:3010/v1
```

Swagger:

```text
http://localhost:3010/api
```

### 6. Rodar o frontend

```bash
cd CEFETCodeLab-Web
npm run dev
```

Frontend:

```text
http://localhost:3000
```

No estado atual, a URL da API esta fixa em `CEFETCodeLab-Web/next.config.ts`:

```ts
NEXT_PUBLIC_API_URL: 'http://localhost:3010/v1'
```

## Workers Kubernetes

Para executar avaliacoes reais via Kubernetes, e necessario ter Minikube/Docker configurados e as imagens dos workers carregadas no cluster.

Worker Node default:

```bash
cd CEFETCodeLab-Node/node
docker build . -t worker-node-default-img
minikube image load worker-node-default-img:latest
```

Worker NestJS:

```bash
cd CEFETCodeLab-Node/nest.js
docker build . -t worker-node-nestjs-img
minikube image load worker-node-nestjs-img:latest
```

Banco via Helm:

```bash
cd CEFETCodeLab-Infrastructure/codeLabDB/charts
helm upgrade --install code-lab-db .
```

## Scripts Uteis

Frontend:

```bash
npm run dev
npm run build
npm run start
npm run lint
```

API:

```bash
npm run start:dev
npm run build
npm run test
npm run test:e2e
npm run migration:generate
npm run migration:run
```

Filestash:

```bash
pnpm run build
pnpm run test
```

Worker Node:

```bash
npm start
npm test
```

## Pontos de Atencao

Alguns pontos importantes encontrados no estado atual do projeto:

- A pasta raiz atual nao contem `.git`; se ela veio de um ZIP, o historico do Git nao esta disponivel.
- A API usa `TypeOrmModule` com `synchronize: true`. Isso e pratico localmente, mas perigoso em ambientes compartilhados/producao.
- O frontend define `NEXT_PUBLIC_API_URL` diretamente em `next.config.ts`; idealmente isso deveria vir de variavel de ambiente.
- O modulo `file-saver` cria jobs com status `PENDING`, mas o processador busca `PROCESSING` e `FAILED`. Isso pode impedir o processamento de uploads recem-criados.
- O controller `file-saver` esta com `JwtAuthGuard` comentado, embora o service dependa do usuario autenticado no contexto.
- Existem varios `console.log` de debug em frontend e backend.
- Alguns READMEs internos ainda sao os gerados por templates de Next/Nest e nao descrevem totalmente o dominio do projeto.
- Ha sinais de encoding quebrado em alguns arquivos de documentacao existentes.

## Modelo de Dominio

Entidades e conceitos principais:

- User: usuario da plataforma, podendo ser administrador.
- Class: turma.
- UserClass: relacionamento entre usuario e turma.
- Assignment: atividade criada para uma turma.
- Template: arquivo de teste/base usado para validar uma submissao.
- TemplateParams / AssignmentParams: parametros usados para preencher templates dinamicamente.
- Attempt: tentativa de submissao do estudante.
- Worker: executor isolado que roda codigo e testes.
- FileEntry / SyncJob: registros de arquivos enviados e trabalhos de sincronizacao.
- AssignmentUserSuspension: suspensoes de usuarios em atividades.

## Fluxo de Submissao

1. Estudante abre uma atividade no workspace.
2. O codigo e editado no Monaco Editor.
3. O conteudo pode ser salvo localmente via `filestash`.
4. Ao submeter, o frontend envia o conteudo para a API.
5. A API cria uma tentativa pendente.
6. A API publica uma mensagem no Kafka.
7. O consumer processa a mensagem.
8. O worker Kubernetes e criado com o codigo do estudante e os testes.
9. O worker executa os testes e retorna logs.
10. A API calcula score, status e relatorio.
11. A tentativa e atualizada no banco.

## Proximos Passos Recomendados

- Transformar configuracoes fixas em variaveis de ambiente.
- Corrigir o fluxo de `SyncJob` para processar `PENDING`.
- Reativar e validar autenticacao no `file-saver`.
- Trocar `synchronize: true` por migrations em ambientes nao locais.
- Revisar Docker Compose do Kafka e dependencias locais.
- Remover logs de debug.
- Completar documentacao especifica de cada subprojeto.
- Criar um workspace/monorepo formal se a equipe quiser comandos unificados.
