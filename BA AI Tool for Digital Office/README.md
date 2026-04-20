# BA AI Tool for Digital Office

AI-powered Business Requirements Intake Portal. Позволяет бизнес-пользователям подавать IT-инициативы в структурированном виде, автоматически валидировать полноту требований через AI и создавать Jira-тикеты через BPM-оркестрацию.

---

## Быстрый старт (Docker Compose)

```bash
# 1. Клонировать / распаковать проект
cd "BA AI Tool for Digital Office"

# 2. Создать .env из шаблона
cp .env.example .env

# 3. Запустить
docker compose up --build
```

| Сервис        | URL                        |
|---------------|----------------------------|
| Frontend      | http://localhost:5173       |
| Backend API   | http://localhost:3000       |
| Health check  | http://localhost:3000/health|

> **Примечание:** Docker Compose использует внешнюю сеть `zorrobpm_default`. Если ZorroBPM не запущен — отключите `ba-worker` в `docker-compose.yml` или выставьте `AI_MOCK=true`, `JIRA_MOCK=true` в `.env` (уже выставлены по умолчанию в `.env.example`).

---

## Требования

| Инструмент        | Версия    |
|-------------------|-----------|
| Docker            | 24+       |
| Docker Compose    | v2.x+     |
| Node.js (dev)     | 20 LTS    |
| npm (dev)         | 10+       |

---

## Переменные окружения

Скопируйте `.env.example` в `.env` и отредактируйте при необходимости:

```ini
# BPM / Queue
ZORROBPM_API=https://bpm.zorro.kt
ZORROBPM_API_INTERNAL=http://api
RABBITMQ_URL=amqp://demo:demo@rabbitmq:5672/

# Auth
JWT_SECRET=dev-secret-change-in-prod

# Моки (Итерация 1 — всё в памяти, без внешних сервисов)
AI_MOCK=true
JIRA_MOCK=true
STORAGE_MOCK=true
EMAIL_MOCK=true

# Реальные интеграции (Итерация 2)
# GEMINI_API_KEY=
# JIRA_BASE_URL=
# JIRA_TOKEN=
# JIRA_PROJECT_KEY=BA
```

---

## Демо-пользователи

| Email                    | Пароль | Роль         |
|--------------------------|--------|--------------|
| business@example.com     | pass   | Бизнес-юзер  |
| analyst@example.com      | pass   | BA-аналитик  |
| admin@example.com        | pass   | Администратор|

---

## Локальная разработка (без Docker)

Запустите каждый сервис в отдельном терминале:

```bash
# Backend (порт 3000)
cd backend
npm install
npm run dev

# Frontend (порт 5173, HMR)
cd frontend
npm install
npm run dev

# Worker (требует работающий RabbitMQ)
cd worker
npm install
npm run dev
```

---

## Архитектура

```
React SPA (Vite + TypeScript)
        │ HTTP / Axios
        ▼
Express API (Node.js 20 + TypeScript)
        │ REST
        ▼
ZorroBPM Orchestrator ──► RabbitMQ ──► Worker
                                        ├── AI Validation (MockAIService / Gemini)
                                        └── Jira Integration (MockJiraService / Jira Cloud)
```

### Сервисы Docker Compose

| Контейнер    | Образ               | Порт    | Назначение            |
|--------------|---------------------|---------|-----------------------|
| ba-frontend  | nginx:alpine        | 5173:80 | React SPA             |
| ba-backend   | node:20-alpine      | 3000    | REST API              |
| ba-worker    | node:20-alpine      | —       | Обработчик очередей   |

---

## API (краткая справка)

```
POST   /api/v1/auth/login                  — авторизация
POST   /api/v1/auth/logout                 — выход

GET    /api/v1/submissions                 — список заявок
POST   /api/v1/submissions                 — создать заявку
GET    /api/v1/submissions/:id             — получить заявку
PATCH  /api/v1/submissions/:id             — обновить заявку
POST   /api/v1/submissions/:id/validate    — запустить AI-валидацию
POST   /api/v1/submissions/:id/submit      — отправить на согласование

GET    /api/v1/priorities                  — список по приоритету
POST   /api/v1/priorities                  — сохранить порядок

POST   /api/v1/submissions/:id/files       — загрузить файл
GET    /api/v1/submissions/:id/files/:fid  — скачать файл

GET    /health                             — статус сервиса
```

---

## Статусы заявок

| Статус        | Цвет    | Описание                    |
|---------------|---------|-----------------------------|
| `draft`       | серый   | Черновик                    |
| `ai_failed`   | красный | AI-валидация не пройдена    |
| `submitted`   | синий   | Отправлена                  |
| `jira_created`| голубой | Jira-тикет создан           |
| `in_progress` | синий   | В работе                    |
| `in_review`   | жёлтый  | На проверке                 |
| `done`        | зелёный | Завершена                   |

---

## Структура проекта

```
.
├── backend/            # Node.js / Express API
│   └── src/
│       ├── routes/     # auth, submissions, priorities, files
│       ├── services/   # ZorroBPM, AI, Jira (mock/real)
│       ├── middleware/ # JWT auth
│       └── store/      # InMemoryStore (Итерация 1)
├── frontend/           # React 18 + Vite + Tailwind
│   └── src/
│       ├── pages/      # Login, Dashboard, NewRequest, Priority, Canvas
│       ├── components/ # Layout, StatusBadge, Form
│       └── api/        # Axios клиент
├── worker/             # RabbitMQ consumer
│   └── src/handlers/   # validateAi, createJira
├── camunda/            # BPMN-процесс (Zeebe 8)
├── seed/               # Тестовые данные (5 заявок)
├── docker-compose.yml
├── .env.example
├── prd.md              # Продуктовые требования
├── TRD.md              # Технические требования
└── ZORRO.md            # Гид по интеграции с ZorroBPM
```

---

## Итерации разработки

| Итерация | Статус      | Ключевые фичи                                              |
|----------|-------------|-------------------------------------------------------------|
| 1 (MVP)  | ✅ Готова   | In-memory store, mock AI/Jira, ZorroBPM + RabbitMQ реальные |
| 2        | Планируется | PostgreSQL, Gemini API, Jira Cloud, MinIO                   |
| 3        | Планируется | SSO, RBAC, React Flow диаграммы, аудит-лог, тесты ≥70%     |
