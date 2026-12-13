
import { useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError, getAccessToken } from '../api/client';
import { getMyProfile, type UserProfile } from '../api/users';

export const Header = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!getAccessToken()) return;

    let isMounted = true;

    getMyProfile()
      .then((userProfile) => {
        if (isMounted) setProfile(userProfile);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        setProfileError(
          error instanceof ApiError
            ? error.message
            : 'Не удалось загрузить профиль.',
        );
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const profileLabel = profile
    ? `${profile.name} ${profile.surname}`
    : profileError
      ? `Не удалось загрузить профиль: ${profileError}`
      : 'Профиль';
  const initials = profile
    ? `${profile.name[0] ?? ''}${profile.surname[0] ?? ''}`.toUpperCase()
    : 'ИП';

  return (
    <header className="h-17 shrink-0 flex items-center justify-between 
    px-7 border-b border-dark-border bg-[#161B22] relative z-20">

      {/* Логотип */}
      <div className="flex items-center gap-3 min-w-55">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <polygon
              points="12,2 20,7 20,17 12,22 4,17 4,7"
              fill="#0D1117"
            />
          </svg>
        </div>

        <span className="font-semibold text-base">
          testcore
        </span>
      </div>

      {/* Поиск */}
      <div className="absolute left-1/2 -translate-x-1/2 w-[min(40%,650px)]">
        <input
          type="text"
          placeholder="Поиск..."
          className="w-full h-9.75 bg-input-bg border border-dark-border 
          rounded-lg pl-3 pr-4 text-sm text-text-main placeholder:text-[#6E7681] 
          outline-none focus:border-accent"
        />
      </div>

      {/* Правая часть */}
      <div className="flex items-center gap-5 min-w-25 justify-end">

        <button
          type="button"
          aria-label="Помощь"
          className="text-text-main hover:text-accent"
        >
          <HelpCircle className="w-5 h-5" />
        </button>

        <button
          type="button"
          aria-label={profileLabel}
          title={profileLabel}
          onClick={() => navigate('/settings')}
          className="w-9 h-9 rounded-full border border-dark-border 
          bg-dark-hover text-xs text-text-muted hover:border-accent"
        >
          {initials}
        </button>

      </div>

    </header>
  );
};
