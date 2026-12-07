
import { useState } from 'react';
import { Header } from '../components/Header';

export const Login = () => {
  const [email, setEmail] = useState('ivan.petrov@company.ru');
  const [password, setPassword] = useState('password123');
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('Авторизация пока не подключена к серверу.');
  };

  return (
    <div className="flex h-screen min-h-150 flex-col overflow-hidden bg-dark-bg text-text-main">

      {/* Шапка */}
      <Header />

      {/* Основная область */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto px-4">

        {/* Фоновое свечение */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#111B2A_0%,#0D1117_65%)]" />

        {/* Карточка входа */}
        <div className="relative z-10 w-full max-w-93 rounded-xl border border-dark-border bg-dark-panel p-7.5 shadow-xl">

          {/* Логотип */}
          <div className="mb-5 flex flex-col items-center">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent">
              <svg viewBox="0 0 24 24" className="h-6 w-6">
                <polygon
                  points="12,2 20,7 20,17 12,22 4,17 4,7"
                  fill="#0D1117"
                />
              </svg>
            </div>

            <h1 className="mt-4 text-lg font-semibold">
              Вход в TestCore
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              Панель организатора тестирований
            </p>
          </div>

          {/* Форма */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">

            {/* Email */}
            <div>
              <label className="mb-1.5 block text-xs text-text-muted">
                Email
              </label>

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Введите email"
                required
                className="h-7.5 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none transition-colors placeholder:text-text-muted focus:border-accent"
              />
            </div>

            {/* Пароль */}
            <div>
              <label className="mb-1.5 block text-xs text-text-muted">
                Пароль
              </label>

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Введите пароль"
                required
                className="h-7.5 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none transition-colors placeholder:text-text-muted focus:border-accent"
              />
            </div>

            {/* Запомнить и восстановление */}
            <div className="flex items-center justify-between">

              <label className="flex cursor-pointer items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-accent"
                />
                Запомнить
              </label>

              <button
                type="button"
                onClick={() => setMessage('Для восстановления пароля обратитесь к администратору.')}
                className="text-xs text-accent transition-colors hover:text-white"
              >
                Забыли пароль?
              </button>
            </div>

            {/* Сообщение */}
            {message && (
              <p className="text-xs text-[#F0883E]">
                {message}
              </p>
            )}

            {/* Войти */}
            <button
              type="submit"
              className="mt-2 h-9.5 w-full rounded-md bg-accent text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
            >
              Войти
            </button>
          </form>

          {/* Разделитель */}
          <div className="my-6 flex items-center gap-3">

            <div className="h-px flex-1 bg-dark-border" />

            <span className="text-xs text-text-muted">
              или
            </span>

            <div className="h-px flex-1 bg-dark-border" />
          </div>

          {/* SSO */}
          <button
            type="button"
            onClick={() => setMessage('Вход через SSO пока не настроен.')}
            className="h-9.5 w-full rounded-md border border-dark-border bg-transparent text-xs text-text-main transition-colors hover:border-accent hover:bg-dark-hover"
          >
            Войти через SSO
          </button>

          {/* Контакт администратора */}
          <p className="mt-4 text-center text-[11px] text-text-muted">
            Нет аккаунта?{' '}
            <a
              href="mailto:admin@testcore.ru"
              className="text-accent hover:underline"
            >
              Связаться с администратором
            </a>
          </p>
        </div>
      </main>

      {/* Футер */}
      <footer className="flex min-h-33.5 shrink-0 items-center border-t border-dark-hover bg-dark-bg px-6 py-4">

        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between">

          {/* Логотип */}
          <div className="flex shrink-0 items-center gap-2.5">

            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent">
              <svg viewBox="0 0 24 24" className="h-5 w-5">
                <polygon
                  points="12,2 20,7 20,17 12,22 4,17 4,7"
                  fill="#0D1117"
                />
              </svg>
            </div>

            <span className="text-sm font-semibold">
              testcore
            </span>
          </div>

          {/* Команда */}
          <div className="text-center text-[11px] leading-5 text-text-muted">

            <p>
              Тимлид: Радыно Екатерина; Аналитик: Гашкова Полина;
              Дизайнер: Канонерова Анастасия;
            </p>

            <p>
              Frontend-разработчик: Дарыбаева Розалина;
              Backend-разработчик: Протопопов Олег.
            </p>

            <p className="mt-1 text-[#6E7681]">
              ©Testcore 2026
            </p>
          </div>

          <div className="w-8 shrink-0" />
        </div>
      </footer>
    </div>
  );
};
