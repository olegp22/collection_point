import { useEffect, useState, type ChangeEvent } from 'react';
import { ApiError } from '../api/client';
import { getMyProfile, updateMyProfile } from '../api/users';

type SettingsTab = 'profile' | 'team';

//выносим повторяющиеся классы tailwind
const sectionClass = "rounded-lg border border-dark-border bg-dark-panel p-4";
const titleClass = "mb-5 text-xs font-semibold uppercase tracking-wide text-text-muted";
const inputBaseClass = "h-9 w-full rounded-md border border-dark-border bg-input-bg text-sm text-text-main outline-none focus:border-accent";
const inputClass = `${inputBaseClass} px-2.5`;
const passwordInputClass = `${inputBaseClass} px-3`;

//выносим данные для рендеринга
const tabs: { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Профиль' },
  { id: 'team', label: 'Команда' },
];

const teamMembers = [
  ['Радыно Екатерина', 'Тимлид'],
  ['Гашкова Полина', 'Аналитик'],
  ['Канонерова Анастасия', 'Дизайнер'],
  ['Дарыбаева Розалина', 'Frontend-разработчик'],
  ['Протопопов Олег', 'Backend-разработчик'],
];

const activeSessions = [
  { title: 'Текущий браузер', isCurrent: true },
  { title: 'Другое устройство', isCurrent: false },
];

export const Settings = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [patronymic, setPatronymic] = useState('');
  const [email, setEmail] = useState('');
  const [timezone, setTimezone] = useState('Europe/Moscow (UTC+3)');
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [hasLoadedProfile, setHasLoadedProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [twoFactor, setTwoFactor] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showSessions, setShowSessions] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [photoName, setPhotoName] = useState('');

  useEffect(() => {
    let isMounted = true;

    getMyProfile()
      .then((profile) => {
        if (!isMounted) return;
        setName(profile.name);
        setSurname(profile.surname);
        setPatronymic(profile.patronymic);
        setEmail(profile.email);
        setHasLoadedProfile(true);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        setProfileError(
          error instanceof ApiError
            ? error.message
            : 'Не удалось загрузить профиль. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted) setIsProfileLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleProfileSave = async () => {
    setProfileError('');
    setProfileMessage('');

    if (!name.trim() || !surname.trim() || !patronymic.trim() || !email.trim()) {
      setProfileError('Заполните имя, фамилию, отчество и email.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const profile = await updateMyProfile({
        name: name.trim(),
        surname: surname.trim(),
        patronymic: patronymic.trim(),
        email: email.trim(),
      });
      setName(profile.name);
      setSurname(profile.surname);
      setPatronymic(profile.patronymic);
      setEmail(profile.email);
      setProfileMessage('Изменения профиля сохранены.');
    } catch (error) {
      setProfileError(
        error instanceof ApiError
          ? error.message
          : 'Не удалось сохранить профиль. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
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
      {/*заголовок и вкладки*/}
      <div className="shrink-0 border-b border-dark-border px-6 pt-5 md:px-8">
        <h1 className="text-xl font-semibold text-text-main">Настройки</h1>

        <div className="mt-4 flex items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-4 pb-2.5 text-sm transition-colors ${
                activeTab === tab.id
                  ? 'border-accent text-text-main'
                  : 'border-transparent text-text-muted hover:text-text-main'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/*содержимое*/}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 md:px-8">
        {activeTab === 'profile' ? (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">

            {/*личные данные*/}
            <section className={sectionClass}>
              <h2 className={titleClass}>Личные данные</h2>

              {/*фотография*/}
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-dark-hover text-lg text-text-muted">
                  {`${name[0] ?? ''}${surname[0] ?? ''}`}
                </div>
                <div>
                  <label className="inline-flex h-8 cursor-pointer items-center rounded-md border border-dark-border bg-dark-hover px-3 text-xs text-text-main transition-colors hover:bg-dark-border">
                    Изменить фото
                    <input type="file" accept="image/png,image/jpeg" onChange={handlePhotoChange} className="hidden" />
                  </label>
                  <p className="mt-1 text-[11px] text-text-muted">{photoName || 'JPG/PNG до 2 МБ'}</p>
                </div>
              </div>

              {isProfileLoading && (
                <p className="mb-4 text-xs text-text-muted">Загружаем профиль...</p>
              )}
              {profileError && (
                <p role="alert" className="mb-4 rounded-md border border-[#5A2929] bg-[#3D2020] px-3 py-2 text-xs text-[#F85149]">
                  {profileError}
                </p>
              )}
              {profileMessage && (
                <p role="status" className="mb-4 rounded-md border border-[#245B3A] bg-[#10251B] px-3 py-2 text-xs text-[#3FB950]">
                  {profileMessage}
                </p>
              )}

              {/*ФИО*/}
              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted" htmlFor="profile-name">Имя</label>
                <input id="profile-name" type="text" value={name} onChange={(e) => setName(e.target.value)} disabled={isProfileLoading} className={inputClass} />
              </div>

              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted" htmlFor="profile-surname">Фамилия</label>
                <input id="profile-surname" type="text" value={surname} onChange={(e) => setSurname(e.target.value)} disabled={isProfileLoading} className={inputClass} />
              </div>

              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted" htmlFor="profile-patronymic">Отчество</label>
                <input id="profile-patronymic" type="text" value={patronymic} onChange={(e) => setPatronymic(e.target.value)} disabled={isProfileLoading} className={inputClass} />
              </div>

              {/*email*/}
              <div className="mb-4">
                <label className="mb-2 block text-xs text-text-muted" htmlFor="profile-email">Email</label>
                <input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isProfileLoading} className={inputClass} />
              </div>

              {/*часовой пояс*/}
              <div>
                <label className="mb-2 block text-xs text-text-muted">Часовой пояс</label>
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="Europe/Moscow (UTC+3)">Europe/Moscow (UTC+3)</option>
                  <option value="Europe/Berlin (UTC+1)">Europe/Berlin (UTC+1)</option>
                  <option value="Europe/Tallinn (UTC+2)">Europe/Tallinn (UTC+2)</option>
                  <option value="Asia/Almaty (UTC+5)">Asia/Almaty (UTC+5)</option>
                  <option value="Asia/Tashkent (UTC+5)">Asia/Tashkent (UTC+5)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleProfileSave}
                disabled={!hasLoadedProfile || isSavingProfile}
                className="mt-5 h-9 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingProfile ? 'Сохраняем...' : 'Сохранить профиль'}
              </button>
            </section>

            {/*безопасность*/}
            <section className={sectionClass}>
              <h2 className={titleClass}>Безопасность</h2>

              {/*пароль*/}
              <div className="mb-5">
                <p className="mb-2 text-xs text-text-muted">Пароль</p>
                <button
                  type="button"
                  onClick={() => setShowPasswordForm(!showPasswordForm)}
                  className="h-8 w-full rounded-md border border-dark-border bg-dark-panel text-xs text-text-main transition-colors hover:bg-dark-hover"
                >
                  {showPasswordForm ? 'Отмена' : 'Изменить пароль'}
                </button>

                {showPasswordForm && (
                  <div className="mt-3 space-y-3">
                    <input type="password" placeholder="Текущий пароль" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={passwordInputClass} />
                    <input type="password" placeholder="Новый пароль" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={passwordInputClass} />
                    <input type="password" placeholder="Повторите новый пароль" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={passwordInputClass} />
                    <button type="button" onClick={handlePasswordChange} className="h-9 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg hover:bg-[#388BFD]">
                      Сохранить пароль
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-dark-border" />

              {/*двухфакторная аутентификация*/}
              <div className="flex items-center justify-between gap-3 py-5">
                <div>
                  <p className="text-sm font-medium text-text-main">Двухфакторная аутентификация</p>
                  <p className="mt-1 text-xs text-text-muted">Доп. код при входе</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTwoFactor(!twoFactor)}
                  className={`shrink-0 rounded-md px-3 py-1 text-xs font-medium ${
                    twoFactor ? 'bg-[#123D25] text-[#3FB950]' : 'bg-[#3D1D1D] text-[#F85149]'
                  }`}
                >
                  <span className="mr-1">●</span>
                  {twoFactor ? 'Вкл' : 'Выкл'}
                </button>
              </div>

              <div className="border-t border-dark-border" />

              {/*активные сессии*/}
              <div className="py-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-text-main">Активные сессии</p>
                    <p className="mt-1 text-xs text-text-muted">Всего 2 устройства</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSessions(!showSessions)}
                    className="h-8 shrink-0 rounded-md border border-dark-border px-3 text-xs text-text-main transition-colors hover:bg-dark-hover"
                  >
                    {showSessions ? 'Скрыть' : 'Управлять'}
                  </button>
                </div>

                {showSessions && (
                  <div className="mt-4 space-y-3">
                    {activeSessions.map((session, idx) => (
                      <div key={idx} className="rounded-md border border-dark-border p-3">
                        <p className="text-sm text-text-main">{session.title}</p>
                        <p className="mt-1 text-xs text-text-muted">Активная сессия</p>
                        {session.isCurrent && (
                          <span className="mt-2 inline-block text-xs text-[#3FB950]">● Текущее устройство</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /*вкладка команды*/
          <section className="max-w-3xl rounded-lg border border-dark-border bg-dark-panel p-5">
            <h2 className={titleClass}>Команда</h2>
            <div className="space-y-4">
              {teamMembers.map(([member, role]) => (
                <div key={member} className="flex items-center justify-between border-b border-dark-border pb-3 last:border-0">
                  <span className="text-sm text-text-main">{member}</span>
                  <span className="text-xs text-text-muted">{role}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};