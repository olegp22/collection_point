# collection_point# collection_point

Запуск всего проекта (бэкенд + фронтенд + PostgreSQL) одной командой через Docker. Ставить базу данных на компьютер не нужно — она поднимается в контейнере.

## Требования
- Docker Desktop (или Docker Engine + Docker Compose)

## Запуск

```bash
docker compose up --build
```

Когда всё поднимется:
- Фронтенд: http://localhost:3000
- Бэкенд (Swagger): http://localhost:8000/docs

Остановить: `Ctrl+C`, либо `docker compose down`. Чтобы стереть базу полностью: `docker compose down -v`.

## Вход и регистрация администратора

При каждом старте бэкенд создаёт:

1. **Администратора по умолчанию:**
   - email: `admin@testcore.ru`
   - пароль: `admin12345`

2. **Коды для регистрации с ролью** (поле «код сотрудника» на странице регистрации):
   - `admin` — регистрация с ролью администратора
   - `teacher` — регистрация с ролью преподавателя

   Без кода (или с неверным) создаётся студент.

Пример: зарегистрируйтесь на http://localhost:3000/registration, укажите в поле кода `admin` — и получите роль администратора.

Можно поменять email/пароль админа и секретный ключ, создав файл `.env` рядом с `docker-compose.yml`:

```env
SECRET_KEY=длинная-случайная-строка
ADMIN_EMAIL=admin@testcore.ru
ADMIN_PASSWORD=свой-пароль
```

## Структура
- `backend/` — FastAPI + SQLAlchemy (`init_db.py` создаёт таблицы и админа при старте)
- `frontend/` — React + Vite, раздаётся через nginx
- `docker-compose.yml` — оркестрация: `db`, `backend`, `frontend`
