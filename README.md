<div align="center">
  <h1>
    <img src="https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
    <img src="https://img.shields.io/badge/npm-CB3837?style=for-the-badge&logo=npm&logoColor=white" />
    <img src="https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens" />
    <br>
    Gatherly - Backend 🇺🇸
  </h1>
  <p>Repository for the backend of the Gatherly application</p>
</div>

## 🏗️ Architecture

The backend follows a modular, feature-oriented architecture. Business features are grouped under `src/features/`, while configuration and shared capabilities remain outside that directory.

```text
gatherly-api/
├── src/
│   ├── features/
│   │   ├── auth/
│   │   │   ├── controllers/
│   │   │   ├── decorators/
│   │   │   ├── dto/
│   │   │   ├── guards/
│   │   │   ├── services/
│   │   │   ├── strategies/
│   │   │   ├── types/
│   │   │   └── auth.module.ts
│   │   ├── gathered/
│   │   │   ├── controllers/
│   │   │   ├── dto/
│   │   │   ├── enums/
│   │   │   ├── repositories/
│   │   │   ├── schemas/
│   │   │   ├── services/
│   │   │   └── gathered.module.ts
│   │   └── user/
│   │       ├── controllers/
│   │       ├── dto/
│   │       ├── repositories/
│   │       ├── schemas/
│   │       ├── services/
│   │       └── user.module.ts
│   ├── common/
│   │   └── filters/
│   ├── config/
│   │   ├── keys/
│   │   └── config.module.ts
│   ├── security/
│   │   └── hasher/
│   └── main.ts
└── test/
    ├── factories/
    ├── unit/
    │   └── features/
    │       ├── auth/
    │       ├── gathered/
    │       └── user/
    │           └── services/
    │               └── user.service.spec.ts
    └── app.e2e-spec.ts
```

### Responsibilities

| Directory | Responsibility |
|---|---|
| `src/features/` | Groups application features and their NestJS modules. |
| `src/features/auth/` | Handles authentication, login, JWT validation, authentication guards, and related types. |
| `src/features/user/` | Handles user creation, retrieval, search, updates, and deletion. |
| `src/features/gathered/` | Handles user collections ("gathereds"): each collection has a name, an optional description, and user-defined columns, and stores items whose values follow those columns. |
| `src/common/` | Contains genuinely shared components, such as global exception filters. |
| `src/config/` | Centralizes environment configuration through `registerAs` files under `config/keys/` and the configuration module. |
| `src/security/` | Provides reusable security capabilities, such as password hashing and verification. |
| `src/main.ts` | Bootstraps the application and configures global behavior. |
| `test/` | Centralizes automated tests and shared test resources outside production code. |

Within each feature, files are grouped by responsibility:

- `controllers/`: HTTP endpoints and delegation to services.
- `dto/`: input data structures and validation rules.
- `services/`: application behavior and business rules.
- `repositories/`: persistence queries and operations.
- `schemas/`: MongoDB/Mongoose document definitions.
- `guards/`: access checks, such as requiring an authenticated request.
- `decorators/`: custom decorators, such as `@CurrentUser()`, which injects the authenticated user into the handler.
- `enums/`: feature-specific enumerations, such as the supported column types.
- `strategies/`: authentication strategies, such as Passport JWT.
- `types/`: feature-specific TypeScript types.
- `<feature>.module.ts`: registration of controllers, providers, imports, and exports.

A feature should contain only the folders it needs. For example, `auth/` does not need a repository folder unless it owns persistence operations.

### Request flow and layer responsibilities

Each request passes through the layers below. Each layer has a single responsibility, so controllers stay limited to delegating to services.

```text
Request
  │
  ├─ JwtAuthGuard ......... is the request authenticated?          → 401
  ├─ ValidationPipe ....... are body, query, and params valid?     → 400
  │
  ├─ Controller ........... receives the input and calls the service
  ├─ Service .............. business rules                         → 404 / 409 / 422
  └─ Repository ........... MongoDB queries only
```

| Layer | Does | Does not |
|---|---|---|
| Guard | Checks authentication. | Validate data. |
| DTO + `ValidationPipe` | Validates the input format: types, lengths, well-formed ids, and patterns. | Query the database. |
| Controller | Connects the route to the service method. | Contain any logic. |
| Service | Applies business rules, such as checking ownership and validating item values against the collection columns. | Build MongoDB queries. |
| Repository | Reads and writes to the database. | Validate input or apply business rules. |

- Route params are validated with DTOs, just like body and query. For example, `@Param() params: GatheredParamsDto` validates `gatheredId` with `@IsMongoId()`, and a malformed id returns `400` before reaching the service.
- The authenticated user is obtained with `@CurrentUser()` instead of accessing `request.user` directly.
- Repository operations by id are scoped to their owner (`owner` for collections, `gathered` for items), so a resource belonging to another user behaves as non-existent.
- Classes used as DTOs in controllers must be imported with a regular `import`, **never `import type`**. With `import type`, the class is erased from the compiled code, and the `ValidationPipe` stops validating the input.

### Adding or extending a feature

1. For existing functionality, add code under the appropriate responsibility folder inside its feature.
2. For new functionality, create a directory under `src/features/`, such as `src/features/collection/`.
3. Create the feature's NestJS module and register its controllers, providers, imports, and exports.
4. Connect the new module to the application's module composition.
5. Add corresponding unit tests under `test/unit/features/<feature>/`.
6. Add integration and E2E coverage when the change affects persistence or complete HTTP flows.

Keep feature-specific code inside its feature. Use `common/` only for genuinely shared components, `security/` for reusable security utilities, and `config/` for environment configuration.

Preserve this modular structure. Do not introduce entities, ports, adapters, or use-case layers by default.

## 🔌 API Routes

Routes marked with 🔒 require the `Authorization: Bearer <token>` header, with the token returned by `POST /auth/login`.

### Auth

| Method | Route | Description | Success |
|---|---|---|---|
| `POST` | `/auth/login` | Authenticates the user and returns the access token. | `200` |

### Users

| Method | Route | Description | Success |
|---|---|---|---|
| `POST` | `/users` | Creates a user. | `201` |
| `GET` | `/users` 🔒 | Lists users. | `200` |
| `GET` | `/users/search?query=` 🔒 | Searches users by id, email, username, or name. | `200` |
| `GET` | `/users/me` 🔒 | Returns the authenticated user. | `200` |
| `GET` | `/users/:id` 🔒 | Returns a user by UUID. | `200` |
| `PATCH` | `/users/:id` 🔒 | Updates the authenticated user's own account. | `200` |
| `DELETE` | `/users/:id` 🔒 | Removes the authenticated user's own account. | `204` |

- `POST /users` is public so that new users can register.
- `PATCH` and `DELETE` on `/users/:id` only accept the authenticated user's own id; any other id returns `403`.

### Collections (gathered)

All collection routes require authentication 🔒 and only access collections owned by the authenticated user. A collection belonging to another user returns `404`.

| Method | Route | Description | Success |
|---|---|---|---|
| `POST` | `/gathered` | Creates a collection with a name, an optional description, and its columns. | `201` |
| `GET` | `/gathered` | Lists the user's collections, newest first. | `200` |
| `GET` | `/gathered/:gatheredId` | Returns a collection. | `200` |
| `PATCH` | `/gathered/:gatheredId` | Updates the name, description, or columns. Removing a column deletes its values from every item. | `200` |
| `DELETE` | `/gathered/:gatheredId` | Removes the collection and all of its items. | `204` |
| `POST` | `/gathered/:gatheredId/items` | Creates an item in the collection. | `201` |
| `GET` | `/gathered/:gatheredId/items` | Lists the collection's items, newest first, with cursor pagination. | `200` |
| `GET` | `/gathered/:gatheredId/items/:itemId` | Returns an item. | `200` |
| `PUT` | `/gathered/:gatheredId/items/:itemId` | Replaces all of the item's values. | `200` |
| `DELETE` | `/gathered/:gatheredId/items/:itemId` | Removes an item. | `204` |

- Item values are sent as `{ "values": { "<column key>": <value> } }` and are validated against the collection columns: `text` accepts strings, `number` accepts finite numbers, `boolean` accepts booleans, and `date` accepts ISO 8601 dates. Invalid values, missing required columns, and unknown columns return `422` with every error in a single response.
- The type of an existing column cannot be changed (`422`). To change it, remove the column and create a new one.
- The item listing accepts `limit` (1 to 100, default 20). The response has the format `{ "items": [...], "nextCursor": { "afterId", "afterCreatedAt" } }`; to load the next page, send `afterId` and `afterCreatedAt` from `nextCursor` as query parameters. On the last page, `nextCursor` is `null`.
- Malformed ids in route params return `400`.

## 🧪 Tests

Tests are centralized in `test/`, outside production code. Unit tests mirror the feature organization under `src/features/`.

```text
test/
├── factories/
│   ├── gathered.factory.ts
│   └── user.factory.ts
├── unit/
│   └── features/
│       ├── auth/
│       │   ├── decorators/
│       │   ├── services/
│       │   └── strategies/
│       ├── gathered/
│       │   ├── controllers/
│       │   ├── dto/
│       │   ├── repositories/
│       │   ├── schemas/
│       │   └── services/
│       └── user/
│           ├── repositories/
│           ├── schemas/
│           └── services/
│               └── user.service.spec.ts
└── app.e2e-spec.ts
```

### Test categories

| Category | Location | Purpose | Dependencies |
|---|---|---|---|
| Unit tests | `test/unit/features/` | Test feature classes in isolation. Examples: user creation, duplicate-user handling, email and username normalization, search results, and authentication decisions. | Mock injected dependencies such as repositories, hashers, and token services. Feature service tests must not require MongoDB, an HTTP server, or external services. |
| Integration tests | `test/integration/` | Verify cooperation between real components, such as a repository and a test MongoDB, including schemas, queries, indexes, and persistence. | Use controlled dependencies and an isolated test database when required. |
| E2E tests | `test/**/*.e2e-spec.ts` | Verify complete HTTP flows, such as registration, login, authenticated access, DTO validation, and error responses. | Start the application and use isolated test data. HTTP requests may be sent with `supertest`. |
| Factories | `test/factories/` | Generate reusable, predictable test data. For example, `makeUser()` creates user fixtures with optional field overrides. Factories are supporting resources, not a separate test category. | No database, network, or external-service access. |

The `test/integration/` directory does not exist yet; create it when adding the first integration tests. E2E tests are identified by the `.e2e-spec.ts` suffix and run with `npm run test:e2e`, which uses `vitest.config.e2e.ts`.

The project uses Vitest. Feature service unit tests use mocks created with `vi.fn()` to isolate dependencies.

Besides services, unit tests also cover:

- Repositories, with a mocked Mongoose model, verifying the filters, sorting, and options sent to each query.
- Schemas, by instantiating documents in memory with an isolated `Mongoose` instance and checking defaults, normalization, and `validateSync()` errors, without connecting to MongoDB.
- DTOs, through a real `ValidationPipe` with the same options as `main.ts`, so the tests reproduce what happens in a request.
- Decorators, by testing the function passed to `createParamDecorator`.

Some decorated properties with non-primitive types (enums and `Map`) are wrapped in `/* v8 ignore start/stop */`. The Vitest transformer generates an unreachable fallback branch in the decorator metadata of these properties, which is not project code.

### Commands

Run these commands from `gatherly-api/`:

```bash
# Run the test suite configured in Vitest
npm run test

# Run tests in watch mode
npm run test:watch

# Run only the UserService tests
npm run test:user

# Run tests with coverage reporting
npm run test:coverage
```

The `test:user` script must target the current location:

```json
{
  "test:user": "vitest run test/unit/features/user/services/user.service.spec.ts"
}
```

Integration and E2E tests must be executed through their configured scripts or test projects when separate environments are required.

### Import aliases

Tests use aliases to avoid long relative imports:

```ts
import { UserService } from '@/features/user/services/user.service.js';
import { UserRepository } from '@/features/user/repositories/user.repository.js';
import { PASSWORD_HASHER } from '@/security/hasher/password-hasher.js';
import { makeUser } from '@test/factories/user.factory.js';
```

- `@/` points to `src/`.
- `@test/` points to `test/`.
- Aliases must be configured in both `tsconfig.json` and `vitest.config.ts`.
- Moving features does not change the alias roots; imports must now include `features/`.

### Adopted principles

- Feature service unit tests must not access MongoDB, the network, the filesystem, or external services.
- Mock injected dependencies to test service behavior independently.
- No public API response may expose passwords, password hashes, or recovery tokens.
- Each test should verify a clear behavioral rule.
- Reset mock state and implementations between tests to avoid cross-test interference.
- Factories must generate predictable data and allow explicit overrides.
- Integration and E2E tests must use isolated data and never access the development database.
- New or changed business rules must have appropriate tests.
- E2E tests should cover critical authentication flows and private routes.

## ✅ Linting and Change Validation

Every change must pass linting and automated tests before being pushed to the repository or merged into the main development branch.

The project uses ESLint to check code quality, Prettier for formatting, and Vitest to run automated tests.

### Required checks

After making a change, run:

```bash
# Check code quality
npm run lint

# Run automated tests
npm run test

# Verify that the application compiles
npm run build
```

If formatting changes or automatically fixable lint issues are found, run:

```bash
# Format the code
npm run format

# Apply automatic lint fixes
npm run lint:fix
```

After applying fixes, run the required checks again. Automatic fixes may modify imports or other code, so passing linting alone does not guarantee that tests or the build will pass.

### Acceptance criteria

A change is ready to be pushed or merged only when:

- Linting completes without errors.
- All automated tests included in the checks pass.
- The application builds successfully.
- New or changed behavior has appropriate test coverage.
- Formatting and automatic fixes have been reviewed to ensure they did not unintentionally change behavior.

Do not disable rules, skip failing tests, or remove assertions solely to make the checks pass. Investigate and fix the underlying issue.

When the change affects database integration, authentication, or HTTP flows, also run the relevant integration and E2E tests using the scripts configured in the project.

## 📝 Commit Convention

All commit messages must strictly adhere to the following pattern:

```Plaintext
[TAG] - description of what was done
```

**Common Tags:**
- `[FEAT]`/`[ADD]` - New features, endpoints, or file additions.
- `[FIX]` - Bug fixes, corrections, or removing unnecessary files.
- `[TEST]` - Adding or updating unit/integration tests.
- `[REFACTOR]` - Code restructuring without changing behavior or adding features.
- `[DOCS]` - Documentation updates (e.g., README, API docs).
- `[CHORE]` - Maintenance tasks, dependency updates, build/tooling configuration.
- `[STYLE]` - Code formatting, lint fixes, whitespace (no functional logic changes).

**Examples:**
- `[FEAT] - implement user authentication use case`
- `[TEST] - create unit tests for bio VO`
- `[ADD] - include dependencies and structure for tests`
- `[REFACTOR] - adapt test folder structure`
- `[FIX] - remove name.spec`
- `[DOCS] - update commit guidelines in README`

---

<div align="center">
  <h1>
    <img src="https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
    <img src="https://img.shields.io/badge/npm-CB3837?style=for-the-badge&logo=npm&logoColor=white" />
    <img src="https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens" />
    <br>
    Gatherly - Backend 🇧🇷
  </h1>
  <p>Repositório para o backend da aplicação Gatherly</p>
</div>

## 🏗️ Arquitetura

O backend segue uma arquitetura modular, organizada por funcionalidade. As funcionalidades ficam agrupadas em `src/features/`, enquanto as configurações e os recursos compartilhados permanecem fora desse diretório.

```text
gatherly-api/
├── src/
│   ├── features/
│   │   ├── auth/
│   │   │   ├── controllers/
│   │   │   ├── decorators/
│   │   │   ├── dto/
│   │   │   ├── guards/
│   │   │   ├── services/
│   │   │   ├── strategies/
│   │   │   ├── types/
│   │   │   └── auth.module.ts
│   │   ├── gathered/
│   │   │   ├── controllers/
│   │   │   ├── dto/
│   │   │   ├── enums/
│   │   │   ├── repositories/
│   │   │   ├── schemas/
│   │   │   ├── services/
│   │   │   └── gathered.module.ts
│   │   └── user/
│   │       ├── controllers/
│   │       ├── dto/
│   │       ├── repositories/
│   │       ├── schemas/
│   │       ├── services/
│   │       └── user.module.ts
│   ├── common/
│   │   └── filters/
│   ├── config/
│   │   ├── keys/
│   │   └── config.module.ts
│   ├── security/
│   │   └── hasher/
│   └── main.ts
└── test/
    ├── factories/
    ├── unit/
    │   └── features/
    │       ├── auth/
    │       ├── gathered/
    │       └── user/
    │           └── services/
    │               └── user.service.spec.ts
    └── app.e2e-spec.ts
```

### Responsabilidades

| Diretório | Responsabilidade |
|---|---|
| `src/features/` | Agrupa as funcionalidades da aplicação e seus módulos NestJS. |
| `src/features/auth/` | Mantém autenticação, login, validação JWT, guards de autenticação e tipos relacionados. |
| `src/features/user/` | Mantém criação, consulta, busca, atualização e exclusão de usuários. |
| `src/features/gathered/` | Mantém as coleções dos usuários ("gathereds"): cada coleção tem nome, descrição opcional e colunas definidas pelo usuário, e armazena itens cujos valores seguem essas colunas. |
| `src/common/` | Contém componentes realmente compartilhados, como filtros globais de exceção. |
| `src/config/` | Centraliza as configurações de ambiente, com arquivos `registerAs` em `config/keys/` e o módulo de configuração. |
| `src/security/` | Oferece recursos reutilizáveis de segurança, como geração e verificação de hashes de senha. |
| `src/main.ts` | Inicializa a aplicação e configura comportamentos globais. |
| `test/` | Centraliza os testes automatizados e seus recursos auxiliares fora do código de produção. |

Dentro de cada funcionalidade, os arquivos são separados por responsabilidade:

- `controllers/`: endpoints HTTP e delegação para os serviços.
- `dto/`: estrutura dos dados de entrada e regras de validação.
- `services/`: comportamento da aplicação e regras de negócio.
- `repositories/`: consultas e operações de persistência.
- `schemas/`: definição dos documentos MongoDB/Mongoose.
- `guards/`: verificações de acesso, como exigir uma requisição autenticada.
- `decorators/`: decorators personalizados, como `@CurrentUser()`, que injeta o usuário autenticado no handler.
- `enums/`: enumerações específicas da funcionalidade, como os tipos de coluna suportados.
- `strategies/`: estratégias de autenticação, como Passport JWT.
- `types/`: tipos TypeScript específicos da funcionalidade.
- `<feature>.module.ts`: registro de controllers, providers, imports e exports.

Cada funcionalidade deve conter somente as pastas necessárias. Por exemplo, `auth/` não precisa de uma pasta de repositories enquanto não possuir operações próprias de persistência.

### Fluxo da requisição e responsabilidade das camadas

Cada requisição passa pelas camadas abaixo. Cada camada tem uma única responsabilidade, de modo que os controllers ficam limitados a delegar para os services.

```text
Requisição
  │
  ├─ JwtAuthGuard ......... a requisição está autenticada?         → 401
  ├─ ValidationPipe ....... body, query e params são válidos?      → 400
  │
  ├─ Controller ........... recebe a entrada e chama o service
  ├─ Service .............. regras de negócio                      → 404 / 409 / 422
  └─ Repository ........... somente consultas no MongoDB
```

| Camada | Faz | Não faz |
|---|---|---|
| Guard | Verifica a autenticação. | Validar dados. |
| DTO + `ValidationPipe` | Valida o formato da entrada: tipos, tamanhos, ids bem formados e padrões. | Consultar o banco. |
| Controller | Liga a rota ao método do service. | Conter qualquer lógica. |
| Service | Aplica as regras de negócio, como verificar o dono e validar os valores dos itens contra as colunas da coleção. | Montar consultas do MongoDB. |
| Repository | Lê e grava no banco. | Validar entrada ou aplicar regras de negócio. |

- Os parâmetros de rota são validados com DTOs, assim como body e query. Por exemplo, `@Param() params: GatheredParamsDto` valida `gatheredId` com `@IsMongoId()`, e um id malformado retorna `400` antes de chegar ao service.
- O usuário autenticado é obtido com `@CurrentUser()`, em vez de acessar `request.user` diretamente.
- As operações por id nos repositories são restritas ao dono (`owner` nas coleções, `gathered` nos itens), de modo que um recurso de outro usuário se comporta como inexistente.
- Classes usadas como DTOs nos controllers devem ser importadas com `import` normal, **nunca com `import type`**. Com `import type`, a classe é apagada do código compilado e o `ValidationPipe` deixa de validar a entrada.

### Como adicionar ou ampliar uma funcionalidade

1. Para funcionalidades existentes, adicione o código na pasta correspondente à responsabilidade dentro do módulo.
2. Para novas funcionalidades, crie um diretório em `src/features/`, como `src/features/collection/`.
3. Crie o módulo NestJS da funcionalidade e registre seus controllers, providers, imports e exports.
4. Conecte o novo módulo à composição de módulos da aplicação.
5. Adicione os testes unitários correspondentes em `test/unit/features/<feature>/`.
6. Adicione cobertura de integração e E2E quando a alteração afetar persistência ou fluxos HTTP completos.

Mantenha o código específico dentro da funcionalidade correspondente. Use `common/` somente para componentes realmente compartilhados, `security/` para utilitários reutilizáveis de segurança e `config/` para configurações de ambiente.

Preserve essa estrutura modular. Não introduza, por padrão, camadas de entities, ports, adapters ou use cases.

## 🔌 Rotas da API

Rotas marcadas com 🔒 exigem o cabeçalho `Authorization: Bearer <token>`, com o token retornado por `POST /auth/login`.

### Autenticação

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| `POST` | `/auth/login` | Autentica o usuário e retorna o token de acesso. | `200` |

### Usuários

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| `POST` | `/users` | Cria um usuário. | `201` |
| `GET` | `/users` 🔒 | Lista os usuários. | `200` |
| `GET` | `/users/search?query=` 🔒 | Busca usuários por id, e-mail, username ou nome. | `200` |
| `GET` | `/users/me` 🔒 | Retorna o usuário autenticado. | `200` |
| `GET` | `/users/:id` 🔒 | Retorna um usuário pelo UUID. | `200` |
| `PATCH` | `/users/:id` 🔒 | Atualiza a própria conta do usuário autenticado. | `200` |
| `DELETE` | `/users/:id` 🔒 | Remove a própria conta do usuário autenticado. | `204` |

- `POST /users` é público, para permitir o cadastro de novos usuários.
- `PATCH` e `DELETE` em `/users/:id` só aceitam o id do próprio usuário autenticado; qualquer outro id retorna `403`.

### Coleções (gathered)

Todas as rotas de coleções exigem autenticação 🔒 e só acessam coleções do usuário autenticado. Uma coleção de outro usuário retorna `404`.

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| `POST` | `/gathered` | Cria uma coleção com nome, descrição opcional e suas colunas. | `201` |
| `GET` | `/gathered` | Lista as coleções do usuário, da mais recente para a mais antiga. | `200` |
| `GET` | `/gathered/:gatheredId` | Retorna uma coleção. | `200` |
| `PATCH` | `/gathered/:gatheredId` | Atualiza nome, descrição ou colunas. Remover uma coluna apaga seus valores em todos os itens. | `200` |
| `DELETE` | `/gathered/:gatheredId` | Remove a coleção e todos os seus itens. | `204` |
| `POST` | `/gathered/:gatheredId/items` | Cria um item na coleção. | `201` |
| `GET` | `/gathered/:gatheredId/items` | Lista os itens da coleção, do mais recente para o mais antigo, com paginação por cursor. | `200` |
| `GET` | `/gathered/:gatheredId/items/:itemId` | Retorna um item. | `200` |
| `PUT` | `/gathered/:gatheredId/items/:itemId` | Substitui todos os valores do item. | `200` |
| `DELETE` | `/gathered/:gatheredId/items/:itemId` | Remove um item. | `204` |

- Os valores dos itens são enviados como `{ "values": { "<key da coluna>": <valor> } }` e validados contra as colunas da coleção: `text` aceita textos, `number` aceita números finitos, `boolean` aceita booleanos e `date` aceita datas ISO 8601. Valores inválidos, colunas obrigatórias ausentes e colunas inexistentes retornam `422`, com todos os erros em uma única resposta.
- O tipo de uma coluna existente não pode ser alterado (`422`). Para mudá-lo, remova a coluna e crie uma nova.
- A listagem de itens aceita `limit` (de 1 a 100, padrão 20). A resposta tem o formato `{ "items": [...], "nextCursor": { "afterId", "afterCreatedAt" } }`; para carregar a próxima página, envie `afterId` e `afterCreatedAt` do `nextCursor` como parâmetros de query. Na última página, `nextCursor` é `null`.
- Ids malformados nos parâmetros de rota retornam `400`.

## 🧪 Testes

Os testes são centralizados em `test/`, fora do código de produção. Os testes unitários espelham a organização das funcionalidades em `src/features/`.

```text
test/
├── factories/
│   ├── gathered.factory.ts
│   └── user.factory.ts
├── unit/
│   └── features/
│       ├── auth/
│       │   ├── decorators/
│       │   ├── services/
│       │   └── strategies/
│       ├── gathered/
│       │   ├── controllers/
│       │   ├── dto/
│       │   ├── repositories/
│       │   ├── schemas/
│       │   └── services/
│       └── user/
│           ├── repositories/
│           ├── schemas/
│           └── services/
│               └── user.service.spec.ts
└── app.e2e-spec.ts
```

### Categorias de testes

| Categoria | Local | Objetivo | Dependências |
|---|---|---|---|
| Testes unitários | `test/unit/features/` | Testar classes das funcionalidades isoladamente. Exemplos: criação de usuário, tratamento de duplicidade, normalização de e-mail e username, resultados de busca e decisões de autenticação. | Usam mocks das dependências injetadas, como repositories, hashers e serviços de tokens. Os testes dos services de funcionalidades não devem exigir MongoDB, servidor HTTP ou serviços externos. |
| Testes de integração | `test/integration/` | Verificar a colaboração entre componentes reais, como repository e MongoDB de teste, incluindo schemas, consultas, índices e persistência. | Usam dependências controladas e banco de dados isolado quando necessário. |
| Testes E2E | `test/**/*.e2e-spec.ts` | Verificar fluxos HTTP completos, como cadastro, login, acesso autenticado, validação de DTOs e respostas de erro. | Inicializam a aplicação e usam dados isolados. As requisições HTTP podem ser enviadas com `supertest`. |
| Factories | `test/factories/` | Gerar dados reutilizáveis e previsíveis. Por exemplo, `makeUser()` cria objetos de usuário e permite sobrescrever campos específicos. Factories são recursos auxiliares, não uma categoria independente de testes. | Não acessam banco, rede ou serviços externos. |

O diretório `test/integration/` ainda não existe; crie-o ao adicionar os primeiros testes de integração. Os testes E2E são identificados pelo sufixo `.e2e-spec.ts` e executados com `npm run test:e2e`, que usa o `vitest.config.e2e.ts`.

O projeto utiliza Vitest. Os testes unitários dos services de funcionalidades usam mocks criados com `vi.fn()` para isolar suas dependências.

Além dos services, os testes unitários também cobrem:

- Repositories, com o model do Mongoose mockado, verificando os filtros, a ordenação e as opções enviadas em cada consulta.
- Schemas, instanciando documentos em memória com uma instância isolada de `Mongoose` e verificando valores padrão, normalização e erros de `validateSync()`, sem conectar ao MongoDB.
- DTOs, por meio de um `ValidationPipe` real com as mesmas opções do `main.ts`, para que os testes reproduzam o que acontece em uma requisição.
- Decorators, testando a função passada ao `createParamDecorator`.

Algumas propriedades decoradas com tipos não primitivos (enums e `Map`) estão envolvidas por `/* v8 ignore start/stop */`. O transformador do Vitest gera, nos metadados do decorator dessas propriedades, um desvio de fallback que nunca executa e que não é código do projeto.

### Comandos

Execute os comandos a partir de `gatherly-api/`:

```bash
# Executa a suíte configurada no Vitest
npm run test

# Mantém os testes em modo observação
npm run test:watch

# Executa somente os testes do UserService
npm run test:user

# Executa os testes com relatório de cobertura
npm run test:coverage
```

O script `test:user` deve apontar para a localização atual:

```json
{
  "test:user": "vitest run test/unit/features/user/services/user.service.spec.ts"
}
```

Testes de integração e E2E devem ser executados pelos scripts ou projetos de teste configurados para eles quando exigirem ambientes separados.

### Aliases de importação

Os testes usam aliases para evitar imports relativos longos:

```ts
import { UserService } from '@/features/user/services/user.service.js';
import { UserRepository } from '@/features/user/repositories/user.repository.js';
import { PASSWORD_HASHER } from '@/security/hasher/password-hasher.js';
import { makeUser } from '@test/factories/user.factory.js';
```

- `@/` aponta para `src/`.
- `@test/` aponta para `test/`.
- Os aliases devem estar configurados tanto no `tsconfig.json` quanto no `vitest.config.ts`.
- A movimentação das funcionalidades não altera as raízes dos aliases; os imports passam a incluir `features/`.

### Princípios adotados

- Testes unitários dos services de funcionalidades não devem acessar MongoDB, rede, filesystem ou serviços externos.
- Use mocks das dependências injetadas para testar o comportamento dos serviços isoladamente.
- Nenhuma resposta pública da API deve expor senhas, hashes de senha ou tokens de recuperação.
- Cada teste deve verificar uma regra de comportamento clara.
- Reinicialize o estado e as implementações dos mocks entre os testes para evitar interferência entre casos.
- Factories devem gerar dados previsíveis e permitir sobrescritas explícitas.
- Testes de integração e E2E devem usar dados isolados e nunca acessar o banco de desenvolvimento.
- Regras de negócio novas ou alteradas devem possuir testes adequados.
- Testes E2E devem cobrir os fluxos críticos de autenticação e rotas privadas.

## ✅ Linting e Validação de Alterações

Toda alteração deve passar pelo lint e pelos testes automatizados antes de ser enviada ao repositório ou integrada à branch principal de desenvolvimento.

O projeto utiliza ESLint para verificar a qualidade do código, Prettier para formatação e Vitest para executar testes automatizados.

### Verificações obrigatórias

Após realizar uma alteração, execute:

```bash
# Verifica a qualidade do código
npm run lint

# Executa os testes automatizados
npm run test

# Verifica se a aplicação compila
npm run build
```

Caso seja necessário formatar o código ou corrigir problemas de lint automaticamente, execute:

```bash
# Formata o código
npm run format

# Aplica correções automáticas de lint
npm run lint:fix
```

Depois das correções, execute novamente as verificações obrigatórias. Correções automáticas podem modificar imports ou outros trechos do código; portanto, passar no lint não garante que os testes ou o build também passarão.

### Critérios de aceitação

Uma alteração só está pronta para ser enviada ou integrada quando:

- O lint termina sem erros.
- Todos os testes automatizados incluídos nas verificações passam.
- A aplicação compila com sucesso.
- Comportamentos novos ou alterados possuem cobertura de testes adequada.
- A formatação e as correções automáticas foram revisadas para garantir que não alteraram o comportamento involuntariamente.

Não desative regras, ignore testes com falha ou remova verificações apenas para fazer as validações passarem. Investigue e corrija a causa do problema.

Quando a alteração afetar integração com o banco, autenticação ou fluxos HTTP, execute também os testes de integração e E2E relevantes, usando os scripts configurados no projeto.

## 📝 Padronização de Commits

Todas as mensagens de commit devem seguir estritamente o seguinte padrão:

```Plaintext
[TAG] - descrição do que foi feito
```

**Common Tags:**
- `[FEAT]`/`[ADD]` - Novas funcionalidades, endpoints ou adição de arquivos/estruturas.
- `[FIX]` - Correção de bugs, erros ou remoção de arquivos desnecessários/quebrados.
- `[TEST]` - Criação ou alteração de testes unitários/integração.
- `[REFACTOR]` - Refatoração de código sem alterar o comportamento externo (melhorias estruturais).
- `[DOCS]` - Alterações na documentação (ex: README, documentação de APIs).
- `[CHORE]` - Tarefas de manutenção, atualização de dependências ou configurações de build/ferramentas.
- `[STYLE]` - Formatação de código, ajustes de lint ou espaços em branco (sem mudança na lógica).

**Exemplos:**
- `[FEAT] - implement user authentication use case`
- `[TEST] - create unit tests for bio VO`
- `[ADD] - include dependencies and structure for tests`
- `[REFACTOR] - adapt test folder structure`
- `[FIX] - remove name.spec`
- `[DOCS] - update commit guidelines in README`
