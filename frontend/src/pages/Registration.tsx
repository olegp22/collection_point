import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { register } from '../api/auth';

//выносим повторяющиеся классы
const inputClass = "h-8.5 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none focus:border-accent";
const labelClass = "mb-1 block text-xs text-text-muted";
const linkClass = "text-accent hover:underline";

//выносим компонент логотипа (используется 3 раза в разных размерах)
const LogoIcon = ({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) => {
  const styles = {
    sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-5 w-5' },
    md: { box: 'h-9 w-9 rounded-lg', icon: 'h-6 w-6' },
    lg: { box: 'h-12 w-12 rounded-xl', icon: 'h-7 w-7' },
  };
  const s = styles[size];
  return (
    <div className={`flex items-center justify-center bg-accent ${s.box}`}>
      <svg viewBox="0 0 24 24" className={s.icon}>
        <polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="#0D1117" />
      </svg>
    </div>
  );
};

export const Registration = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedNext = searchParams.get('next') ?? '';
  // возвращаем на исходную страницу (например, /join/КОД), только внутри сайта
  const nextPath = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/';
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [patronymic, setPatronymic] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Пароль должен содержать минимум 8 символов.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    if (!agree) {
      setError('Необходимо согласиться с условиями использования.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        surname: surname.trim(),
        patronymic: patronymic.trim(),
        email: email.trim(),
        password,
        employee_code: employeeCode.trim() || null,
      });
      navigate(nextPath, { replace: true });
    } catch (registrationError) {
      setError(
        registrationError instanceof ApiError
          ? registrationError.message
          : 'Не удалось подключиться к серверу. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen min-h-0 flex-col overflow-hidden bg-dark-bg text-text-main">

      {/*шапка*/}
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-dark-border bg-dark-panel px-5 md:px-7">
        <div className="flex min-w-0 items-center gap-2.5">
          <LogoIcon size="sm" />
          <span className="text-base font-semibold">testcore</span>
        </div>

        {/*поиск*/}
        <div className="absolute left-1/2 hidden w-[min(40%,560px)] -translate-x-1/2 sm:block">
          <input
            type="text"
            placeholder="Поиск..."
            className="h-8.5 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
          />
        </div>

        <div className="flex items-center gap-5">
          <button type="button" aria-label="Помощь" className="text-sm text-text-main hover:text-accent">
            ?
          </button>
          <button type="button" aria-label="Профиль" className="flex h-8 w-8 items-center justify-center rounded-full border border-dark-border bg-dark-hover text-xs text-text-muted">
            ИП
          </button>
        </div>
      </header>

      {/*основная область*/}
      <main className="flex min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <section className="m-auto w-full max-w-105 rounded-xl border border-dark-border bg-dark-bg px-7 py-7 shadow-xl">

          {/*логотип и заголовок*/}
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-4">
              <LogoIcon size="lg" />
            </div>
            <h1 className="text-xl font-semibold text-text-main">Создать аккаунт</h1>
            <p className="mt-1 text-sm text-text-muted">Регистрация в TestCore</p>
          </div>

          {/*форма*/}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {/*ФИО*/}
            <div>
              <label className={labelClass} htmlFor="registration-name">Имя *</label>
              <input id="registration-name" type="text" autoComplete="given-name" pattern="[A-Za-zА-Яа-яЁё]+" title="Используйте только латинские или русские буквы" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Иван" className={inputClass} />
            </div>

            <div>
              <label className={labelClass} htmlFor="registration-surname">Фамилия *</label>
              <input id="registration-surname" type="text" autoComplete="family-name" pattern="[A-Za-zА-Яа-яЁё]+" title="Используйте только латинские или русские буквы" required value={surname} onChange={(event) => setSurname(event.target.value)} placeholder="Петров" className={inputClass} />
            </div>

            <div>
              <label className={labelClass} htmlFor="registration-patronymic">Отчество *</label>
              <input id="registration-patronymic" type="text" autoComplete="additional-name" pattern="[A-Za-zА-Яа-яЁё]+" title="Используйте только латинские или русские буквы" required value={patronymic} onChange={(event) => setPatronymic(event.target.value)} placeholder="Иванович" className={inputClass} />
            </div>

            {/*email*/}
            <div>
              <label className={labelClass} htmlFor="registration-email">Email *</label>
              <input id="registration-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="example@company.ru" className={inputClass} />
            </div>

            {/*пароль*/}
            <div>
              <label className={labelClass} htmlFor="registration-password">Пароль *</label>
              <input id="registration-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Введите пароль" className={inputClass} />
              <p className="mt-1 text-[10px] text-text-muted">Минимум 8 символов</p>
            </div>

            {/*повтор пароля*/}
            <div>
              <label className={labelClass} htmlFor="registration-confirm-password">Повторите пароль *</label>
              <input id="registration-confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Повторите пароль" className={inputClass} />
            </div>

            {/*код сотрудника*/}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-text-main">Код сотрудника</label>
                <span className="text-[10px] text-text-muted">необязательно</span>
              </div>
              <input type="text" value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} placeholder="Придумайте свой код" className={`${inputClass} placeholder:text-[#6E7681]`} />
              <p className="mt-1 text-[10px] text-text-muted">Действующий код назначит роль сотрудника; без него создаётся аккаунт студента.</p>
            </div>

            {/*согласие*/}
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-5 text-text-muted">
              <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent" />
              <span>
                Я согласен с <a href="#" className={linkClass}>условиями использования</a> и <a href="#" className={linkClass}>политикой конфиденциальности</a>
              </span>
            </label>

            {/*ошибка*/}
            {error && (
              <p className="rounded-md border border-[#5A2929] bg-[#3D2020] px-3 py-2 text-xs text-[#F85149]">
                {error}
              </p>
            )}

            {/*кнопка регистрации*/}
            <button type="submit" disabled={isSubmitting} className="mt-1 h-10 w-full rounded-md bg-accent text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Регистрируем...' : 'Зарегистрироваться'}
            </button>

            {/*переход ко входу*/}
            <p className="pt-1 text-center text-xs text-text-muted">
              Уже есть аккаунт? <Link to="/login" className={linkClass}>Войти</Link>
            </p>
          </form>

        </section>
      </main>

      {/*подвал*/}
      <footer className="flex min-h-35 shrink-0 items-center border-t border-dark-border bg-dark-panel px-5 py-4">
        <div className="mx-auto flex w-full max-w-400 items-center justify-between">
          
          {/*логотип*/}
          <div className="flex shrink-0 items-center gap-2.5">
            <LogoIcon size="md" />
            <span className="text-base font-semibold">testcore</span>
          </div>

          {/*информация о команде*/}
          <div className="text-center text-[11px] leading-5 text-text-muted">
            <p>Тимлид: Радыно Екатерина; Аналитик: Гашкова Полина; Дизайнер: Канонерова Анастасия;</p>
            <p>Frontend-разработчик: Дарыбаева Розалина; Backend-разработчик: Протопопов Олег.</p>
            <p className="mt-1 text-[#6E7681]">@Testcore 2026</p>
          </div>

          <div className="w-9 shrink-0" />

        </div>
      </footer>

    </div>
  );
};