
import { useState } from 'react';

type SettingsTab = 'profile' | 'team';

export const Settings = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const [name, setName] = useState('Иван Петров');
  const [email, setEmail] = useState('ivan.petrov@company.ru');
  const [timezone, setTimezone] = useState('Europe/Moscow (UTC+3)');

  const [twoFactor, setTwoFactor] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showSessions, setShowSessions] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [photoName, setPhotoName] = useState('');

  const handlePhotoChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (file) {
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        alert('Можно загрузить только JPG или PNG.');
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        alert('Размер фотографии не должен превышать 2 МБ.');
        return;
      }

      setPhotoName(file.name);
    }
  };

  const handlePasswordChange = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      alert('Заполните все поля пароля.');
      return;
    }

    if (newPassword !== confirmPassword) {
      alert('Новые пароли не совпадают.');
      return;
    }

    if (newPassword.length < 8) {
      alert('Пароль должен содержать минимум 8 символов.');
      return;
    }

    alert('Изменение пароля будет доступно после подключения backend.');

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswordForm(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-dark-bg">
      {/* Заголовок */}
      <div className="shrink-0 border-b border-dark-border px-6 pt-5 md:px-8">
        <h1 className="text-xl font-semibold text-text-main">
          Настройки
        </h1>

        {/* Вкладки */}
        <div className="mt-4 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`border-b-2 px-4 pb-2.5 text-sm transition-colors ${
              activeTab === 'profile'
                ? 'border-accent text-text-main'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            Профиль
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`border-b-2 px-4 pb-2.5 text-sm transition-colors ${
              activeTab === 'team'
                ? 'border-accent text-text-main'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            Команда
          </button>
        </div>
      </div>

      {/* Содержимое */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 md:px-8">
        {activeTab === 'profile' ? (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">

            {/* Личные данные */}
            <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
              <h2 className="mb-5 text-xs font-semibold 
              uppercase tracking-wide text-text-muted">
                Личные данные
              </h2>

              {/* Фотография */}
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 
                items-center justify-center rounded-full 
                bg-dark-hover text-lg text-text-muted">
                  ИП
                </div>

                <div>
                  <label className="inline-flex h-8 cursor-pointer 
                  items-center rounded-md border border-dark-border 
                  bg-dark-hover px-3 text-xs text-text-main 
                  transition-colors hover:bg-dark-border">
                    Изменить фото

                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>

                  <p className="mt-1 text-[11px] text-text-muted">
                    {photoName || 'JPG/PNG до 2 МБ'}
                  </p>
                </div>
              </div>

              {/* Имя */}
              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted">
                  Имя
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-9 w-full rounded-md border 
                  border-dark-border bg-input-bg px-2.5 
                  text-sm text-text-main outline-none focus:border-accent"
                />
              </div>

              {/* Email */}
              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted">
                  Email
                </label>

                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-9 w-full rounded-md border 
                  border-dark-border bg-input-bg px-2.5 text-sm text-text-main outline-none focus:border-accent"
                />
              </div>

              {/* Часовой пояс */}
              <div>
                <label className="mb-2 block text-xs text-text-muted">
                  Часовой пояс
                </label>

                <select
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  className="h-9 w-full cursor-pointer rounded-md 
                  border border-dark-border bg-input-bg 
                  px-2.5 text-sm text-text-main outline-none focus:border-accent"
                >
                  <option value="Europe/Moscow (UTC+3)">
                    Europe/Moscow (UTC+3)
                  </option>

                  <option value="Europe/Berlin (UTC+1)">
                    Europe/Berlin (UTC+1)
                  </option>

                  <option value="Europe/Tallinn (UTC+2)">
                    Europe/Tallinn (UTC+2)
                  </option>

                  <option value="Asia/Almaty (UTC+5)">
                    Asia/Almaty (UTC+5)
                  </option>

                  <option value="Asia/Tashkent (UTC+5)">
                    Asia/Tashkent (UTC+5)
                  </option>
                </select>
              </div>
            </section>

            {/* Безопасность */}
            <section className="rounded-lg border 
            border-dark-border bg-dark-panel p-4">
              <h2 className="mb-4 text-xs font-semibold 
              uppercase tracking-wide text-text-muted">
                Безопасность
              </h2>

              {/* Пароль */}
              <div className="mb-5">
                <p className="mb-2 text-xs text-text-muted">
                  Пароль
                </p>

                <button
                  type="button"
                  onClick={() => setShowPasswordForm(!showPasswordForm)}
                  className="h-8 w-full rounded-md border border-dark-border 
                  bg-dark-panel text-xs text-text-main 
                  transition-colors hover:bg-dark-hover"
                >
                  {showPasswordForm ? 'Отмена' : 'Изменить пароль'}
                </button>

                {showPasswordForm && (
                  <div className="mt-3 space-y-3">
                    <input
                      type="password"
                      placeholder="Текущий пароль"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      className="h-9 w-full rounded-md border 
                      border-dark-border bg-input-bg px-3 text-sm 
                      text-text-main outline-none focus:border-accent"
                    />

                    <input
                      type="password"
                      placeholder="Новый пароль"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      className="h-9 w-full rounded-md border 
                      border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent"
                    />

                    <input
                      type="password"
                      placeholder="Повторите новый пароль"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      className="h-9 w-full rounded-md border 
                      border-dark-border bg-input-bg px-3 text-sm 
                      text-text-main outline-none focus:border-accent"
                    />

                    <button
                      type="button"
                      onClick={handlePasswordChange}
                      className="h-9 rounded-md bg-accent px-4 
                      text-xs font-semibold text-dark-bg hover:bg-[#388BFD]"
                    >
                      Сохранить пароль
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-dark-border" />

              {/* Двухфакторная аутентификация */}
              <div className="flex items-center justify-between gap-3 py-5">
                <div>
                  <p className="text-sm font-medium text-text-main">
                    Двухфакторная аутентификация
                  </p>

                  <p className="mt-1 text-xs text-text-muted">
                    Доп. код при входе
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setTwoFactor(!twoFactor)}
                  className={`shrink-0 rounded-md px-3 py-1 
                    text-xs font-medium ${
                    twoFactor
                      ? 'bg-[#123D25] text-[#3FB950]'
                      : 'bg-[#3D1D1D] text-[#F85149]'
                  }`}
                >
                  <span className="mr-1">●</span>
                  {twoFactor ? 'Вкл' : 'Выкл'}
                </button>
              </div>

              <div className="border-t border-dark-border" />

              {/* Активные сессии */}
              <div className="py-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-text-main">
                      Активные сессии
                    </p>

                    <p className="mt-1 text-xs text-text-muted">
                      Всего 2 устройства
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSessions(!showSessions)}
                    className="h-8 shrink-0 rounded-md border 
                    border-dark-border px-3 text-xs 
                    text-text-main transition-colors hover:bg-dark-hover"
                  >
                    {showSessions ? 'Скрыть' : 'Управлять'}
                  </button>
                </div>

                {showSessions && (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-md border border-dark-border p-3">
                      <p className="text-sm text-text-main">
                        Текущий браузер
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        Активная сессия
                      </p>
                      <span className="mt-2 inline-block text-xs text-[#3FB950]">
                        ● Текущее устройство
                      </span>
                    </div>

                    <div className="rounded-md border border-dark-border p-3">
                      <p className="text-sm text-text-main">
                        Другое устройство
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        Активная сессия
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Вкладка команды */
          <section className="max-w-3xl rounded-lg 
          border border-dark-border bg-dark-panel p-5">
            <h2 className="mb-5 text-xs font-semibold 
            uppercase tracking-wide text-text-muted">
              Команда
            </h2>

            <div className="space-y-4">
              {[
                ['Радыно Екатерина', 'Тимлид'],
                ['Гашкова Полина', 'Аналитик'],
                ['Канонерова Анастасия', 'Дизайнер'],
                ['Дарыбаева Розалина', 'Frontend-разработчик'],
                ['Протопопов Олег', 'Backend-разработчик'],
              ].map(([member, role]) => (
                <div
                  key={member}
                  className="flex items-center justify-between 
                  border-b border-dark-border pb-3 last:border-0"
                >
                  <span className="text-sm text-text-main">
                    {member}
                  </span>

                  <span className="text-xs text-text-muted">
                    {role}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
