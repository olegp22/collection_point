import { useState, type FormEvent } from 'react';
import { Hexagon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { login } from '../api/auth';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

//выносим повторяющиеся классы tailwind
const inputClass = "h-8.5 w-full rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent";
const labelClass = "mb-1.5 block text-xs text-text-muted";
const linkClass = "text-accent transition-colors hover:text-[#79C0FF]";

//выносим компонент логотипа (используется 3 раза в разных размерах)
const LogoIcon = ({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) => {
  const styles = {
    sm: { box: 'h-7 w-7 rounded-lg', icon: 'h-4.5 w-4.5' },
    md: { box: 'h-8 w-8 rounded-lg', icon: 'h-5 w-5' },
    lg: { box: 'h-11 w-11 rounded-xl', icon: 'h-6 w-6' },
  };
  const s = styles[size];
  return (
    <div className={`flex items-center justify-center bg-accent ${s.box}`}>
      <Hexagon className={`fill-dark-bg text-dark-bg ${s.icon}`} />
    </div>
  );
};

export const Login = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedNext = searchParams.get('next') ?? '';
  // возвращаем на исходную страницу (например, /join/КОД), только внутри сайта
  const nextPath = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/';
  const [email, setEmail] = useState('ivan.petrov@company.ru');
  const [password, setPassword] = useState('password123');
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');

    if (!email.trim() || !password.trim()) {
      setMessage('Заполните email и пароль.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email.trim(), password, remember);
      navigate(nextPath, { replace: true });
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? error.message
          : 'Не удалось подключиться к серверу. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full flex flex-col bg-dark-bg text-text-main overflow-hidden">

      {/*шапка*/}
      <Header showProfile={false} />

      {/*основная область*/}
      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-3">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#111B29_0%,#0D1117_55%,#0D1117_100%)]" />

        {/*карточка входа*/}
        <section className="relative z-10 my-auto w-full max-w-96 rounded-xl border border-dark-border bg-dark-bg/95 p-5 shadow-2xl md:p-6">
          <div className="mb-4 flex flex-col items-center text-center">
            <div className="mb-3">
              <LogoIcon size="lg" />
            </div>
            <h1 className="text-lg font-semibold text-text-main">Вход в TestCore</h1>
            <p className="mt-1 text-xs text-text-muted">Единый вход для студентов и организаторов</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {/*email*/}
            <div>
              <label className={labelClass}>Email или логин *</label>
              <input
                type="text"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Введите email или логин"
                required
                autoComplete="username"
                className={inputClass}
              />
            </div>

            {/*пароль*/}
            <div>
              <label className={labelClass}>Пароль *</label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Введите пароль"
                required
                autoComplete="current-password"
                className={inputClass}
              />
            </div>

            {/*код сотрудника применяется при регистрации, но не при входе*/}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs text-text-muted">Код сотрудника</label>
                <span className="text-[10px] text-text-muted">при регистрации</span>
              </div>
              <p className="text-[10px] text-text-muted">Для входа достаточно email и пароля.</p>
            </div>

            {/*запомнить и восстановление*/}
            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="h-3.5 w-3.5 cursor-pointer accent-accent"
                />
                Запомнить
              </label>
              <button
                type="button"
                onClick={() => setMessage('Для восстановления пароля обратитесь к администратору.')}
                className={`text-xs ${linkClass}`}
              >
                Забыли пароль?
              </button>
            </div>

            {/*сообщение*/}
            {message && (
              <div className="rounded-md border border-dark-border bg-dark-panel px-3 py-2 text-xs text-text-muted">
                {message}
              </div>
            )}

            {/*войти*/}
            <button type="submit" disabled={isSubmitting} className="mt-1 flex h-9.5 w-full items-center justify-center rounded-md bg-accent text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Входим...' : 'Войти'}
            </button>
          </form>

          {/*регистрация*/}
          <div className="mt-3 text-center text-xs text-text-muted">
            Нет аккаунта?{' '}
            <button type="button" onClick={() => navigate('/registration')} className={linkClass}>
              Зарегистрироваться
            </button>
          </div>
        </section>
      </main>

      {/*подвал*/}
      <Footer />

    </div>
  );
};