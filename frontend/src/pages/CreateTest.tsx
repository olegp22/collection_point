import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ApiError } from '../api/client';
import { QuestionCreateForm } from '../components/QuestionCreateForm';
import {
  getAllQuestions,
  type QuestionDetails,
  type QuestionSummary,
  type QuestionType,
} from '../api/questions';
import {
  createTest,
  type TestCreatePayload,
} from '../api/tests';

type Step = 1 | 2 | 3 | 4;
type SelectedQuestion = QuestionSummary & {
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
};

const inputClass = 'h-9 w-full rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';
const textareaClass = 'w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';
const labelClass = 'mb-1.5 block text-xs text-text-muted';

const steps = ['Основное', 'Вопросы', 'Оценка', 'Проверка'];
const questionTypeLabels: Record<QuestionType, string> = {
  single_choice: 'Один ответ',
  multiple_choice: 'Несколько ответов',
  text_input: 'Текстовый ответ',
  matching: 'Соотнесение',
  ordering: 'Последовательность',
  parameterized_task: 'Параметризованная задача',
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className={labelClass}>{label}</label>
    {children}
  </div>
);

export const CreateTest = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedReturnTo = searchParams.get('returnTo');
  const returnTo = requestedReturnTo === '/testing/new' ? '/testing/new' : '/tests';

  const [title, setTitle] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [description, setDescription] = useState('');
  const [instruction, setInstruction] = useState('');
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [questionSearch, setQuestionSearch] = useState('');
  const [debouncedQuestionSearch, setDebouncedQuestionSearch] = useState('');
  const [availableQuestions, setAvailableQuestions] = useState<QuestionSummary[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<SelectedQuestion[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [questionLoadError, setQuestionLoadError] = useState('');
  const [reloadQuestions, setReloadQuestions] = useState(0);
  const [isCreatingQuestion, setIsCreatingQuestion] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedQuestionSearch(questionSearch.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [questionSearch]);

  useEffect(() => {
    if (step !== 2) return;

    const controller = new AbortController();
    let isMounted = true;

    getAllQuestions({
      search: debouncedQuestionSearch,
      signal: controller.signal,
    })
      .then((items) => {
        if (isMounted) setAvailableQuestions(items);
      })
      .catch((requestError: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setQuestionLoadError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить вопросы. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted && !controller.signal.aborted) setIsLoadingQuestions(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [step, debouncedQuestionSearch, reloadQuestions]);

  const handleQuestionCreated = (created: QuestionDetails) => {
    const summary: QuestionSummary = { id: created.id, text: created.text, type: created.type };
    setAvailableQuestions((current) => [summary, ...current.filter((item) => item.id !== summary.id)]);
    setSelectedQuestions((current) =>
      current.some((item) => item.id === summary.id)
        ? current
        : [
            ...current,
            { ...summary, is_required: true, mode: 'all_or_nothing', max_score: 1, penalty_per_error: 0 },
          ],
    );
    setIsCreatingQuestion(false);
  };

  const toggleQuestion = (question: QuestionSummary) => {
    setSelectedQuestions((current) => {
      if (current.some((item) => item.id === question.id)) {
        return current.filter((item) => item.id !== question.id);
      }

      return [
        ...current,
        {
          ...question,
          is_required: true,
          mode: 'all_or_nothing',
          max_score: 1,
          penalty_per_error: 0,
        },
      ];
    });
  };

  const updateSelectedQuestion = (
    questionId: number,
    update: Partial<Pick<SelectedQuestion, 'is_required' | 'mode' | 'max_score' | 'penalty_per_error'>>,
  ) => {
    setSelectedQuestions((current) =>
      current.map((question) =>
        question.id === questionId ? { ...question, ...update } : question,
      ),
    );
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedQuestions.length) return;

    setSelectedQuestions((current) => {
      const next = [...current];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const handleNext = () => {
    setError('');

    if (step === 1 && (!title.trim() || !speciality.trim())) {
      setError('Укажите название и специальность теста.');
      return;
    }

    if (step === 2 && selectedQuestions.length === 0) {
      setError('Выберите хотя бы один вопрос.');
      return;
    }

    if (
      step === 3 &&
      selectedQuestions.some(
        (question) =>
          !Number.isFinite(question.max_score) ||
          question.max_score < 0 ||
          !Number.isFinite(question.penalty_per_error) ||
          question.penalty_per_error < 0,
      )
    ) {
      setError('Баллы и штрафы должны быть неотрицательными числами.');
      return;
    }

    if (step === 1) {
      setIsLoadingQuestions(true);
      setQuestionLoadError('');
    }

    setStep((current) => Math.min(current + 1, 4) as Step);
  };

  const handleFinish = async () => {
    setError('');
    setIsSubmitting(true);

    const payload: TestCreatePayload = {
      title: title.trim(),
      description: description.trim(),
      instruction: instruction.trim(),
      specialty: speciality.trim(),
      question_in_test: selectedQuestions.map((question, index) => ({
        question_id: question.id,
        is_required: question.is_required,
        mode: question.mode,
        max_score: question.max_score,
        penalty_per_error: question.penalty_per_error,
        order_questions: index + 1,
      })),
    };

    try {
      await createTest(payload);
      navigate(returnTo);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось создать тест. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPoints = selectedQuestions.reduce(
    (total, question) => total + question.max_score,
    0,
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-dark-bg">
      <div className="flex h-15 shrink-0 items-center border-b border-dark-hover px-6 md:px-8">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="font-semibold text-text-main">testcore</span>
          <span className="text-[#484F58]">›</span>
          <button type="button" onClick={() => navigate(returnTo)} className="text-text-muted hover:text-text-main">
            Тесты
          </button>
          <span className="text-[#484F58]">›</span>
          <span className="text-text-main">Новый тест</span>
        </div>
      </div>

      <div className="flex h-12.5 shrink-0 items-center border-b border-dark-border bg-dark-panel px-5 md:px-8">
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-4">
          {steps.map((item, index) => {
            const stepNumber = index + 1;
            const isActive = step === stepNumber;
            const isCompleted = step > stepNumber;

            return (
              <div key={item} className={`flex items-center gap-2.5 px-3 ${index !== 3 ? 'border-r border-dark-border' : ''}`}>
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                  isCompleted ? 'bg-[#123D25] text-[#3FB950]' :
                  isActive ? 'bg-accent font-semibold text-dark-bg' :
                  'border border-dark-border bg-[#1C2128] text-[#6E7681]'
                }`}>
                  {isCompleted ? '✓' : stepNumber}
                </div>
                <span className={`text-xs ${isActive ? 'font-semibold text-text-main' : 'text-text-muted'}`}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-5 pb-5 pt-6 md:px-8">
        <div className="mx-auto max-w-278.75">
          <h1 className="mb-1 text-xl font-semibold text-text-main">{steps[step - 1]}</h1>
          <p className="mb-5 text-xs text-text-muted">
            {step === 1 && 'Название, специальность, описание и инструкция'}
            {step === 2 && 'Выберите вопросы из банка вопросов'}
            {step === 3 && 'Настройте обязательность и оценивание каждого вопроса'}
            {step === 4 && 'Проверьте параметры перед созданием'}
          </p>

          {step === 1 && (
            <div className="max-w-full space-y-4">
              <Field label="Название *">
                <input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Введите название теста" className={inputClass} />
              </Field>
              <Field label="Специальность *">
                <input required value={speciality} onChange={(event) => setSpeciality(event.target.value)} placeholder="Например, QA-инженер" className={inputClass} />
              </Field>
              <Field label="Описание">
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Введите описание теста" rows={4} className={textareaClass} />
              </Field>
              <Field label="Инструкция">
                <textarea value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="Инструкция для прохождения теста" rows={4} className={textareaClass} />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs text-text-muted">Создать новый вопрос</span>
                  <button
                    type="button"
                    onClick={() => setIsCreatingQuestion((current) => !current)}
                    className="text-xs text-accent hover:underline"
                  >
                    {isCreatingQuestion ? 'Скрыть форму' : '+ Новый вопрос'}
                  </button>
                </div>
                {isCreatingQuestion && (
                  <div className="mb-4">
                    <QuestionCreateForm
                      onCreated={handleQuestionCreated}
                      onCancel={() => setIsCreatingQuestion(false)}
                    />
                  </div>
                )}
                <label className="mb-3 block text-xs text-text-muted" htmlFor="test-question-search">
                  Поиск по банку вопросов
                </label>
                <input
                  id="test-question-search"
                  value={questionSearch}
                  onChange={(event) => {
                    setIsLoadingQuestions(true);
                    setQuestionLoadError('');
                    setQuestionSearch(event.target.value);
                  }}
                  placeholder="Введите текст вопроса..."
                  className={inputClass}
                />
                {questionLoadError && (
                  <div className="mt-3 rounded-md border border-[#5A2929] bg-[#3D2020] p-3 text-xs text-[#F85149]">
                    <p role="alert">{questionLoadError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsLoadingQuestions(true);
                        setQuestionLoadError('');
                        setReloadQuestions((current) => current + 1);
                      }}
                      className="mt-2 underline"
                    >
                      Повторить
                    </button>
                  </div>
                )}
                <div className="mt-3 max-h-96 space-y-2 overflow-y-auto">
                  {isLoadingQuestions ? (
                    <p className="py-6 text-center text-xs text-text-muted">Загружаем вопросы...</p>
                  ) : availableQuestions.length === 0 && !questionLoadError ? (
                    <p className="py-6 text-center text-xs text-text-muted">Вопросы не найдены.</p>
                  ) : (
                    availableQuestions.map((question) => {
                      const isSelected = selectedQuestions.some((item) => item.id === question.id);
                      return (
                        <label
                          key={question.id}
                          className="flex cursor-pointer items-start gap-3 rounded-md border border-dark-border p-3 transition-colors hover:bg-dark-hover"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleQuestion(question)}
                            className="mt-0.5 h-4 w-4 accent-accent"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm text-text-main">{question.text || 'Без текста'}</span>
                            <span className="mt-1 block text-xs text-text-muted">
                              {questionTypeLabels[question.type]} · #{question.id}
                            </span>
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                <h2 className="mb-3 text-sm font-semibold text-text-main">
                  Выбрано: {selectedQuestions.length}
                </h2>
                {selectedQuestions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-muted">Отметьте вопросы слева.</p>
                ) : (
                  <ol className="space-y-2">
                    {selectedQuestions.map((question, index) => (
                      <li key={question.id} className="flex items-center gap-2 rounded-md border border-dark-border p-3">
                        <span className="w-6 shrink-0 text-xs text-text-muted">{index + 1}.</span>
                        <span className="min-w-0 flex-1 truncate text-sm text-text-main">
                          {question.text || 'Без текста'}
                        </span>
                        <button
                          type="button"
                          aria-label="Переместить вопрос вверх"
                          disabled={index === 0}
                          onClick={() => moveQuestion(index, -1)}
                          className="rounded px-1 text-text-muted hover:text-text-main disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Переместить вопрос вниз"
                          disabled={index === selectedQuestions.length - 1}
                          onClick={() => moveQuestion(index, 1)}
                          className="rounded px-1 text-text-muted hover:text-text-main disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label="Убрать вопрос"
                          onClick={() => toggleQuestion(question)}
                          className="rounded px-1 text-[#F85149] hover:text-[#FF7B72]"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              {selectedQuestions.map((question, index) => (
                <section key={question.id} className="rounded-lg border border-dark-border bg-dark-panel p-4">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-text-main">
                        {index + 1}. {question.text || 'Без текста'}
                      </h2>
                      <p className="mt-1 text-xs text-text-muted">
                        {questionTypeLabels[question.type]} · #{question.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedQuestions((current) => current.filter((item) => item.id !== question.id))}
                      className="text-xs text-[#F85149] hover:text-[#FF7B72]"
                    >
                      Убрать
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex items-center gap-2 text-xs text-text-muted">
                      <input
                        type="checkbox"
                        checked={question.is_required}
                        onChange={(event) => updateSelectedQuestion(question.id, { is_required: event.target.checked })}
                        className="h-4 w-4 accent-accent"
                      />
                      Обязательный вопрос
                    </label>
                    <label className="text-xs text-text-muted">
                      Режим оценивания
                      <select
                        value={question.mode}
                        onChange={(event) => updateSelectedQuestion(question.id, { mode: event.target.value as SelectedQuestion['mode'] })}
                        className={`${inputClass} mt-1`}
                      >
                        <option value="all_or_nothing">Всё или ничего</option>
                        <option value="partial_credit">Частичный балл</option>
                      </select>
                    </label>
                    <label className="text-xs text-text-muted">
                      Максимальный балл
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={question.max_score}
                        onChange={(event) => updateSelectedQuestion(question.id, { max_score: Number(event.target.value) })}
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                    <label className="text-xs text-text-muted">
                      Штраф за ошибку
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={question.penalty_per_error}
                        onChange={(event) => updateSelectedQuestion(question.id, { penalty_per_error: Number(event.target.value) })}
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                  </div>
                </section>
              ))}
              {selectedQuestions.length === 0 && (
                <div className="rounded-lg border border-dark-border bg-dark-panel p-5 text-sm text-text-muted">
                  В тесте должен остаться хотя бы один вопрос. Вернитесь на шаг выбора вопросов.
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
              <h2 className="text-base font-semibold text-text-main">{title}</h2>
              <p className="mt-1 text-sm text-text-muted">
                {speciality} · {selectedQuestions.length} вопросов · {totalPoints} баллов
              </p>
              {description && <p className="mt-4 whitespace-pre-wrap text-sm text-text-main">{description}</p>}
              {instruction && (
                <div className="mt-4">
                  <h3 className="text-xs font-medium text-text-muted">Инструкция</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-text-main">{instruction}</p>
                </div>
              )}
              <ol className="mt-4 list-inside list-decimal space-y-2 border-t border-dark-border pt-4">
                {selectedQuestions.map((question) => (
                  <li key={question.id} className="text-sm text-text-main">
                    {question.text || 'Без текста'}
                    <span className="ml-2 text-xs text-text-muted">{question.max_score} б.</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-md border border-[#5A2929] bg-[#3D2020] px-3 py-2 text-xs text-[#F85149]">
              {error}
            </p>
          )}

          <div className="mt-7 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (step === 1) {
                  navigate(returnTo);
                  return;
                }
                if (step === 3) {
                  setIsLoadingQuestions(true);
                  setQuestionLoadError('');
                }
                setStep((current) => (current - 1) as Step);
              }}
              className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              {step === 1 ? 'Отмена' : '← Назад'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                disabled={
                  (step === 1 && (!title.trim() || !speciality.trim())) ||
                  (step === 2 && (selectedQuestions.length === 0 || isLoadingQuestions)) ||
                  (step === 3 && selectedQuestions.length === 0)
                }
                onClick={handleNext}
                className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Далее →
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleFinish()}
                className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSubmitting ? 'Создаём...' : 'Создать тест'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
