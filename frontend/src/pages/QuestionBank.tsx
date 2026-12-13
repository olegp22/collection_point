import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError } from '../api/client';
import {
  createQuestion,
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
import type { QuestionCreatePayload } from '../api/tests';

type QuestionDraft = {
  type: QuestionType;
  text: string;
  options: { value: string; is_correct: boolean }[];
  correctAnswers: string;
  leftItems: string[];
  rightItems: string[];
  orderingItems: string[];
  template: string;
  answerFormula: string;
  parameters: { name: string; minValue: string; maxValue: string }[];
};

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

const makeEmptyDraft = (): QuestionDraft => ({
  type: 'single_choice',
  text: '',
  options: [
    { value: '', is_correct: true },
    { value: '', is_correct: false },
  ],
  correctAnswers: '',
  leftItems: [''],
  rightItems: [''],
  orderingItems: ['', ''],
  template: '',
  answerFormula: '',
  parameters: [],
});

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
  const [draft, setDraft] = useState<QuestionDraft>(makeEmptyDraft);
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

  const handleCreateQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.text.trim();
    if (!text) return;

    let payload: QuestionCreatePayload;
    switch (draft.type) {
      case 'single_choice':
      case 'multiple_choice':
        payload = {
          type: draft.type,
          text,
          options: draft.options.map((option) => ({
            value: option.value.trim(),
            is_correct: option.is_correct,
          })),
        };
        break;
      case 'text_input':
        payload = {
          type: 'text_input',
          text,
          correct_answers: draft.correctAnswers
            .split(/\r?\n/)
            .map((answer) => answer.trim())
            .filter(Boolean),
        };
        break;
      case 'matching':
        payload = {
          type: 'matching',
          text,
          left_items: draft.leftItems.map((value) => ({ value: value.trim() })),
          right_items: draft.rightItems.map((value) => ({ value: value.trim() })),
        };
        break;
      case 'ordering':
        payload = {
          type: 'ordering',
          text,
          items: draft.orderingItems.map((value, index) => ({
            value: value.trim(),
            correct_position: index + 1,
          })),
        };
        break;
      case 'parameterized_task':
        payload = {
          type: 'parameterized_task',
          text,
          template: draft.template,
          answer_formula: draft.answerFormula,
          parameters: draft.parameters.map((parameter) => ({
            name: parameter.name.trim(),
            min_value: Number(parameter.minValue),
            max_value: Number(parameter.maxValue),
          })),
        };
        break;
    }

    setActionError('');
    setActionMessage('');
    setIsSaving(true);
    try {
      const created = await createQuestion(payload);
      setSelectedId(created.id);
      setIsLoadingList(true);
      setListError('');
      setReloadList((current) => current + 1);
      setDraft(makeEmptyDraft());
      setIsCreating(false);
      setActionMessage('Вопрос создан.');
    } catch (requestError) {
      setActionError(
        errorMessage(
          requestError,
          'Не удалось создать вопрос. Проверьте данные и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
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

  const updateDraft = <K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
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
              setDraft(makeEmptyDraft());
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
          <form onSubmit={handleCreateQuestion} className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <div className="mb-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm text-text-muted">
                Тип вопроса
                <select
                  value={draft.type}
                  onChange={(event) => updateDraft('type', event.target.value as QuestionType)}
                  className={`${fieldClass} mt-1`}
                >
                  {questionTypes.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm text-text-muted">
                Текст вопроса *
                <input
                  required
                  value={draft.text}
                  onChange={(event) => updateDraft('text', event.target.value)}
                  className={`${fieldClass} mt-1`}
                />
              </label>
            </div>

            {(draft.type === 'single_choice' || draft.type === 'multiple_choice') && (
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-medium">Варианты ответа</h2>
                  <button
                    type="button"
                    onClick={() => updateDraft('options', [...draft.options, { value: '', is_correct: false }])}
                    className="text-sm text-accent"
                  >
                    + Добавить вариант
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {draft.options.map((option, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type={draft.type === 'single_choice' ? 'radio' : 'checkbox'}
                        name="new-question-correct-answer"
                        checked={option.is_correct}
                        onChange={(event) =>
                          updateDraft(
                            'options',
                            draft.options.map((item, itemIndex) => ({
                              ...item,
                              is_correct:
                                draft.type === 'single_choice'
                                  ? itemIndex === index
                                  : itemIndex === index
                                    ? event.target.checked
                                    : item.is_correct,
                            })),
                          )
                        }
                        aria-label={`Правильный вариант ${index + 1}`}
                        className="h-4 w-4 accent-accent"
                      />
                      <input
                        required
                        value={option.value}
                        onChange={(event) =>
                          updateDraft(
                            'options',
                            draft.options.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, value: event.target.value } : item,
                            ),
                          )
                        }
                        placeholder={`Вариант ${index + 1}`}
                        className={fieldClass}
                      />
                      {draft.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => updateDraft('options', draft.options.filter((_, itemIndex) => itemIndex !== index))}
                          aria-label={`Удалить вариант ${index + 1}`}
                          className="px-2 text-lg text-[#FF7B72]"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {draft.type === 'text_input' && (
              <label className="mb-4 block text-sm text-text-muted">
                Допустимые ответы (каждый с новой строки)
                <textarea
                  rows={4}
                  value={draft.correctAnswers}
                  onChange={(event) => updateDraft('correctAnswers', event.target.value)}
                  className={`${fieldClass} mt-1`}
                />
              </label>
            )}

            {draft.type === 'matching' && (
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-medium">Пары</h2>
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft('leftItems', [...draft.leftItems, '']);
                      updateDraft('rightItems', [...draft.rightItems, '']);
                    }}
                    className="text-sm text-accent"
                  >
                    + Добавить пару
                  </button>
                </div>
                {draft.leftItems.map((left, index) => (
                  <div key={index} className="mb-2 grid grid-cols-2 gap-2">
                    <input
                      required
                      value={left}
                      onChange={(event) =>
                        updateDraft('leftItems', draft.leftItems.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
                      }
                      placeholder="Левая сторона"
                      className={fieldClass}
                    />
                    <input
                      required
                      value={draft.rightItems[index] ?? ''}
                      onChange={(event) =>
                        updateDraft('rightItems', draft.rightItems.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
                      }
                      placeholder="Правая сторона"
                      className={fieldClass}
                    />
                  </div>
                ))}
              </div>
            )}

            {draft.type === 'ordering' && (
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-medium">Элементы в правильном порядке</h2>
                  <button
                    type="button"
                    onClick={() => updateDraft('orderingItems', [...draft.orderingItems, ''])}
                    className="text-sm text-accent"
                  >
                    + Добавить элемент
                  </button>
                </div>
                {draft.orderingItems.map((value, index) => (
                  <input
                    key={index}
                    required
                    value={value}
                    onChange={(event) =>
                      updateDraft('orderingItems', draft.orderingItems.map((item, itemIndex) => itemIndex === index ? event.target.value : item))
                    }
                    placeholder={`Элемент ${index + 1}`}
                    className={`${fieldClass} mb-2`}
                  />
                ))}
              </div>
            )}

            {draft.type === 'parameterized_task' && (
              <div className="mb-4 grid gap-3 md:grid-cols-2">
                <label className="text-sm text-text-muted">
                  Шаблон задачи
                  <textarea
                    required
                    rows={3}
                    value={draft.template}
                    onChange={(event) => updateDraft('template', event.target.value)}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <label className="text-sm text-text-muted">
                  Формула ответа
                  <textarea
                    required
                    rows={3}
                    value={draft.answerFormula}
                    onChange={(event) => updateDraft('answerFormula', event.target.value)}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
                <div className="md:col-span-2">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-medium">Параметры</h2>
                    <button
                      type="button"
                      onClick={() => updateDraft('parameters', [...draft.parameters, { name: '', minValue: '0', maxValue: '1' }])}
                      className="text-sm text-accent"
                    >
                      + Добавить параметр
                    </button>
                  </div>
                  {draft.parameters.map((parameter, index) => (
                    <div key={index} className="mb-2 grid grid-cols-[2fr_1fr_1fr_auto] gap-2">
                      <input
                        value={parameter.name}
                        onChange={(event) =>
                          updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))
                        }
                        placeholder="Имя"
                        className={fieldClass}
                      />
                      <input
                        type="number"
                        value={parameter.minValue}
                        onChange={(event) =>
                          updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, minValue: event.target.value } : item))
                        }
                        aria-label={`Минимум для ${parameter.name || `параметра ${index + 1}`}`}
                        className={fieldClass}
                      />
                      <input
                        type="number"
                        value={parameter.maxValue}
                        onChange={(event) =>
                          updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, maxValue: event.target.value } : item))
                        }
                        aria-label={`Максимум для ${parameter.name || `параметра ${index + 1}`}`}
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={() => updateDraft('parameters', draft.parameters.filter((_, itemIndex) => itemIndex !== index))}
                        aria-label={`Удалить параметр ${index + 1}`}
                        className="px-2 text-lg text-[#FF7B72]"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:opacity-50"
              >
                {isSaving ? 'Создаём...' : 'Создать вопрос'}
              </button>
            </div>
          </form>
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
