import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { ApiError, getAccessToken } from '../api/client';
import { joinTestingByInvite, type JoinTestingResult } from '../api/testings';

export const JoinTesting = () => {
  const { inviteCode = '' } = useParams();
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getAccessToken());
  const nextPath = encodeURIComponent(`/join/${inviteCode}`);

  const [result, setResult] = useState<JoinTestingResult | null>(null);
  const [error, setError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (!isLoggedIn || !inviteCode) return;
    let isMounted = true;
    setIsJoining(true);
    joinTestingByInvite(inviteCode)
      .then((joined) => {
        if (isMounted) setResult(joined);
      })
      .catch((requestError: unknown) => {
        if (!isMounted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось записаться на тестирование. Проверьте соединение.',
        );
      })
      .finally(() => {
        if (isMounted) setIsJoining(false);
      });
    return () => {
      isMounted = false;
    };
  }, [inviteCode, isLoggedIn]);

  const card = 'w-full max-w-md rounded-xl border border-dark-border bg-dark-panel p-7 text-center';

  return (
    <div className="flex h-screen flex-col items-center justify-center bg-dark-bg p-4 text-text-main">
      <div className={card}>
        <h1 className="mb-2 text-xl font-semibold">Тестирование testcore</h1>

        {!isLoggedIn && (
          <>
            <p className="mb-6 text-sm text-text-muted">
              Чтобы пройти тестирование, войдите в аккаунт или зарегистрируйтесь.
            </p>
            <div className="flex flex-col gap-2">
              <Link
                to={`/login?next=${nextPath}`}
                className="rounded-md bg-accent py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
              >
                Войти
              </Link>
              <Link
                to={`/registration?next=${nextPath}`}
                className="rounded-md border border-dark-border py-2 text-sm hover:bg-dark-hover"
              >
                Зарегистрироваться
              </Link>
            </div>
          </>
        )}

        {isLoggedIn && isJoining && (
          <p className="text-sm text-text-muted">Записываем вас на тестирование...</p>
        )}

        {isLoggedIn && error && (
          <p role="alert" className="rounded-md border border-[#5A2929] bg-[#3D2020] p-3 text-sm text-[#F85149]">
            {error}
          </p>
        )}

        {isLoggedIn && result && (
          <>
            <p className="mb-6 text-sm text-text-muted">
              {result.already_joined
                ? `Вы уже записаны на тестирование «${result.testing_name}».`
                : `Вы записаны на тестирование «${result.testing_name}».`}
            </p>
            <button
              type="button"
              onClick={() =>
                navigate(`/student?assignmentId=${result.assignment_id}`)
              }
              className="w-full rounded-md bg-accent py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
            >
              Перейти к тестированию
            </button>
          </>
        )}
      </div>
    </div>
  );
};