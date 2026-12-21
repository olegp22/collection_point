import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError } from '../api/client';
import { QuestionCreateForm } from '../components/QuestionCreateForm';
import {
  createQuestionAnswer,
  deleteAnswer,
  deleteQuestion,
  getAllQuestions,
  getQuestion,
  updateAnswer,
  type QuestionDetails,
  type QuestionSummary,
  type QuestionType,
} from '../api/questions';

type QuestionLoadResult =
  | { id: number; question: QuestionDetails; error?: never }
  | { id: number; question?: never; error: string };

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'single_choice', label: 'Один ответ' },
  { value: 'multiple_choice', label: 'Несколько ответов' },
  { value: 'text_input', label: 'Текстовый ответ' },
  { value: 'matching', label: 'Соотнесение' },
  { value: 'ordering', label: 'Последовательность' },
  { value: 'parameterized_task', label: 'Параметризованная задача' },
];


const fieldClass =
  'w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent';


const errorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;


export const QuestionBank = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState('');
  const [reloadList, setReloadList] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadResult, setLoadResult] = useState<QuestionLoadResult | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingAnswer, setIsUpdatingAnswer] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<number, string>>({});
  const [newAnswerValue, setNewAnswerValue] = useState('');
  const [newLeftValue, setNewLeftValue] = useState('');
  const [newRightValue, setNewRightValue] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    getAllQuestions({
      search: debouncedSearch,
      signal: controller.signal,
    })
      .then((items) => {
        if (!isMounted) return;
        setQuestions(items);
        setSelectedId((current) =>
          current !== null && items.some((item) => item.id === current)
            ? current
            : items[0]?.id ?? null,
        );
      })
      .catch((requestError: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setListError(
          errorMessage(
            requestError,
            'Не удалось загрузить вопросы. Проверьте соединение и попробуйте ещё раз.',
          ),
        );
      })
      .finally(() => {
        if (isMounted && !controller.signal.aborted) setIsLoadingList(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [reloadList, debouncedSearch]);

  useEffect(() => {
    let isMounted = true;
    if (selectedId === null) return () => { isMounted = false; };

    getQuestion(selectedId)
      .then((question) => {
        if (isMounted) setLoadResult({ id: selectedId, question });
      })
      .catch((requestError: unknown) => {
        if (isMounted) {
          setLoadResult({
            id: selectedId,
            error: errorMessage(
              requestError,
              'Не удалось загрузить вопрос. Проверьте соединение и попробуйте ещё раз.',
            ),
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedId]);

  const visibleQuestions = questions;
  const selectedResult = loadResult?.id === selectedId ? loadResult : null;
  const selectedQuestion =
    selectedResult && 'question' in selectedResult ? selectedResult.question : null;
  const selectedError =
    selectedResult && 'error' in selectedResult ? selectedResult.error : '';

  const reloadQuestion = async (questionId: number) => {
    const updated = await getQuestion(questionId);
    setLoadResult({ id: questionId, question: updated });
  };

  const handleQuestionCreated = (created: QuestionDetails) => {
    setSelectedId(created.id);
    setIsLoadingList(true);
    setListError('');
    setReloadList((current) => current + 1);
    setIsCreating(false);
    setActionError('');
    setActionMessage('Вопрос создан.');
  };

  const handleDeleteQuestion = async () => {
    if (
      !selectedQuestion ||
      !window.confirm('Удалить вопрос из банка? Вопрос, используемый в тесте или результатах, удалить нельзя.')
    ) {
      return;
    }

    setActionError('');
    setActionMessage('');
    setIsSaving(true);
    try {
      await deleteQuestion(selectedQuestion.id);
      const remaining = questions.filter((question) => question.id !== selectedQuestion.id);
      setQuestions(remaining);
      setSelectedId(remaining[0]?.id ?? null);
      setLoadResult(null);
      setActionMessage('Вопрос удалён.');
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось удалить вопрос. Возможно, он используется в тесте или уже имеет ответы.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddAnswer = async () => {
    if (!selectedQuestion) return;
    setActionError('');
    setActionMessage('');
    setIsSaving(true);
    try {
      if (selectedQuestion.type === 'matching') {
        if (!newLeftValue.trim() || !newRightValue.trim()) {
          setActionError('Заполните обе стороны пары.');
          return;
        }
        await createQuestionAnswer(selectedQuestion.id, {
          left_value: newLeftValue.trim(),
          right_value: newRightValue.trim(),
        });
        setNewLeftValue('');
        setNewRightValue('');
      } else if ('answer_options' in selectedQuestion) {
        if (!newAnswerValue.trim()) {
          setActionError('Введите текст ответа.');
          return;
        }
        const isCorrect =
          selectedQuestion.type === 'text_input' ||
          !selectedQuestion.answer_options.some((option) => option.is_correct);
        await createQuestionAnswer(selectedQuestion.id, {
          value: newAnswerValue.trim(),
          is_correct: isCorrect,
        });
        setNewAnswerValue('');
      } else {
        return;
      }

      await reloadQuestion(selectedQuestion.id);
      setActionMessage('Ответ добавлен.');
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось добавить ответ. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAnswerValueSave = async (answerId: number, currentValue: string) => {
    const value = answerDrafts[answerId];
    if (value === undefined || value === currentValue || !selectedQuestion) return;

    setActionError('');
    setIsUpdatingAnswer(answerId);
    try {
      const updated = await updateAnswer(answerId, { value });
      setLoadResult((current) => {
        if (!current || current.id !== selectedQuestion.id || !current.question) return current;
        if (!('answer_options' in current.question)) return current;
        return {
          id: current.id,
          question: {
            ...current.question,
            answer_options: current.question.answer_options.map((option) =>
              option.id === updated.id ? updated : option,
            ),
          },
        };
      });
      setAnswerDrafts((current) => {
        const next = { ...current };
        delete next[answerId];
        return next;
      });
      setActionMessage('Ответ сохранён.');
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось сохранить ответ. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
      setAnswerDrafts((current) => {
        const next = { ...current };
        delete next[answerId];
        return next;
      });
    } finally {
      setIsUpdatingAnswer(null);
    }
  };

  const handleCorrectnessChange = async (answerId: number, isCorrect: boolean) => {
    if (!selectedQuestion || selectedQuestion.type !== 'multiple_choice') return;
    setActionError('');
    setIsUpdatingAnswer(answerId);
    try {
      const updated = await updateAnswer(answerId, { is_correct: isCorrect });
      setLoadResult((current) =>
        current?.id === selectedQuestion.id && current.question && 'answer_options' in current.question
          ? {
              id: current.id,
              question: {
                ...current.question,
                answer_options: current.question.answer_options.map((option) =>
                  option.id === updated.id ? updated : option,
                ),
              },
            }
          : current,
      );
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось изменить правильность ответа. У вопроса должен оставаться хотя бы один правильный ответ.',
        ),
      );
    } finally {
      setIsUpdatingAnswer(null);
    }
  };

  const handleDeleteAnswer = async (answerId: number) => {
    if (!selectedQuestion || !window.confirm('Удалить этот вариант ответа?')) return;
    setActionError('');
    setIsSaving(true);
    try {
      await deleteAnswer(answerId);
      await reloadQuestion(selectedQuestion.id);
      setActionMessage('Ответ удалён.');
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось удалить ответ. Проверьте, что он не выбран пользователями и у вопроса остаётся правильный ответ.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuestionSearchChange = (value: string) => {
    setIsLoadingList(true);
    setListError('');
    setSearch(value);
  };

  const isChoiceQuestion =
    selectedQuestion?.type === 'single_choice' ||
    selectedQuestion?.type === 'multiple_choice' ||
    selectedQuestion?.type === 'text_input';

  return (
    <div className="h-full min-h-0 overflow-y-auto bg-dark-bg p-4 text-text-main md:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate('/tests')}
              className="mb-2 text-sm text-text-muted hover:text-text-main"
            >
              ← К библиотеке тестов
            </button>
            <h1 className="text-2xl font-semibold">Банк вопросов</h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsCreating((current) => !current);
              setActionError('');
            }}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
          >
            {isCreating ? 'Отмена' : '+ Новый вопрос'}
          </button>
        </div>

        {actionError && (
          <p role="alert" className="mb-4 rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72]">
            {actionError}
          </p>
        )}
        {actionMessage && (
          <p role="status" className="mb-4 rounded-lg border border-[#3FB950]/30 bg-[#12271F] p-3 text-sm text-[#3FB950]">
            {actionMessage}
          </p>
        )}

        {isCreating ? (
          <QuestionCreateForm onCreated={handleQuestionCreated} onCancel={() => setIsCreating(false)} />
        ) : (
          <div className="grid min-h-[65vh] gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="rounded-lg border border-dark-border bg-dark-panel p-4">
              <input
                value={search}
                onChange={(event) => handleQuestionSearchChange(event.target.value)}
                placeholder="Поиск по тексту..."
                className={`${fieldClass} mb-3`}
              />
              <div className="max-h-[65vh] overflow-y-auto">
                {isLoadingList ? (
                  <p className="p-3 text-sm text-text-muted">Загружаем вопросы...</p>
                ) : listError ? (
                  <div className="p-3 text-sm text-[#FF7B72]">
                    <p>{listError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setListError('');
                        setIsLoadingList(true);
                        setReloadList((current) => current + 1);
                      }}
                      className="mt-2 underline"
                    >
                      Повторить
                    </button>
                  </div>
                ) : visibleQuestions.length > 0 ? (
                  visibleQuestions.map((question) => (
                    <button
                      key={question.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(question.id);
                        setActionError('');
                        setActionMessage('');
                      }}
                      className={`mb-1 w-full rounded-md border px-3 py-2 text-left ${
                        selectedId === question.id
                          ? 'border-accent bg-[#1C2D41]'
                          : 'border-transparent hover:bg-dark-hover'
                      }`}
                    >
                      <span className="block text-sm text-text-main">
                        {question.text || 'Без текста'}
                      </span>
                      <span className="mt-1 block text-xs text-text-muted">
                        {questionTypes.find((type) => type.value === question.type)?.label} · #{question.id}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="p-3 text-sm text-text-muted">
                    {questions.length ? 'Ничего не найдено.' : 'В банке пока нет вопросов.'}
                  </p>
                )}
              </div>
            </aside>

            <section className="min-w-0 rounded-lg border border-dark-border bg-dark-panel p-5">
              {selectedId === null ? (
                <p className="text-sm text-text-muted">Выберите вопрос или создайте новый.</p>
              ) : !selectedResult ? (
                <p className="text-sm text-text-muted">Загружаем вопрос...</p>
              ) : selectedError ? (
                <p role="alert" className="text-sm text-[#FF7B72]">{selectedError}</p>
              ) : selectedQuestion ? (
                <div>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-text-muted">
                        {questionTypes.find((type) => type.value === selectedQuestion.type)?.label} · #{selectedQuestion.id}
                      </p>
                      <h2 className="mt-1 text-lg font-semibold">{selectedQuestion.text || 'Без текста'}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuestion()}
                      disabled={isSaving}
                      className="rounded-lg border border-[#F85149]/40 px-3 py-2 text-sm text-[#FF7B72] hover:bg-[#F85149]/10 disabled:opacity-50"
                    >
                      Удалить вопрос
                    </button>
                  </div>

                  {'answer_options' in selectedQuestion && (
                    <div className="flex flex-col gap-2">
                      {selectedQuestion.answer_options.map((option) => (
                        <div key={option.id} className="flex items-center gap-2 rounded-md border border-dark-border p-2">
                          {selectedQuestion.type === 'multiple_choice' && (
                            <input
                              type="checkbox"
                              checked={option.is_correct}
                              disabled={isUpdatingAnswer === option.id}
                              onChange={(event) => void handleCorrectnessChange(option.id, event.target.checked)}
                              aria-label="Правильный ответ"
                              className="h-4 w-4 accent-accent"
                            />
                          )}
                          {selectedQuestion.type !== 'multiple_choice' && (
                            <span className="w-5 text-center text-xs text-text-muted">
                              {option.is_correct ? '✓' : ''}
                            </span>
                          )}
                          <input
                            value={answerDrafts[option.id] ?? option.value}
                            disabled={isSaving || isUpdatingAnswer === option.id}
                            onChange={(event) =>
                              setAnswerDrafts((current) => ({ ...current, [option.id]: event.target.value }))
                            }
                            onBlur={() => void handleAnswerValueSave(option.id, option.value)}
                            className={`${fieldClass} py-1.5`}
                          />
                          <button
                            type="button"
                            onClick={() => void handleDeleteAnswer(option.id)}
                            disabled={isSaving}
                            aria-label="Удалить вариант ответа"
                            className="px-2 text-lg text-[#FF7B72] disabled:opacity-50"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedQuestion.type === 'matching' && (
                    <div className="flex flex-col gap-2">
                      {selectedQuestion.pairs.map((pair) => {
                        const left = selectedQuestion.left_items.find((item) => item.id === pair.left_item_id);
                        const right = selectedQuestion.right_items.find((item) => item.id === pair.right_item_id);
                        return (
                          <div key={pair.id} className="grid grid-cols-2 gap-2 rounded-md border border-dark-border p-2 text-sm">
                            <span>{left?.value}</span><span>{right?.value}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {selectedQuestion.type === 'ordering' && (
                    <ol className="flex flex-col gap-2">
                      {[...selectedQuestion.ordering_items]
                        .sort((left, right) => left.correct_position - right.correct_position)
                        .map((item) => (
                          <li key={item.id} className="rounded-md border border-dark-border p-2 text-sm">
                            {item.correct_position}. {item.value}
                          </li>
                        ))}
                    </ol>
                  )}

                  {selectedQuestion.type === 'parameterized_task' && (
                    <div className="flex flex-col gap-3 text-sm">
                      <p className="whitespace-pre-wrap">{selectedQuestion.parameterized_task?.template}</p>
                      <p>Формула: {selectedQuestion.parameterized_task?.answer_formula}</p>
                      {selectedQuestion.parameterized_task?.parameters.map((parameter) => (
                        <p key={parameter.id} className="text-xs text-text-muted">
                          {parameter.name}: {parameter.min_value}–{parameter.max_value}
                        </p>
                      ))}
                    </div>
                  )}

                  {(isChoiceQuestion || selectedQuestion.type === 'matching') && (
                    <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-dark-border pt-4">
                      {selectedQuestion.type === 'matching' ? (
                        <>
                          <label className="min-w-40 flex-1 text-xs text-text-muted">
                            Левая сторона
                            <input
                              value={newLeftValue}
                              onChange={(event) => setNewLeftValue(event.target.value)}
                              className={`${fieldClass} mt-1`}
                            />
                          </label>
                          <label className="min-w-40 flex-1 text-xs text-text-muted">
                            Правая сторона
                            <input
                              value={newRightValue}
                              onChange={(event) => setNewRightValue(event.target.value)}
                              className={`${fieldClass} mt-1`}
                            />
                          </label>
                        </>
                      ) : (
                        <label className="min-w-50 flex-1 text-xs text-text-muted">
                          {selectedQuestion.type === 'text_input' ? 'Допустимый ответ' : 'Новый вариант'}
                          <input
                            value={newAnswerValue}
                            onChange={(event) => setNewAnswerValue(event.target.value)}
                            className={`${fieldClass} mt-1`}
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleAddAnswer()}
                        disabled={isSaving}
                        className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover disabled:opacity-50"
                      >
                        Добавить ответ
                      </button>
                    </div>
                  )}

                  {selectedQuestion.type === 'single_choice' && (
                    <p className="mt-3 text-xs text-text-muted">
                      Для смены правильного варианта используйте редактор вопроса внутри теста.
                    </p>
                  )}
                </div>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
