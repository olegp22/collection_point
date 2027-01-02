
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

import {
  getMyAssignments,
  getTestingAttempt,
  startTestingAttempt,
  type MyAssignmentItem,
} from '../api/studentStart';
import { getAccessDateInputValue } from '../dateUtils';

const formatAccessDate = (dateValue: string) => {
  const [year, month, day] = dateValue.split('-');
  return `${day}.${month}.${year}`;
};

const getAccessStatus = (assignment: MyAssignmentItem) => {
  const today = getAccessDateInputValue();
  if (assignment.start_date && today < assignment.start_date) {
    return {
      isOpen: false,
      message: `Доступ откроется ${formatAccessDate(assignment.start_date)}`,
    };
  }
  if (assignment.end_date && today > assignment.end_date) {
    return {
      isOpen: false,
      message: `Срок доступа завершился ${formatAccessDate(assignment.end_date)}`,
    };
  }
  return { isOpen: true, message: 'Доступно для прохождения' };
};

export const StudentStart = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const assignmentIdParam = searchParams.get('assignmentId');
  const selectedAssignmentId =
    assignmentIdParam && Number.isInteger(Number(assignmentIdParam))
      ? Number(assignmentIdParam)
      : null;

  const [assignments, setAssignments] = useState<MyAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAssignments = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await getMyAssignments();

        // Показываем только назначения, связанные с тестированием
        const availableAssignments = data.filter(
          (item) =>
            item.testing_id !== null &&
            item.testing_name !== null,
        );

        setAssignments(availableAssignments);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить тестирования.',
        );
      } finally {
        setLoading(false);
      }
    };

    loadAssignments();
  }, []);

  const handleStart = async (assignment: MyAssignmentItem) => {
    if (!assignment.testing_id || starting) return;

    try {
      setStarting(true);
      setError('');

      // Если попытка уже существует, продолжаем её
      const attempt = assignment.active_attempt_id
        ? await getTestingAttempt(assignment.active_attempt_id)
        : await startTestingAttempt(assignment.testing_id);

      if (!attempt.current_test_id) {
        throw new Error(
          'Не удалось определить текущий тест. Обратитесь к организатору.',
        );
      }

      // Сохраняем контекст попытки и выбранного назначения для возврата.
      const testQuery = new URLSearchParams({
        testingAttemptId: attempt.id,
        assignmentId: String(assignment.assignment_id),
      });

      navigate(`/student/test/${attempt.current_test_id}?${testQuery}`, {
        state: {
          assignmentId: assignment.assignment_id,
          testingAttemptId: attempt.id,
          testingId: attempt.testing_id,
          testingTestId: attempt.current_testing_test_id,
          testTitle: attempt.current_test_title,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось начать тестирование.',
      );
    } finally {
      setStarting(false);
    }
  };

  const availableAssignments = assignments.filter(
    (item) =>
      (item.testing_status === 'published' ||
        item.active_attempt_id !== null) &&
      (selectedAssignmentId === null ||
        item.assignment_id === selectedAssignmentId),
  );

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">

      {/* Шапка */}
      <Header />

      {/* Контент */}
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_center,#111B29_0%,#0D1117_55%,#0D1117_100%)] p-6">

        {loading ? (
          <div className="text-center text-sm text-text-muted">
            Загрузка тестирования...
          </div>
        ) : error && assignments.length === 0 ? (
          <div className="w-full max-w-150 rounded-xl border border-dark-border bg-dark-panel px-7 py-8 text-center sm:px-8">
            <p className="text-sm text-text-muted">{error}</p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-md bg-accent px-6 py-2 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
            >
              Повторить
            </button>
          </div>
        ) : availableAssignments.length > 0 ? (
          <div className="w-full max-w-150 space-y-4">

            {availableAssignments.map((assignment) => {
              const hasActiveAttempt = assignment.active_attempt_id !== null;
              const accessStatus = getAccessStatus(assignment);

              return (
                <section
                  key={assignment.assignment_id}
                  className="rounded-xl border border-dark-border bg-dark-panel px-7 py-8 sm:px-8"
                >
                {/* Название тестирования и только его основной тест */}
                <div>
                  <h1 className="text-2xl font-semibold text-text-main">
                    {assignment.testing_name}
                  </h1>

                  <p className="mt-1 text-sm text-text-muted">
                    Основной тест: {assignment.test_title || 'не указан'}
                  </p>
                </div>

                {(assignment.testing_description ||
                  assignment.test_description) && (
                  <>
                    <div className="my-5 border-t border-dark-border" />

                    {assignment.testing_description && (
                      <div>
                        <h2 className="mb-3 text-sm font-semibold text-text-main">
                          Описание тестирования
                        </h2>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-text-muted">
                          {assignment.testing_description}
                        </p>
                      </div>
                    )}

                    {assignment.test_description && (
                      <div className={assignment.testing_description ? 'mt-4' : ''}>
                        <h2 className="mb-3 text-sm font-semibold text-text-main">
                          Описание основного теста
                        </h2>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-text-muted">
                          {assignment.test_description}
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Разделитель */}
                <div className="my-5 border-t border-dark-border" />

                {/* Инструкция основного теста */}
                <div>
                  <h2 className="mb-3 text-sm font-semibold text-text-main">
                    Инструкция
                  </h2>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-text-muted">
                    {assignment.test_instruction || 'Инструкция не указана.'}
                  </p>
                </div>

                {/* Разделитель */}
                <div className="my-5 border-t border-dark-border" />

                {/* Информация о тестировании */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-text-muted">
                  <span>
                    {hasActiveAttempt
                      ? 'Есть незавершённая попытка'
                      : accessStatus.message}
                  </span>
                </div>

                {/* Ошибка начала тестирования */}
                {error && (
                  <p className="mt-4 text-center text-xs text-red-400">
                    {error}
                  </p>
                )}

                {/* Кнопка начала */}
                <div className="mt-5 flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => handleStart(assignment)}
                    disabled={
                      starting ||
                      !assignment.test_id ||
                      (!hasActiveAttempt && !accessStatus.isOpen)
                    }
                    className="flex h-10 w-full max-w-51 items-center justify-center rounded-md bg-accent px-8 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {starting
                      ? 'Загрузка...'
                      : !assignment.test_id
                        ? 'Основной тест не настроен'
                        : hasActiveAttempt
                          ? 'Продолжить тестирование'
                          : accessStatus.isOpen
                            ? 'Начать тестирование'
                            : 'Доступ закрыт'}
                  </button>
                </div>

                </section>
              );
            })}

          </div>
        ) : (
          <section className="w-full max-w-150 rounded-xl border border-dark-border bg-dark-panel px-7 py-8 text-center sm:px-8">
            <h1 className="text-xl font-semibold text-text-main">
              Нет доступных тестирований
            </h1>

            <p className="mt-2 text-sm text-text-muted">
              Сейчас у вас нет назначенных тестирований.
            </p>
          </section>
        )}

      </main>

      {/* Подвал */}

      <Footer />

    </div>
  );
};
