import { useNavigate } from 'react-router-dom';

import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

import { mockTestsLibraryData, type TestLibraryItem } from '../data/testsLibrary';

// Данные тестирования
const test: TestLibraryItem | undefined = mockTestsLibraryData[0];

const DEFAULT_INSTRUCTION = `1. Внимательно читайте условия.
2. На тест отводится 30 минут.
3. Можно возвращаться к вопросам.
4. Обязательные отмечены ★.`;

const speciality = test?.speciality ?? 'Аналитик';
const instruction = test?.instruction ?? DEFAULT_INSTRUCTION;
const timeLimitMin = 30;
const passingScore = 70;
const attemptText = 'попытка 1 из 1';

export const StudentStart = () => {
  const navigate = useNavigate();

  const handleStart = () => {
    if (!test) return;
    navigate(`/student/test/${test.id}`);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">

      {/* Шапка — та же, что в DashboardLayout */}
      <Header />

      {/* Контент — без сайдбара */}
      <main className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_center,#111B29_0%,#0D1117_55%,#0D1117_100%)] p-6">

        {test ? (
          <section className="w-full max-w-[600px] rounded-xl border border-dark-border bg-dark-panel px-7 py-8 sm:px-8">

            {/* НАЗВАНИЕ ТЕСТА */}
            <div>
              <h1 className="text-2xl font-semibold text-text-main">
                {test.title}
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                {speciality} · {test.subtitle}
              </p>
            </div>

            {/* РАЗДЕЛИТЕЛЬ */}
            <div className="my-5 border-t border-dark-border" />

            {/* ИНСТРУКЦИЯ */}
            <div>
              <h2 className="mb-3 text-sm font-semibold text-text-main">
                Инструкция
              </h2>
              <div>
                {instruction.split('\n').map((line, index) => (
                  <p key={index} className="text-sm leading-7 text-text-muted">
                    {line}
                  </p>
                ))}
              </div>
            </div>

            {/* РАЗДЕЛИТЕЛЬ */}
            <div className="my-5 border-t border-dark-border" />

            {/* ИНФОРМАЦИЯ О ТЕСТЕ */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-text-muted">
              <span>{test.questionsCount} вопросов</span>
              <span>{timeLimitMin} мин</span>
              <span>порог {passingScore} б</span>
            </div>

            {/* НАЧАТЬ ТЕСТИРОВАНИЕ */}
            <div className="mt-5 flex flex-col items-center">
              <button
                type="button"
                onClick={handleStart}
                className="flex h-10 w-full max-w-[204px] items-center justify-center rounded-md bg-accent px-8 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
              >
                Начать тестирование
              </button>
              <p className="mt-2 text-center text-[11px] text-text-muted">
                {attemptText}
              </p>
            </div>

          </section>
        ) : (
          <div className="text-center text-sm text-text-muted">
            Тестирование не найдено.
          </div>
        )}

      </main>

      {/* Подвал — тот же, что в DashboardLayout */}
      <Footer />

    </div>
  );
};