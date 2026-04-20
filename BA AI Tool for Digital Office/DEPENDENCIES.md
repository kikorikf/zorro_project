# Dependencies

## Backend (`backend/package.json`)

### Runtime Dependencies

| Пакет               | Версия   | Назначение                              |
|---------------------|----------|-----------------------------------------|
| express             | ^4.18.2  | HTTP-фреймворк                          |
| jsonwebtoken        | ^9.0.2   | JWT-токены для аутентификации           |
| multer              | ^1.4.5-lts.1 | Загрузка файлов (multipart/form-data) |
| uuid                | ^9.0.0   | Генерация уникальных ID                 |
| axios               | ^1.6.2   | HTTP-клиент для вызовов ZorroBPM        |
| cors                | ^2.8.5   | CORS-заголовки                          |
| amqplib             | ^0.10.3  | AMQP-клиент для RabbitMQ                |
| @types/node         | ^20.10.5 | TypeScript-типы для Node.js             |

### Dev Dependencies

| Пакет               | Версия   | Назначение                              |
|---------------------|----------|-----------------------------------------|
| typescript          | ^5.3.2   | Компилятор TypeScript                   |
| tsx                 | ^4.6.2   | TypeScript runner (dev watch)           |
| @types/express      | ^4.17.21 | Типы Express                            |
| @types/jsonwebtoken | ^9.0.5   | Типы JWT                                |
| @types/multer       | ^1.4.11  | Типы Multer                             |
| @types/cors         | ^2.8.17  | Типы CORS                               |
| @types/amqplib      | ^0.10.4  | Типы amqplib                            |
| @types/uuid         | ^9.0.7   | Типы UUID                               |

---

## Frontend (`frontend/package.json`)

### Runtime Dependencies

| Пакет                    | Версия   | Назначение                                   |
|--------------------------|----------|----------------------------------------------|
| react                    | ^18.2.0  | UI-фреймворк                                 |
| react-dom                | ^18.2.0  | React DOM-рендер                             |
| react-router-dom         | ^6.21.0  | Клиентская маршрутизация                     |
| @tanstack/react-query    | ^5.14.0  | Серверный стейт-менеджмент (кэш, инвалидация)|
| react-hook-form          | ^7.49.0  | Управление формами                           |
| zod                      | ^3.22.4  | Валидация схем                               |
| @hookform/resolvers      | ^3.3.2   | Интеграция Zod + React Hook Form             |
| axios                    | ^1.6.2   | HTTP-клиент                                  |
| @dnd-kit/core            | ^6.1.0   | Drag-and-drop ядро                           |
| @dnd-kit/sortable        | ^8.0.0   | Сортируемые списки                           |
| @dnd-kit/utilities       | ^3.2.2   | Утилиты dnd-kit                              |
| lucide-react             | ^0.303.0 | SVG-иконки                                   |

### Dev Dependencies

| Пакет                        | Версия   | Назначение                              |
|------------------------------|----------|-----------------------------------------|
| vite                         | ^5.0.10  | Сборщик / dev-сервер                    |
| @vitejs/plugin-react         | ^4.2.1   | React Fast Refresh для Vite             |
| typescript                   | ^5.3.2   | Компилятор TypeScript                   |
| tailwindcss                  | ^3.4.0   | Utility-first CSS-фреймворк             |
| postcss                      | ^8.4.32  | CSS-постпроцессор                       |
| autoprefixer                 | ^10.4.16 | Автоматические вендорные префиксы       |
| @types/react                 | ^18.2.43 | TypeScript-типы React                   |
| @types/react-dom             | ^18.2.17 | TypeScript-типы ReactDOM                |

---

## Worker (`worker/package.json`)

### Runtime Dependencies

| Пакет    | Версия   | Назначение                    |
|----------|----------|-------------------------------|
| amqplib  | ^0.10.3  | AMQP-клиент для RabbitMQ      |
| axios    | ^1.6.2   | HTTP-клиент (вызовы Backend)  |
| uuid     | ^9.0.0   | Генерация ID                  |

### Dev Dependencies

| Пакет           | Версия   | Назначение                    |
|-----------------|----------|-------------------------------|
| typescript      | ^5.3.2   | Компилятор TypeScript         |
| tsx             | ^4.6.2   | TypeScript runner             |
| @types/amqplib  | ^0.10.4  | Типы amqplib                  |
| @types/node     | ^20.10.5 | Типы Node.js                  |
| @types/uuid     | ^9.0.7   | Типы UUID                     |

---

## Инфраструктура (Docker / внешние сервисы)

| Компонент     | Версия / Образ         | Назначение                                      |
|---------------|------------------------|-------------------------------------------------|
| Node.js       | 20 LTS (Alpine)        | Runtime для backend и worker                    |
| Nginx         | Alpine                 | Раздача frontend-сборки (SPA)                   |
| RabbitMQ      | 4.0.7                  | Message broker (AMQP)                           |
| PostgreSQL    | 18 (внутри ZorroBPM)   | СУБД для ZorroBPM (Итерация 2: и для backend)   |
| ZorroBPM      | external               | BPM-оркестратор (Camunda 7 / Zeebe 8-совместим) |

---

## Планируемые зависимости (Итерация 2)

| Пакет / Сервис   | Назначение                              |
|------------------|-----------------------------------------|
| @prisma/client   | ORM для PostgreSQL                      |
| prisma           | Миграции и schema                       |
| @google/generative-ai | Gemini 1.5 Flash API (AI-валидация)|
| MinIO SDK        | S3-совместимое хранилище файлов         |
| nodemailer       | Отправка email через SMTP               |

---

## Совместимость версий Node.js

Все три сервиса (backend, frontend build, worker) требуют **Node.js ≥ 20 LTS**.  
Локальная разработка: используйте `nvm use 20` или `.nvmrc` в корне каждого подпроекта.
