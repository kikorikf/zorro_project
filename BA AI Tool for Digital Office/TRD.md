# TRD: AI BA Tool — Technical Requirements Document

> **Проект:** `BA AI Tool (Business 2 DO)`
> **Версия:** 1.0 | **Статус:** DRAFT | **Апрель 2026**
> **Цепочка:** PRD.md → **TRD.md** → Claude Code
> **Оркестратор:** ZorroBPM (`https://bpm.zorro.kt/`) — запущен локально на Mac Studio

---

## 1. Архитектурный обзор

```
                         ┌─────────────────────────────────────────┐
                         │          docker compose (ba-tool)        │
                         │                                          │
   Browser ──────────────▶  frontend  (React SPA, :5173→:80)       │
                         │      │                                   │
                         │      ▼ REST                              │
                         │  backend  (Node/Express, :3000)          │
                         │      │                                   │
                         │      ├──▶ InMemoryStore / JSON           │
                         │      │   (Iter 1) → PostgreSQL (Iter 2)  │
                         │      │                                   │
                         │      ├──▶ [MOCK] JiraService             │
                         │      │   возвращает BA-MOCK-XXX          │
                         │      │                                   │
                         │      ├──▶ [MOCK] AIService               │
                         │      │   детерминированная валидация      │
                         │      │   (Iter 2: Gemini 1.5 Flash)      │
                         │      │                                   │
                         │      └──▶ ZorroBPM REST API              │
                         │          https://bpm.zorro.kt  ◀────────┼──── реальный сервис
                         │                                          │     на хосте
                         │  worker   (Node.js, RabbitMQ consumer)   │
                         │      │                                   │
                         └──────┼───────────────────────────────────┘
                                │ AMQP (zorrobpm_default network)
                                ▼
                    zorrobpm-rabbitmq-1 (rabbitmq:5672)
                    zorrobpm.jobs.ba_validate_ai
                    zorrobpm.jobs.ba_create_jira
```

### Что реально, что мок

| Интеграция | Итерация 1 | Итерация 2 | Причина мока |
|------------|-----------|-----------|--------------|
| **ZorroBPM** | **реальный** | реальный | локально доступен |
| **Jira API** | **МОК** | реальный | нет доступа к API |
| **Gemini AI** | **МОК** | реальный | нет ключа |
| **MinIO / S3** | **МОК** (файлы в памяти) | реальный | не нужен в MVP |
| **SMTP / Email** | **МОК** (логирует в stdout) | реальный | нет SMTP |
| **PostgreSQL** | in-memory + JSON | **реальный** | упрощение MVP |

---

## 2. Сетевая топология Docker

Проект `ba-tool` разворачивается тремя сервисами + подключается к внешним сетям ZorroBPM.

```yaml
# Сети объявляются как external — они уже существуют от ZorroBPM
networks:
  zorrobpm_default:
    external: true     # для worker: rabbitmq:5672, api:80
  dokploy-network:
    external: true     # для Traefik *.zorro.kt (опционально)
```

> **Если** ZorroBPM-стек не запущен локально: backend обращается к `https://bpm.zorro.kt` напрямую (через хост). Worker в этом случае НЕ может подключиться к RabbitMQ по AMQP — добавьте `ports: "5672:5672"` в ZorroBPM compose.

---

## 3. Контейнеры проекта

### 3.1 `frontend`

| Параметр | Значение |
|----------|---------|
| Base image | `node:20-alpine` (build) → `nginx:alpine` (serve) |
| Port | `5173` (dev) / `80` (prod) |
| Build | `vite build` |
| Env | `VITE_API_URL=http://backend:3000` |

### 3.2 `backend`

| Параметр | Значение |
|----------|---------|
| Base image | `node:20-alpine` |
| Port | `3000` |
| Networks | `ba-tool_default`, `zorrobpm_default` |
| Env | см. раздел 10 |
| Volumes | `./seed:/app/seed:ro` (Итерация 1) |

### 3.3 `worker`

| Параметр | Значение |
|----------|---------|
| Base image | `node:20-alpine` |
| Networks | `zorrobpm_default` (обязательно), `ba-tool_default` |
| Role | Консьюмит очереди ZorroBPM, вызывает backend API |

### 3.4 `postgres` (Итерация 2)

| Параметр | Значение |
|----------|---------|
| Image | `postgres:16-alpine` |
| Port | `5432` (внутренний) |
| Volume | `pg_data:/var/lib/postgresql/data` |

### 3.5 `minio` (Итерация 2)

| Параметр | Значение |
|----------|---------|
| Image | `minio/minio:latest` |
| Port | `9000` (API), `9001` (console) |

---

## 4. docker-compose.yml (Итерация 1)

```yaml
version: "3.9"

services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "5173:80"
    environment:
      - VITE_API_URL=http://localhost:3000
    depends_on:
      - backend
    networks:
      - ba-tool

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - PORT=3000
      - ZORROBPM_API=https://bpm.zorro.kt
      - ZORROBPM_PROCESS_KEY=ba-intake-process
      - JIRA_MOCK=true
      - AI_MOCK=true
      - STORAGE_MOCK=true
      - EMAIL_MOCK=true
      - SEED_FILE=/app/seed/submissions.json
    volumes:
      - ./seed:/app/seed:ro
    networks:
      - ba-tool
      - zorrobpm_default

  worker:
    build:
      context: ./worker
      dockerfile: Dockerfile
    environment:
      - RABBITMQ_URL=amqp://demo:demo@rabbitmq:5672/
      - BACKEND_API=http://backend:3000
      - ZORROBPM_API=http://api
    depends_on:
      - backend
    networks:
      - ba-tool
      - zorrobpm_default

networks:
  ba-tool:
    driver: bridge
  zorrobpm_default:
    external: true
```

---

## 5. BPMN-процесс `ba-intake-process`

Файл: `camunda/ba-intake-process.bpmn`

### Граф процесса

```
StartEvent(submission_received)
    │
    ▼
ServiceTask(validate_with_ai)          ← job: ba_validate_ai
    │
    ▼
ExclusiveGateway(validation_result?)
    │ ai_result == "PASS"
    ▼
ServiceTask(create_jira_ticket)        ← job: ba_create_jira
    │
    ▼
EndEvent(process_complete)

ExclusiveGateway ──ai_result == "FAIL"──▶ EndEvent(validation_failed)
```

### Переменные процесса

| Переменная | Тип | Описание |
|-----------|-----|---------|
| `submissionId` | STRING | UUID заявки |
| `submittedBy` | STRING | email/id автора |
| `ai_result` | STRING | `PASS` / `FAIL` |
| `ai_gaps` | STRING | JSON-массив gaps (при FAIL) |
| `jira_key` | STRING | ключ созданной карточки |

### Деплой процесса

```bash
# Выполняется один раз при старте backend или вручную
curl -X POST https://bpm.zorro.kt/process-definitions \
  -H 'Content-Type: application/json' \
  -d "{\"bpmn\": $(cat camunda/ba-intake-process.bpmn | jq -Rs .)}"
```

Backend автодеплоит при старте если `ZORROBPM_AUTODEPLOY=true`.

---

## 6. Worker: очереди ZorroBPM

### 6.1 `zorrobpm.jobs.ba_validate_ai`

```typescript
// worker/src/handlers/validateAi.ts
interface JobPayload {
  taskId: string;
  variables: {
    submissionId: string;
    // прочие поля из store
  };
}

// 1. Получить данные заявки из backend API
// 2. Вызвать AIService (мок или Gemini)
// 3. POST /service-tasks/{taskId}/complete с variables: ai_result, ai_gaps
```

**Мок-логика (Итерация 1):**
- `FAIL` если: название < 5 символов | проблема < 100 символов | цель не заполнена | KPI/BV не указаны | user story пустая
- Иначе `PASS`

### 6.2 `zorrobpm.jobs.ba_create_jira`

```typescript
// worker/src/handlers/createJira.ts
// 1. Получить данные заявки из backend API
// 2. Вызвать JiraService (мок)
// 3. Обновить submissionStatus → jira_created, сохранить jira_key
// 4. POST /service-tasks/{taskId}/complete
```

**Мок JiraService (Итерация 1):**
```typescript
async createTicket(submission: Submission): Promise<string> {
  const mockKey = `BA-MOCK-${Math.floor(Math.random() * 9000) + 1000}`;
  // симулируем задержку сети
  await new Promise(r => setTimeout(r, 800));
  return mockKey;
}
```

---

## 7. Backend API

Base URL: `http://localhost:3000/api/v1`

### 7.1 Submissions

| Method | Path | Описание |
|--------|------|---------|
| `GET` | `/submissions` | Список заявок (с фильтром по userId) |
| `POST` | `/submissions` | Создать черновик |
| `GET` | `/submissions/:id` | Получить заявку |
| `PUT` | `/submissions/:id` | Обновить черновик |
| `POST` | `/submissions/:id/validate` | Запустить AI-валидацию (→ ZorroBPM) |
| `POST` | `/submissions/:id/submit` | Отправить (→ ZorroBPM, только при PASS) |

### 7.2 Priorities

| Method | Path | Описание |
|--------|------|---------|
| `GET` | `/priorities` | Текущий порядок заявок пользователя |
| `PUT` | `/priorities` | Сохранить новый порядок `{ order: string[] }` |

### 7.3 Files

| Method | Path | Описание |
|--------|------|---------|
| `POST` | `/submissions/:id/diagram` | Загрузить PNG схемы |
| `GET` | `/submissions/:id/diagram` | Скачать PNG схемы |

### 7.4 Auth

| Method | Path | Описание |
|--------|------|---------|
| `POST` | `/auth/login` | Хардкод-логин (Итерация 1) |
| `GET` | `/auth/me` | Текущий пользователь |

### 7.5 Внутренние (для worker)

| Method | Path | Описание |
|--------|------|---------|
| `GET` | `/internal/submissions/:id` | Полные данные для worker |
| `PUT` | `/internal/submissions/:id/status` | Обновить статус + jira_key |

---

## 8. Модели данных

### Submission

```typescript
interface Submission {
  id: string;                    // UUID
  status: SubmissionStatus;
  createdAt: string;             // ISO 8601
  updatedAt: string;

  // Раздел 1: Общая информация
  authorName: string;
  department: Department;        // enum
  contact: string;
  title: string;

  // Раздел 2: Проблема
  problemDescription: string;
  affectedParties: AffectedParty[];  // enum[]

  // Раздел 3: Решение
  desiredSolution: string;
  businessRules: string;
  userStory: string;
  userStoryFormula: string;

  // Раздел 4: Ценность
  businessValue: string;         // текст
  bvScore: number;               // 1-7
  urgencyReason: string;
  ctScore: number;               // 1-7
  riskOpportunity: string;
  rrScore: number;               // 1-7
  justification: string;

  // AI
  aiResult?: 'PASS' | 'FAIL';
  aiGaps?: string[];

  // ZorroBPM
  zorroInstanceId?: string;

  // Jira
  jiraKey?: string;
  jiraAssignee?: string;

  // Приоритет
  priorityOrder?: number;        // 1 = наивысший
  priorityComment?: string;

  // Схема
  diagramUrl?: string;
}

type SubmissionStatus =
  | 'draft'
  | 'ai_failed'
  | 'submitted'
  | 'jira_created'
  | 'in_progress'
  | 'in_review'
  | 'done';

type Department =
  | 'contact_center'
  | 'retail_sales'
  | 'online_sales'
  | 'tech'
  | 'other';

type AffectedParty =
  | 'subscribers'
  | 'contact_center_operators'
  | 'branch_managers'
  | 'installers'
  | 'other';
```

---

## 9. Моки внешних сервисов

### 9.1 MockAIService

```typescript
// backend/src/services/mocks/MockAIService.ts
export class MockAIService implements IAIService {
  async validate(submission: Submission): Promise<AIValidationResult> {
    const gaps: string[] = [];

    if (!submission.title || submission.title.length < 5)
      gaps.push('Название задачи слишком короткое или не заполнено');
    if (!submission.problemDescription || submission.problemDescription.length < 100)
      gaps.push('Описание проблемы должно быть не менее 100 символов');
    if (!submission.desiredSolution || submission.desiredSolution.length < 50)
      gaps.push('Раздел «Ожидаемое решение» не заполнен');
    if (!submission.userStory)
      gaps.push('User Story не сформулирована');
    if (!submission.bvScore)
      gaps.push('Не указана оценка бизнес-ценности (BV)');
    if (!submission.ctScore)
      gaps.push('Не указана оценка срочности (CT)');
    if (!submission.justification || submission.justification.length < 30)
      gaps.push('Обоснование оценок не заполнено');

    return {
      result: gaps.length === 0 ? 'PASS' : 'FAIL',
      gaps
    };
  }
}
```

### 9.2 MockJiraService

```typescript
// backend/src/services/mocks/MockJiraService.ts
export class MockJiraService implements IJiraService {
  private ticketCounter = 1000;

  async createTicket(submission: Submission): Promise<JiraTicket> {
    await sleep(600); // симуляция сетевой задержки
    return {
      key: `BA-MOCK-${++this.ticketCounter}`,
      url: `https://jira.example.com/browse/BA-MOCK-${this.ticketCounter}`,
      status: 'To Do',
      assignee: null
    };
  }

  async getTicketStatus(key: string): Promise<JiraStatus> {
    await sleep(200);
    return { key, status: 'To Do', assignee: null };
  }
}
```

### 9.3 MockEmailService

```typescript
// backend/src/services/mocks/MockEmailService.ts
export class MockEmailService implements IEmailService {
  async sendAssigneeNotification(to: string, jiraKey: string, assignee: string) {
    console.log(`[EMAIL MOCK] To: ${to} | Jira: ${jiraKey} | Assignee: ${assignee}`);
  }
}
```

### 9.4 MockStorageService

```typescript
// backend/src/services/mocks/MockStorageService.ts
export class MockStorageService implements IStorageService {
  private store = new Map<string, Buffer>();

  async upload(key: string, data: Buffer): Promise<string> {
    this.store.set(key, data);
    return `/api/v1/files/${key}`;
  }

  async download(key: string): Promise<Buffer | null> {
    return this.store.get(key) ?? null;
  }
}
```

---

## 10. Переменные окружения

Файл `.env.example`:

```dotenv
# === Backend ===
NODE_ENV=development
PORT=3000

# ZorroBPM — реальный оркестратор
ZORROBPM_API=https://bpm.zorro.kt
ZORROBPM_PROCESS_KEY=ba-intake-process
ZORROBPM_AUTODEPLOY=true

# Моки (true = мок, false = реальный сервис)
JIRA_MOCK=true
AI_MOCK=true
STORAGE_MOCK=true
EMAIL_MOCK=true

# Реальные (Итерация 2 — заполнить когда готово)
JIRA_BASE_URL=
JIRA_TOKEN=
JIRA_PROJECT_KEY=BA
GEMINI_API_KEY=
MINIO_ENDPOINT=minio
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=

# Auth (Итерация 1: хардкод)
JWT_SECRET=dev-secret-change-in-prod

# DB (Итерация 2)
DATABASE_URL=postgresql://ba_user:ba_pass@postgres:5432/ba_tool

# Worker
RABBITMQ_URL=amqp://demo:demo@rabbitmq:5672/
BACKEND_INTERNAL_API=http://backend:3000
```

---

## 11. Структура проекта

```
BA AI Tool (Business 2 DO)/
│
├── PRD.md
├── TRD.md                          ← этот файл
├── docker-compose.yml              ← Итерация 1
├── docker-compose.iter2.yml        ← Итерация 2 (доп. сервисы)
├── .env.example
├── README.md
│
├── camunda/
│   └── ba-intake-process.bpmn     ← BPMN-процесс для ZorroBPM
│
├── backend/
│   ├── Dockerfile
│   ├── src/
│   │   ├── index.ts
│   │   ├── routes/
│   │   │   ├── submissions.ts
│   │   │   ├── priorities.ts
│   │   │   ├── files.ts
│   │   │   ├── auth.ts
│   │   │   └── internal.ts
│   │   ├── services/
│   │   │   ├── interfaces/
│   │   │   │   ├── IAIService.ts
│   │   │   │   ├── IJiraService.ts
│   │   │   │   ├── IStorageService.ts
│   │   │   │   └── IEmailService.ts
│   │   │   ├── mocks/
│   │   │   │   ├── MockAIService.ts
│   │   │   │   ├── MockJiraService.ts
│   │   │   │   ├── MockStorageService.ts
│   │   │   │   └── MockEmailService.ts
│   │   │   ├── real/                   ← Итерация 2
│   │   │   │   ├── GeminiAIService.ts
│   │   │   │   ├── JiraCloudService.ts
│   │   │   │   ├── MinIOStorageService.ts
│   │   │   │   └── SmtpEmailService.ts
│   │   │   ├── ZorroBpmService.ts      ← всегда реальный
│   │   │   └── ServiceFactory.ts      ← выбирает мок/реал по env
│   │   ├── store/
│   │   │   ├── InMemoryStore.ts       ← Итерация 1
│   │   │   └── PrismaStore.ts         ← Итерация 2
│   │   ├── middleware/
│   │   │   ├── auth.ts
│   │   │   └── errorHandler.ts
│   │   └── seed.ts                    ← загрузка submissions.json
│   ├── prisma/
│   │   └── schema.prisma
│   └── package.json
│
├── worker/
│   ├── Dockerfile
│   ├── src/
│   │   ├── index.ts                   ← connect RabbitMQ
│   │   └── handlers/
│   │       ├── validateAi.ts          ← ba_validate_ai queue
│   │       └── createJira.ts          ← ba_create_jira queue
│   └── package.json
│
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.tsx
│   │   │   ├── NewRequest.tsx         ← мультишаговая форма
│   │   │   ├── Priority.tsx           ← drag-and-drop
│   │   │   ├── Canvas.tsx             ← конструктор схем
│   │   │   └── Dashboard.tsx
│   │   ├── components/
│   │   │   ├── form/                  ← разделы 1–4
│   │   │   ├── StatusBadge.tsx
│   │   │   └── DragList.tsx
│   │   ├── api/
│   │   │   ├── submissions.ts
│   │   │   ├── priorities.ts
│   │   │   └── auth.ts
│   │   ├── hooks/
│   │   │   └── usePolling.ts          ← TanStack Query polling
│   │   └── main.tsx
│   └── package.json
│
└── seed/
    └── submissions.json               ← 5 синтетических заявок
```

---

## 12. ServiceFactory: переключение мок ↔ реальный

```typescript
// backend/src/services/ServiceFactory.ts
export function createAIService(): IAIService {
  return process.env.AI_MOCK === 'true'
    ? new MockAIService()
    : new GeminiAIService(process.env.GEMINI_API_KEY!);
}

export function createJiraService(): IJiraService {
  return process.env.JIRA_MOCK === 'true'
    ? new MockJiraService()
    : new JiraCloudService(process.env.JIRA_BASE_URL!, process.env.JIRA_TOKEN!);
}

export function createStorageService(): IStorageService {
  return process.env.STORAGE_MOCK === 'true'
    ? new MockStorageService()
    : new MinIOStorageService({ endpoint: process.env.MINIO_ENDPOINT! });
}

export function createEmailService(): IEmailService {
  return process.env.EMAIL_MOCK === 'true'
    ? new MockEmailService()
    : new SmtpEmailService({ host: process.env.SMTP_HOST!, port: +process.env.SMTP_PORT! });
}
```

---

## 13. ZorroBpmService

```typescript
// backend/src/services/ZorroBpmService.ts
// Всегда реальный — ZorroBPM доступен локально
const API = process.env.ZORROBPM_API!; // https://bpm.zorro.kt

export class ZorroBpmService {
  async deployProcess(bpmnXml: string): Promise<{ key: string; version: number }> {
    const r = await fetch(`${API}/process-definitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bpmn: bpmnXml })
    });
    return r.json();
  }

  async startInstance(submissionId: string, userId: string): Promise<string> {
    const r = await fetch(`${API}/process-instances`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        processDefinitionKey: process.env.ZORROBPM_PROCESS_KEY,
        variables: [
          { name: 'submissionId', value: submissionId, type: 'STRING' },
          { name: 'submittedBy',  value: userId,       type: 'STRING' }
        ]
      })
    });
    const { id } = await r.json();
    return id;
  }

  async completeServiceTask(taskId: string, variables: Record<string, string>): Promise<void> {
    await fetch(`${API}/service-tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        variables: Object.entries(variables).map(([name, value]) => ({
          name, value, type: 'STRING'
        }))
      })
    });
  }
}
```

---

## 14. Hardcoded пользователи (Итерация 1)

```typescript
// backend/src/store/users.ts
export const USERS = [
  { id: 'u1', email: 'business@demo.kz', password: 'demo',  role: 'business',    name: 'Бизнес Заказчик' },
  { id: 'u2', email: 'ba@demo.kz',       password: 'demo',  role: 'ba_analyst',  name: 'Алина Ким' },
  { id: 'u3', email: 'admin@demo.kz',    password: 'demo',  role: 'admin',       name: 'Администратор' },
];
```

---

## 15. Seed-данные (Итерация 1)

`seed/submissions.json` — 5 заявок:

```json
[
  {
    "id": "s1", "title": "Автоматизация сверки платежей",
    "status": "in_progress", "jiraKey": "BA-MOCK-1001",
    "jiraAssignee": "Алина Ким", "bvScore": 6, "ctScore": 5, "rrScore": 4,
    "department": "tech", "authorName": "Марат Досов"
  },
  {
    "id": "s2", "title": "Цифровой онбординг сотрудников",
    "status": "in_review", "jiraKey": "BA-MOCK-1002",
    "jiraAssignee": "Марат Досов", "bvScore": 5, "ctScore": 3, "rrScore": 5,
    "department": "retail_sales", "authorName": "Айгерим Байова"
  },
  {
    "id": "s3", "title": "Интеграция CRM с 1С",
    "status": "jira_created", "jiraKey": "BA-MOCK-1003",
    "jiraAssignee": null, "bvScore": 7, "ctScore": 6, "rrScore": 6,
    "department": "online_sales", "authorName": "Диас Сейткали"
  },
  {
    "id": "s4", "title": "Портал самообслуживания клиентов",
    "status": "ai_failed",
    "aiGaps": ["Описание проблемы слишком короткое", "User Story не сформулирована"],
    "department": "contact_center", "authorName": "Бизнес Заказчик"
  },
  {
    "id": "s5", "title": "Автоотчётность по KPI",
    "status": "done", "jiraKey": "BA-MOCK-1005",
    "jiraAssignee": "Алина Ким", "bvScore": 4, "ctScore": 2, "rrScore": 3,
    "department": "tech", "authorName": "Диас Сейткали"
  }
]
```

---

## 16. Флоу данных: от формы до Jira

```
1. Пользователь заполняет форму (4 раздела)
   └─▶ POST /api/v1/submissions  →  создаётся { status: "draft" }

2. Клик «Проверить»
   └─▶ POST /api/v1/submissions/:id/validate
       └─▶ ZorroBpmService.startInstance(submissionId)
           └─▶ ZorroBPM создаёт instance, запускает ServiceTask(ba_validate_ai)
               └─▶ RabbitMQ: zorrobpm.jobs.ba_validate_ai
                   └─▶ Worker: validateAi.ts
                       ├─▶ GET /internal/submissions/:id
                       ├─▶ MockAIService.validate()  →  {result, gaps}
                       └─▶ POST /service-tasks/{taskId}/complete  (ai_result, ai_gaps)
                           └─▶ ZorroBPM ExclusiveGateway:
                               ├─ FAIL → EndEvent  →  Worker: PUT /internal/.../status {ai_failed, gaps}
                               └─ PASS → ServiceTask(ba_create_jira)

3. При PASS: ServiceTask(ba_create_jira)
   └─▶ RabbitMQ: zorrobpm.jobs.ba_create_jira
       └─▶ Worker: createJira.ts
           ├─▶ GET /internal/submissions/:id
           ├─▶ MockJiraService.createTicket()  →  "BA-MOCK-XXXX"
           ├─▶ PUT /internal/.../status { jira_created, jiraKey: "BA-MOCK-XXXX" }
           └─▶ POST /service-tasks/{taskId}/complete

4. Frontend polling (TanStack Query, 10 сек интервал):
   └─▶ GET /api/v1/submissions/:id  →  видит статус jira_created + jiraKey
```

---

## 17. Нефункциональные требования (технические)

| Параметр | Итерация 1 | Итерация 2 |
|----------|-----------|-----------|
| Запуск | `docker compose up` | `docker compose -f docker-compose.yml -f docker-compose.iter2.yml up` |
| Время старта | < 60 сек | < 90 сек |
| Время отклика API | < 300 мс (мок) | < 500 мс (реальный) |
| Время AI-валидации | < 100 мс (мок) | < 15 сек (Gemini) |
| Платформа | Mac M1/M2/Intel (amd64 эмуляция для worker) | то же |
| Health-check | `GET /health` → `{ status: "ok" }` | то же + DB ping |

### Dockerfile специфика для Mac ARM

```dockerfile
# worker/Dockerfile — ZorroBPM образы amd64-only
# Worker сам node:20-alpine (multiarch), проблем нет
FROM --platform=linux/amd64 node:20-alpine
# НЕ нужно для нашего worker — node:20-alpine multiarch
# Нужно только если используем ZorroBPM Java-образы напрямую
```

---

## 18. Definition of Done (технический)

### Итерация 1
- [ ] `docker compose up` без ошибок на Mac M1/M2 и Intel
- [ ] `GET http://localhost:3000/health` → `200 OK`
- [ ] `GET http://localhost:5173` → React SPA загружается
- [ ] Логин с `business@demo.kz / demo` работает
- [ ] Dashboard показывает 5 заявок из seed с правильными статусами и цветами
- [ ] Форма (4 раздела) заполняется, валидация на клиенте работает
- [ ] POST `/submissions/:id/validate` запускает ZorroBPM процесс (проверить в Admin: `https://admin-bpm.zorro.kt`)
- [ ] Мок AI возвращает PASS/FAIL с gaps на русском
- [ ] Мок Jira возвращает `BA-MOCK-XXXX`
- [ ] Статус заявки меняется на `jira_created` и ключ появляется в дашборде
- [ ] Drag-and-drop приоритизация сохраняет порядок
- [ ] Canvas: добавить узел, соединить стрелкой, скачать PNG

### Итерация 2
- [ ] Переменная `JIRA_MOCK=false` + реальные credentials → карточка создаётся в Jira Cloud
- [ ] Переменная `AI_MOCK=false` + GEMINI_API_KEY → Gemini валидирует заявку
- [ ] PostgreSQL хранит все submissions после рестарта контейнеров
- [ ] MinIO хранит диаграммы (PNG)
- [ ] Polling статуса Jira каждые 5 минут обновляет дашборд

---

## 19. Закрытые технические вопросы (ответы из ZORRO.md)

| # | Вопрос | Решение |
|---|--------|---------|
| T1 | ZorroBPM доступен по HTTPS извне — нужен ли VPN? | **Не нужен.** ZorroBPM запущен локально на Mac Studio. Контейнеры нашего проекта джойнятся в `zorrobpm_default` (external network) и достигают движка по `http://api:80` (внутри сети) или `https://bpm.zorro.kt` (через Traefik, wildcard cert уже настроен). Worker использует `amqp://demo:demo@rabbitmq:5672/` — прямо внутри той же сети. |
| T2 | Jira Cloud или Server/DC? | **Не актуально для Итерации 1.** `JIRA_MOCK=true` — `MockJiraService` возвращает `BA-MOCK-XXXX`. Тип Jira уточнится к Итерации 2 — тогда реализуем `JiraCloudService.ts` под конкретный endpoint. |
| T3 | RabbitMQ Management UI нужен снаружи? | **Не нужен публиковать порты.** Worker джойнится в `zorrobpm_default` → достигает `rabbitmq:5672` напрямую без проброса портов. Для дебага: `docker exec zorrobpm-rabbitmq-1 rabbitmqctl list_queues name messages consumers`. |
| T4 | `docker compose up` ждёт готовности ZorroBPM-стека? | **Retry в коде.** ZorroBPM Spring Boot стартует ~40 сек (см. ZORRO.md Troubleshooting). `ZorroBpmService.deployProcess()` делает 5 попыток с 10-сек паузой при старте. Worker (amqplib) использует встроенный reconnect с `heartbeat: 60`. `depends_on` в compose не помогает для external networks. |
| T5 | Gemini API key — Cloud или AI Studio? | **Не актуально для Итерации 1.** `AI_MOCK=true` — `MockAIService` работает без ключа. К Итерации 2 — AI Studio (бесплатный tier). |

---

*PRD.md → **TRD.md** → Claude Code*
*ZorroBPM — реальный оркестратор, доступен на `https://bpm.zorro.kt/`. Jira и Gemini — моки до получения доступа.*
