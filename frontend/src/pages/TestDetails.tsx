import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { TestQuestion } from '../data/testsLibrary';
import { ApiError } from '../api/client';
import { updateQuestion } from '../api/questions';
import {
  getTestDetails,
  getTestQuestion,
  toQuestionCreatePayload,
} from '../api/testDetails';
import {
  addQuestionToTest,
  removeQuestionFromTest,
  reorderTestQuestions,
  updateTestQuestion,
} from '../api/tests';

type Tab = 'Основное' | 'Вопросы' | 'Публикация';
const tabs: Tab[] = ['Основное', 'Вопросы', 'Публикация'];

const inputClass =
  'h-[34px] w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';
const labelClass = 'mb-1 block text-xs text-text-muted';
const cardClass = 'min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5';

const TYPE_MARK: Record<TestQuestion['type'], string> = {
  single: '●',
  multiple: '◉',
  matching: '⇄',
  sequence: '≡',
  text_input: 'Aa',
  parameterized_task: 'fx',
};
const TYPE_LABEL: Record<TestQuestion['type'], string> = {
  single: 'Один ответ',
  multiple: 'Несколько ответов',
  matching: 'Соотнесение',
  sequence: 'Последовательность',
  text_input: 'Текстовый ответ',
  parameterized_task: 'Параметризованная задача',
};

const EDITABLE_TYPES: TestQuestion['type'][] = [
  'single',
  'multiple',
  'matching',
  'sequence',
  'text_input',
  'parameterized_task',
];

type ListKey = 'options' | 'pairs' | 'sequenceItems';

function swapItemsById<T extends { id: string }>(items: T[], sourceId: string, targetId: string) {
  const s = items.findIndex((i) => i.id === sourceId);
  const t = items.findIndex((i) => i.id === targetId);
  if (s < 0 || t < 0 || s === t) return items;
  const next = [...items];
  [next[s], next[t]] = [next[t], next[s]];
  return next;
}

function TestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const testId = Number(id);
  const isValidTestId = Number.isSafeInteger(testId) && testId >= 1;
  const [test, setTest] = useState<{
    id: number;
    title: string;
    description: string | null;
    instruction: string | null;
    specialty: string | null;
  } | null>(null);
  const [completedTestId, setCompletedTestId] = useState<number | null>(null);
  const isLoading = completedTestId !== testId;
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [isDeletingQuestion, setIsDeletingQuestion] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>('Основное');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [instruction, setInstruction] = useState('');

  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [activeQuestionId, setActiveQuestionId] = useState<number | null>(null);
  const [questionSearch, setQuestionSearch] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [draggedAnswer, setDraggedAnswer] = useState<{ type: 'option' | 'sequence'; id: string } | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!isValidTestId) return () => { isMounted = false; };

    getTestDetails(testId)
      .then(({ test: loadedTest, questions: loadedQuestions }) => {
        if (!isMounted) return;
        setLoadError('');
        setTest(loadedTest);
        setTitle(loadedTest.title);
        setDescription(loadedTest.description ?? '');
        setSpeciality(loadedTest.specialty ?? '');
        setInstruction(loadedTest.instruction ?? '');
        setQuestions(loadedQuestions);
        setActiveQuestionId(loadedQuestions[0]?.id ?? null);
      })
      .catch((requestError: unknown) => {
        if (!isMounted) return;
        setLoadError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить тест. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted) setCompletedTestId(testId);
      });

    return () => {
      isMounted = false;
    };
  }, [isValidTestId, testId]);

  const activeQuestion = questions.find((q) => q.id === activeQuestionId);
  const activeIndex = activeQuestion ? questions.findIndex((q) => q.id === activeQuestion.id) : -1;
  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const filteredQuestions = questions.filter((q) =>
    q.text.toLowerCase().includes(questionSearch.toLowerCase())
  );

  const updateActiveQuestion = (updates: Partial<TestQuestion>) => {
    if (activeQuestionId === null) return;
    setQuestions((prev) => prev.map((q) => (q.id === activeQuestionId ? { ...q, ...updates } : q)));
  };

  //универсальный патч массива внутри активного вопроса
  const patchActive = (key: ListKey, patch: (list: any[]) => any[]) => {
    if (!activeQuestion) return;
    const list = (activeQuestion[key] as any[] | undefined) ?? [];
    updateActiveQuestion({ [key]: patch(list) } as Partial<TestQuestion>);
  };
  const updateItem = (key: ListKey, itemId: string, updates: object) =>
    patchActive(key, (list) => list.map((i) => (i.id === itemId ? { ...i, ...updates } : i)));
  const removeItem = (key: ListKey, itemId: string) =>
    patchActive(key, (list) => list.filter((i) => i.id !== itemId));
  const reorderItem = (type: 'option' | 'sequence', key: ListKey, targetId: string) => {
    if (draggedAnswer?.type !== type) return;
    patchActive(key, (list) => swapItemsById(list, draggedAnswer.id, targetId));
    setDraggedAnswer(null);
  };

  //добавление вопроса
  const handleAddQuestion = async () => {
    setActionError('');
    setActionMessage('');
    setIsAddingQuestion(true);

    try {
      const link = await addQuestionToTest(testId, {
        question: {
          type: 'single_choice',
          text: '',
          options: [
            { value: '', is_correct: true },
            { value: '', is_correct: false },
          ],
        },
        is_required: false,
        mode: 'all_or_nothing',
        max_score: 1,
        penalty_per_error: 0,
      });
      let addedQuestion: TestQuestion;
      try {
        addedQuestion = await getTestQuestion(link);
      } catch (requestError) {
        const detail =
          requestError instanceof ApiError
            ? requestError.message
            : 'Проверьте соединение и попробуйте ещё раз.';
        setActionError(`Вопрос уже добавлен в тест, но его данные не удалось загрузить. Обновите страницу. ${detail}`);
        return;
      }
      setQuestions((current) => [...current, addedQuestion]);
      setActiveQuestionId(addedQuestion.id);
      setActionMessage('Добавлен новый вопрос. Заполните его и сохраните.');
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось добавить вопрос. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsAddingQuestion(false);
    }
  };

  const handleSaveQuestion = async () => {
    if (!activeQuestion) return;

    const payload = toQuestionCreatePayload(activeQuestion);
    if (!payload) {
      setActionError('Этот тип вопроса доступен только для просмотра.');
      return;
    }

    setActionError('');
    setActionMessage('');
    setIsSavingQuestion(true);
    try {
      await updateQuestion(activeQuestion.id, payload);
      try {
        await updateTestQuestion(testId, activeQuestion.id, {
          is_required: activeQuestion.isRequired,
          mode: activeQuestion.mode ?? 'all_or_nothing',
          max_score: activeQuestion.points,
          penalty_per_error: activeQuestion.penaltyPerError ?? 0,
        });
      } catch (requestError) {
        const detail =
          requestError instanceof ApiError
            ? requestError.message
            : 'Проверьте соединение и попробуйте ещё раз.';
        setActionError(`Содержимое вопроса сохранено, но его настройки в тесте не обновлены. ${detail}`);
        return;
      }
      setActionMessage('Вопрос сохранён.');
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось сохранить содержимое вопроса. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!activeQuestion || !window.confirm('Убрать вопрос из этого теста?')) return;

    setActionError('');
    setActionMessage('');
    setIsDeletingQuestion(true);
    try {
      await removeQuestionFromTest(testId, activeQuestion.id);
      const remainingQuestions = questions.filter((question) => question.id !== activeQuestion.id);
      setQuestions(remainingQuestions);
      setActiveQuestionId(remainingQuestions[0]?.id ?? null);
      if (remainingQuestions.length > 0) {
        try {
          await reorderTestQuestions(testId, {
            items: remainingQuestions.map((question, index) => ({
              question_id: question.id,
              order_questions: index + 1,
            })),
          });
        } catch (requestError) {
          const detail =
            requestError instanceof ApiError
              ? requestError.message
              : 'Проверьте соединение и попробуйте ещё раз.';
          setActionError(`Вопрос удалён, но порядок оставшихся вопросов не обновлён. ${detail}`);
          return;
        }
      }
      setActionMessage('Вопрос убран из теста.');
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось убрать вопрос. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsDeletingQuestion(false);
    }
  };

  //изменение типа
  const handleTypeChange = (newType: TestQuestion['type']) => {
    if (!activeQuestion) return;
    const updates: Partial<TestQuestion> = { type: newType };
    if (newType === 'matching') {
      updates.pairs = activeQuestion.type === 'matching' ? activeQuestion.pairs ?? [] : [];
    }
    if (newType === 'sequence') {
      updates.sequenceItems = activeQuestion.type === 'sequence' ? activeQuestion.sequenceItems ?? [] : [];
    }
    if (newType === 'text_input') {
      updates.correctAnswers =
        activeQuestion.type === 'text_input' ? activeQuestion.correctAnswers ?? [] : [''];
    }
    if (newType === 'parameterized_task') {
      updates.parameterizedTask =
        activeQuestion.type === 'parameterized_task'
          ? activeQuestion.parameterizedTask ?? { template: '', answerFormula: '', parameters: [] }
          : { template: '', answerFormula: '', parameters: [] };
    }
    if (newType === 'single' || newType === 'multiple') {
      const currentOptions =
        activeQuestion.type === 'single' || activeQuestion.type === 'multiple'
          ? activeQuestion.options
          : [];
      const options = currentOptions.length
        ? currentOptions
        : [
            { id: `o_${Date.now()}_1`, text: '', isCorrect: true },
            { id: `o_${Date.now()}_2`, text: '', isCorrect: false },
          ];
      updates.options =
        newType === 'single'
          ? options.map((option) => ({
              ...option,
              isCorrect: option.id === (options.find((item) => item.isCorrect)?.id ?? options[0].id),
            }))
          : options;
    }
    updateActiveQuestion(updates);
  };

  //drag & drop
  const handleAnswerDragStart = (event: React.DragEvent, type: 'option' | 'sequence', dragId: string) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragId);
    setDraggedAnswer({ type, id: dragId });
  };

  //варианты ответов
  const handleAddOption = () =>
    patchActive('options', (l) => [...l, { id: `o_${Date.now()}`, text: '', isCorrect: false }]);
  const setSingleCorrect = (optionId: string) => {
    if (!activeQuestion?.options) return;
    updateActiveQuestion({
      options: activeQuestion.options.map((o) => ({ ...o, isCorrect: o.id === optionId })),
    });
  };
  const toggleMultipleCorrect = (optionId: string) => {
    if (!activeQuestion?.options) return;
    updateActiveQuestion({
      options: activeQuestion.options.map((o) => (o.id === optionId ? { ...o, isCorrect: !o.isCorrect } : o)),
    });
  };

  //сопоставление
  const handleAddPair = () =>
    patchActive('pairs', (l) => [...l, { id: `p_${Date.now()}`, left: '', right: '' }]);

  //последовательность
  const handleAddSequenceItem = () =>
    patchActive('sequenceItems', (l) => [...l, { id: `s_${Date.now()}`, text: '' }]);

  if (!isValidTestId) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-dark-bg text-text-main">
        <h1 className="text-xl font-semibold">Некорректный идентификатор теста.</h1>
        <button
          type="button"
          onClick={() => navigate('/tests')}
          className="rounded-md bg-[#238636] px-4 py-2 text-sm text-white hover:bg-[#2EA043]"
        >
          Вернуться к тестам
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-dark-bg text-sm text-text-muted">
        Загружаем тест...
      </div>
    );
  }

  if (loadError || !test) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-dark-bg text-text-main">
        <h1 className="text-xl font-semibold">{loadError || 'Тест не найден'}</h1>
        <button
          type="button"
          onClick={() => navigate('/tests')}
          className="rounded-md bg-[#238636] px-4 py-2 text-sm text-white hover:bg-[#2EA043]"
        >
          Вернуться к тестам
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-dark-bg text-text-main">

      {/*заголовок*/}
      {activeTab !== 'Вопросы' && (
        <div className="shrink-0 px-5 pb-2 pt-2 md:px-7">
          <div className="mb-3 flex items-center gap-2 overflow-hidden text-sm">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="shrink-0 text-[#6E7681] hover:text-text-main"
            >
              testcore
            </button>
            <span className="text-[#484F58]">›</span>
            <button
              type="button"
              onClick={() => navigate('/tests')}
              className="shrink-0 text-[#6E7681] hover:text-text-main"
            >
              Тесты
            </button>
            <span className="text-[#484F58]">›</span>
            <span className="truncate text-[#C9D1D9]">{test.title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-text-main md:text-2xl">{title}</h1>
          </div>

          <p className="mt-1.5 text-xs text-text-muted">
            {speciality || 'Специальность не указана'} · {questions.length} вопросов · {totalPoints} б
          </p>
        </div>
      )}

      {/*вкладки*/}
      <div className="flex h-10.5 shrink-0 items-center gap-6 overflow-x-auto border-b border-dark-border px-5 md:px-7">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`relative h-full shrink-0 text-sm transition-colors ${
              activeTab === tab ? 'font-medium text-text-main' : 'text-text-muted hover:text-text-main'
            }`}
          >
            {tab}
            {activeTab === tab && (
              <span className="absolute bottom-0 left-0 h-0.75 w-full rounded-t-full bg-accent" />
            )}
          </button>
        ))}
      </div>

      {/*содержимое*/}
      <div
        className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto ${
          activeTab === 'Вопросы' ? '' : 'px-5 pb-3 pt-3 md:px-7 md:pt-4'
        }`}
      >
        <div className={`mx-auto w-full ${activeTab === 'Вопросы' ? 'h-full max-w-none' : 'max-w-375'}`}>

          {/*основное*/}
          {activeTab === 'Основное' && (
            <div className="flex flex-col gap-3">
              <section className={cardClass}>
                <div className="mb-3">
                  <label className={labelClass}>Название *</label>
                  <input value={title} readOnly className={`${inputClass} cursor-not-allowed opacity-75`} />
                </div>

                <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Специальность</label>
                    <p className="text-sm text-text-main">{speciality || '—'}</p>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Описание</label>
                  <textarea
                    value={description}
                    readOnly
                    rows={4}
                    className="min-h-17.5 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none opacity-75"
                  />
                </div>
              </section>

              <section className={cardClass}>
                <label className={labelClass}>Инструкция для студента</label>
                <textarea
                  value={instruction}
                  readOnly
                  rows={5}
                  className="min-h-35 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none opacity-75"
                />
              </section>

              <p className="text-xs text-text-muted">
                Метаданные теста доступны только для просмотра: backend пока не предоставляет ручку их изменения.
              </p>
            </div>
          )}

          {/*вопросы*/}
          {activeTab === 'Вопросы' && (
            <div className="flex h-full w-full min-h-0 flex-col overflow-hidden bg-dark-panel">

              <div className="flex h-13.75 shrink-0 items-center justify-between gap-2 border-b border-dark-border px-6 py-3.5">
                <div className="text-sm font-semibold text-text-main">
                  Вопросы · {questions.length}
                  <span className="text-text-muted"> · Σ {totalPoints}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    disabled={isAddingQuestion || isSavingQuestion || isDeletingQuestion}
                    className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isAddingQuestion ? 'Добавляем...' : '+ Вопрос'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteQuestion}
                    disabled={!activeQuestion || isDeletingQuestion || isSavingQuestion}
                    className="rounded-md border border-dark-border px-2.5 py-1.5 text-xs text-text-muted hover:bg-dark-hover hover:text-[#F85149] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDeletingQuestion ? 'Удаляем...' : 'Убрать'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      showPreview ? 'border-accent/60 text-text-main' : 'border-dark-border text-text-muted hover:bg-dark-hover'
                    }`}
                  >
                    {showPreview ? 'Скрыть превью' : 'Превью'}
                  </button>
                </div>
              </div>

              {(actionError || actionMessage) && (
                <p
                  role={actionError ? 'alert' : 'status'}
                  className={`shrink-0 border-b border-dark-border px-6 py-2 text-xs ${
                    actionError ? 'text-[#F85149]' : 'text-[#3FB950]'
                  }`}
                >
                  {actionError || actionMessage}
                </p>
              )}

              <div
                className={`grid min-h-0 flex-1 ${
                  showPreview
                    ? 'grid-cols-[minmax(0,25%)_minmax(0,43.333333%)_minmax(0,31.666667%)]'
                    : 'grid-cols-[300px_minmax(0,1fr)]'
                } max-[900px]:grid-cols-[minmax(160px,30%)_minmax(0,1fr)]`}
              >
                {/*левая колонка*/}
                <aside className="flex h-full min-h-0 w-full min-w-0 flex-col border-r border-dark-border">
                  <div className="shrink-0 border-b border-dark-border p-2">
                    <input
                      value={questionSearch}
                      onChange={(e) => setQuestionSearch(e.target.value)}
                      placeholder="Поиск..."
                      className="h-8 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none placeholder:text-text-muted focus:border-accent"
                    />
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    {filteredQuestions.map((q) => {
                      const index = questions.findIndex((item) => item.id === q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveQuestionId(q.id)}
                          disabled={isSavingQuestion || isDeletingQuestion}
                          className={`flex min-h-14 w-full items-start gap-2 border-b border-dark-border/70 px-2.5 py-2 text-left transition-colors ${
                            activeQuestionId === q.id
                              ? 'border-l-2 border-l-accent bg-[#1C2128] text-text-main'
                              : 'text-text-muted hover:bg-dark-hover'
                          } disabled:cursor-not-allowed`}
                        >
                          <span className="mt-0.5 w-3 shrink-0 text-[11px] text-text-muted">{index + 1}</span>
                          <span className="min-w-0 flex-1 text-xs leading-4">{q.text || 'Без названия'}</span>
                          <span className="shrink-0 whitespace-nowrap text-[10px] text-text-muted">
                            {TYPE_MARK[q.type]} {q.points}
                          </span>
                        </button>
                      );
                    })}
                    {filteredQuestions.length === 0 && (
                      <p className="p-4 text-center text-xs text-text-muted">
                        {questions.length ? 'Ничего не найдено' : 'Нет вопросов'}
                      </p>
                    )}
                  </div>
                </aside>

                {/*центральная колонка*/}
                <section className="h-full min-h-0 min-w-0 overflow-y-auto border-r border-dark-border bg-dark-bg p-5">
                  {activeQuestion ? (
                    activeQuestion.isEditable === false ? (
                      <div className="flex flex-col gap-4">
                        <p className="rounded-md border border-dark-border bg-dark-panel p-3 text-xs text-text-muted">
                          Этот тип вопроса доступен только для просмотра: API пока не поддерживает его редактирование.
                        </p>
                        <div>
                          <label className={labelClass}>Тип</label>
                          <p className="text-sm text-text-main">{TYPE_LABEL[activeQuestion.type]}</p>
                        </div>
                        <div>
                          <label className={labelClass}>Текст</label>
                          <p className="whitespace-pre-wrap text-sm text-text-main">{activeQuestion.text || '—'}</p>
                        </div>
                        {activeQuestion.type === 'text_input' && (
                          <div>
                            <label className={labelClass}>Допустимые ответы</label>
                            <p className="text-sm text-text-main">
                              {activeQuestion.correctAnswers?.join(', ') || 'Не указаны'}
                            </p>
                          </div>
                        )}
                        {activeQuestion.type === 'parameterized_task' && (
                          <div className="flex flex-col gap-3">
                            <div>
                              <label className={labelClass}>Шаблон</label>
                              <p className="whitespace-pre-wrap text-sm text-text-main">
                                {activeQuestion.parameterizedTask?.template || '—'}
                              </p>
                            </div>
                            <div>
                              <label className={labelClass}>Формула ответа</label>
                              <p className="whitespace-pre-wrap text-sm text-text-main">
                                {activeQuestion.parameterizedTask?.answerFormula || '—'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                    <fieldset disabled={isSavingQuestion} className="flex min-w-0 flex-col gap-4">

                      <div>
                        <label className={labelClass}>Тип</label>
                        <select
                          value={activeQuestion.type}
                          onChange={(e) => handleTypeChange(e.target.value as TestQuestion['type'])}
                          className={inputClass}
                        >
                          {EDITABLE_TYPES.map((t) => (
                            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>Текст</label>
                        <textarea
                          value={activeQuestion.text}
                          onChange={(e) => updateActiveQuestion({ text: e.target.value })}
                          rows={3}
                          className="min-h-16 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                          placeholder="Введите текст вопроса..."
                        />
                      </div>

                      {(activeQuestion.type === 'single' || activeQuestion.type === 'multiple') && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">Варианты</label>
                            <button
                              type="button"
                              onClick={handleAddOption}
                              className="rounded-md border border-dark-border px-2 py-1 text-xs font-medium text-text-muted hover:bg-dark-hover hover:text-text-main"
                            >
                              + вариант
                            </button>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.options?.map((opt) => (
                              <div
                                key={opt.id}
                                className="flex min-h-10 items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2"
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => reorderItem('option', 'options', opt.id)}
                              >
                                <button
                                  type="button"
                                  draggable
                                  aria-label="Переместить вариант"
                                  title="Перетащите, чтобы поменять порядок"
                                  onDragStart={(e) => handleAnswerDragStart(e, 'option', opt.id)}
                                  onDragEnd={() => setDraggedAnswer(null)}
                                  className="cursor-grab px-1 text-xs text-text-muted active:cursor-grabbing"
                                >
                                  =
                                </button>
                                <input
                                  type={activeQuestion.type === 'single' ? 'radio' : 'checkbox'}
                                  name={`q_${activeQuestion.id}`}
                                  checked={opt.isCorrect}
                                  onChange={() =>
                                    activeQuestion.type === 'single'
                                      ? setSingleCorrect(opt.id)
                                      : toggleMultipleCorrect(opt.id)
                                  }
                                  className="ml-1 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                                />
                                <input
                                  value={opt.text}
                                  onChange={(e) => updateItem('options', opt.id, { text: e.target.value })}
                                  placeholder="Текст варианта"
                                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-xs text-text-main outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem('options', opt.id)}
                                  aria-label="Удалить вариант"
                                  className="p-1 text-lg leading-none text-text-muted hover:text-[#F85149]"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeQuestion.type === 'matching' && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">Пары</label>
                            <button type="button" onClick={handleAddPair} className="text-xs font-medium text-accent">
                              + пара
                            </button>
                          </div>
                          <div className="flex flex-col gap-2">
                            {activeQuestion.pairs?.map((pair) => (
                              <div key={pair.id} className="flex items-center gap-2">
                                <input
                                  value={pair.left}
                                  onChange={(e) => updateItem('pairs', pair.id, { left: e.target.value })}
                                  placeholder="Левая часть"
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-sm text-text-main outline-none focus:border-accent"
                                />
                                <span className="text-text-muted">⇄</span>
                                <input
                                  value={pair.right}
                                  onChange={(e) => updateItem('pairs', pair.id, { right: e.target.value })}
                                  placeholder="Правая часть"
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-sm text-text-main outline-none focus:border-accent"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem('pairs', pair.id)}
                                  className="text-text-muted hover:text-[#F85149]"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeQuestion.type === 'sequence' && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">Элементы</label>
                            <button
                              type="button"
                              onClick={handleAddSequenceItem}
                              className="text-xs font-medium text-accent"
                            >
                              + элемент
                            </button>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.sequenceItems?.map((item, idx) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2 py-1"
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => reorderItem('sequence', 'sequenceItems', item.id)}
                              >
                                <button
                                  type="button"
                                  draggable
                                  aria-label="Переместить элемент"
                                  title="Перетащите, чтобы поменять порядок"
                                  onDragStart={(e) => handleAnswerDragStart(e, 'sequence', item.id)}
                                  onDragEnd={() => setDraggedAnswer(null)}
                                  className="cursor-grab px-1 text-xs text-text-muted active:cursor-grabbing"
                                >
                                  =
                                </button>
                                <span className="pl-1 text-xs text-text-muted">{idx + 1}</span>
                                <input
                                  value={item.text}
                                  onChange={(e) => updateItem('sequenceItems', item.id, { text: e.target.value })}
                                  placeholder="Текст элемента"
                                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-text-main outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem('sequenceItems', item.id)}
                                  className="p-1 text-text-muted hover:text-[#F85149]"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeQuestion.type === 'text_input' && (
                        <div>
                          <label className={labelClass}>Правильные ответы, по одному на строку</label>
                          <textarea
                            value={(activeQuestion.correctAnswers ?? []).join('\n')}
                            onChange={(event) =>
                              updateActiveQuestion({
                                correctAnswers: event.target.value.split('\n'),
                              })
                            }
                            rows={3}
                            className="min-h-16 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                            placeholder="Введите допустимые варианты ответа"
                          />
                        </div>
                      )}

                      {activeQuestion.type === 'parameterized_task' && (
                        <div className="flex flex-col gap-3">
                          <div>
                            <label className={labelClass}>Шаблон задания</label>
                            <textarea
                              value={activeQuestion.parameterizedTask?.template ?? ''}
                              onChange={(event) =>
                                updateActiveQuestion({
                                  parameterizedTask: {
                                    template: event.target.value,
                                    answerFormula:
                                      activeQuestion.parameterizedTask?.answerFormula ?? '',
                                    parameters:
                                      activeQuestion.parameterizedTask?.parameters ?? [],
                                  },
                                })
                              }
                              rows={2}
                              className="min-h-14 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                              placeholder="Текст с переменными задания"
                            />
                          </div>
                          <div>
                            <label className={labelClass}>Формула правильного ответа</label>
                            <input
                              value={activeQuestion.parameterizedTask?.answerFormula ?? ''}
                              onChange={(event) =>
                                updateActiveQuestion({
                                  parameterizedTask: {
                                    template: activeQuestion.parameterizedTask?.template ?? '',
                                    answerFormula: event.target.value,
                                    parameters:
                                      activeQuestion.parameterizedTask?.parameters ?? [],
                                  },
                                })
                              }
                              className={inputClass}
                              placeholder="Формула"
                            />
                          </div>
                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <label className="block text-xs text-text-muted">Параметры</label>
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveQuestion({
                                    parameterizedTask: {
                                      template: activeQuestion.parameterizedTask?.template ?? '',
                                      answerFormula:
                                        activeQuestion.parameterizedTask?.answerFormula ?? '',
                                      parameters: [
                                        ...(activeQuestion.parameterizedTask?.parameters ?? []),
                                        { name: '', minValue: 0, maxValue: 0 },
                                      ],
                                    },
                                  })
                                }
                                className="text-xs font-medium text-accent"
                              >
                                + параметр
                              </button>
                            </div>
                            <div className="flex flex-col gap-2">
                              {(activeQuestion.parameterizedTask?.parameters ?? []).map(
                                (parameter, index) => (
                                  <div
                                    key={`${parameter.name}-${index}`}
                                    className="flex flex-wrap items-end gap-2"
                                  >
                                    <label className="min-w-24 flex-1 text-[11px] text-text-muted">
                                      Имя
                                      <input
                                        value={parameter.name}
                                        onChange={(event) => {
                                          const parameters = [
                                            ...(activeQuestion.parameterizedTask?.parameters ?? []),
                                          ];
                                          parameters[index] = {
                                            ...parameter,
                                            name: event.target.value,
                                          };
                                          updateActiveQuestion({
                                            parameterizedTask: {
                                              template:
                                                activeQuestion.parameterizedTask?.template ?? '',
                                              answerFormula:
                                                activeQuestion.parameterizedTask?.answerFormula ?? '',
                                              parameters,
                                            },
                                          });
                                        }}
                                        className={`${inputClass} mt-1`}
                                      />
                                    </label>
                                    <label className="w-24 text-[11px] text-text-muted">
                                      Минимум
                                      <input
                                        type="number"
                                        step="any"
                                        value={parameter.minValue}
                                        onChange={(event) => {
                                          const parameters = [
                                            ...(activeQuestion.parameterizedTask?.parameters ?? []),
                                          ];
                                          parameters[index] = {
                                            ...parameter,
                                            minValue: Number(event.target.value),
                                          };
                                          updateActiveQuestion({
                                            parameterizedTask: {
                                              template:
                                                activeQuestion.parameterizedTask?.template ?? '',
                                              answerFormula:
                                                activeQuestion.parameterizedTask?.answerFormula ?? '',
                                              parameters,
                                            },
                                          });
                                        }}
                                        className={`${inputClass} mt-1`}
                                      />
                                    </label>
                                    <label className="w-24 text-[11px] text-text-muted">
                                      Максимум
                                      <input
                                        type="number"
                                        step="any"
                                        value={parameter.maxValue}
                                        onChange={(event) => {
                                          const parameters = [
                                            ...(activeQuestion.parameterizedTask?.parameters ?? []),
                                          ];
                                          parameters[index] = {
                                            ...parameter,
                                            maxValue: Number(event.target.value),
                                          };
                                          updateActiveQuestion({
                                            parameterizedTask: {
                                              template:
                                                activeQuestion.parameterizedTask?.template ?? '',
                                              answerFormula:
                                                activeQuestion.parameterizedTask?.answerFormula ?? '',
                                              parameters,
                                            },
                                          });
                                        }}
                                        className={`${inputClass} mt-1`}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateActiveQuestion({
                                          parameterizedTask: {
                                            template:
                                              activeQuestion.parameterizedTask?.template ?? '',
                                            answerFormula:
                                              activeQuestion.parameterizedTask?.answerFormula ?? '',
                                            parameters: (
                                              activeQuestion.parameterizedTask?.parameters ?? []
                                            ).filter((_, itemIndex) => itemIndex !== index),
                                          },
                                        })
                                      }
                                      className="mb-1 p-1 text-lg leading-none text-text-muted hover:text-[#F85149]"
                                      aria-label="Удалить параметр"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ),
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-1 flex flex-wrap items-center gap-4 border-t border-dark-border pt-3">
                        <div>
                          <label className={labelClass}>Баллы</label>
                          <input
                            type="number"
                            min="0"
                            value={activeQuestion.points}
                            onChange={(e) => updateActiveQuestion({ points: Number(e.target.value) })}
                            className="h-8 w-20 rounded-md border border-dark-border bg-input-bg px-2 text-sm text-text-main outline-none focus:border-accent"
                          />
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 pt-4 text-xs text-text-main">
                          <input
                            type="checkbox"
                            checked={activeQuestion.isRequired}
                            onChange={(e) => updateActiveQuestion({ isRequired: e.target.checked })}
                            className="h-4 w-4 accent-accent"
                          />
                          обязательный
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveQuestion}
                        disabled={isSavingQuestion || isAddingQuestion || isDeletingQuestion}
                        className="self-start rounded-md bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent/80 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isSavingQuestion ? 'Сохраняем...' : 'Сохранить вопрос'}
                      </button>
                    </fieldset>
                    )
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-text-muted">
                      Выберите вопрос для редактирования
                    </div>
                  )}
                </section>

                {/*правая колонка — превью*/}
                {showPreview && (
                  <aside className="h-full min-h-0 w-full min-w-0 overflow-y-auto p-4.5 max-[900px]:hidden">
                    {activeQuestion ? (
                      <div>
                        <div className="mb-3 flex items-center justify-between text-xs text-text-muted">
                          <span>Вопрос {activeIndex + 1} / {questions.length}</span>
                        </div>
                        <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-dark-border">
                          <div
                            className="h-full bg-accent"
                            style={{ width: `${questions.length ? ((activeIndex + 1) / questions.length) * 100 : 0}%` }}
                          />
                        </div>
                        <h3 className="mb-3 text-sm font-semibold text-text-main">
                          {activeQuestion.text || 'Текст вопроса'}
                        </h3>

                        {(activeQuestion.type === 'single' || activeQuestion.type === 'multiple') && (
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.options?.map((opt) => (
                              <div
                                key={opt.id}
                                className={`flex min-h-10 items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${
                                  opt.isCorrect
                                    ? 'border-[#388BFD] bg-[#1C2A3A] text-text-main'
                                    : 'border-dark-border bg-dark-bg text-text-muted'
                                }`}
                              >
                                <div
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                                    opt.isCorrect ? 'border-accent bg-accent text-white' : 'border-[#484F58]'
                                  } ${activeQuestion.type === 'single' ? 'rounded-full' : 'rounded-sm'}`}
                                >
                                  {opt.isCorrect && <span className="text-[10px]">✓</span>}
                                </div>
                                <span>{opt.text || 'Вариант ответа'}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'matching' && (
                          <div className="flex flex-col gap-2">
                            {activeQuestion.pairs?.map((pair) => (
                              <div key={pair.id} className="flex items-center gap-2">
                                <div className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2 py-2 text-xs text-text-main">
                                  {pair.left || '...'}
                                </div>
                                <span className="text-text-muted">⇄</span>
                                <select
                                  defaultValue=""
                                  aria-label={`Выберите соответствие для ${pair.left || 'элемента'}`}
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2 py-2 text-xs text-text-muted outline-none focus:border-accent"
                                >
                                  <option value="" disabled>Выберите...</option>
                                  {activeQuestion.pairs?.map((optionPair, index) => (
                                    <option key={optionPair.id} value={optionPair.id}>
                                      {optionPair.right || `Вариант ${index + 1}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'sequence' && (
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.sequenceItems?.map((item, idx) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-xs text-text-main"
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => reorderItem('sequence', 'sequenceItems', item.id)}
                              >
                                <button
                                  type="button"
                                  draggable
                                  aria-label="Переместить элемент"
                                  title="Перетащите, чтобы поменять порядок"
                                  onDragStart={(e) => handleAnswerDragStart(e, 'sequence', item.id)}
                                  onDragEnd={() => setDraggedAnswer(null)}
                                  className="cursor-grab text-text-muted active:cursor-grabbing"
                                >
                                  =
                                </button>
                                <span className="text-text-muted">{idx + 1}.</span>
                                <span>{item.text || 'Элемент'}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'text_input' && (
                          <p className="text-xs text-text-muted">
                            Допустимые ответы: {activeQuestion.correctAnswers?.join(', ') || 'не указаны'}
                          </p>
                        )}

                        {activeQuestion.type === 'parameterized_task' && (
                          <div className="flex flex-col gap-2 text-xs text-text-muted">
                            <p>Шаблон: {activeQuestion.parameterizedTask?.template || 'не указан'}</p>
                            <p>Формула ответа: {activeQuestion.parameterizedTask?.answerFormula || 'не указана'}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-text-muted">Превью</div>
                    )}
                  </aside>
                )}
              </div>
            </div>
          )}

          {/*публикация*/}
          {activeTab === 'Публикация' && (
            <div className="flex flex-col gap-3">
              <section className="min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5">
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">Статус</h2>
                <p className="text-xs text-text-muted">
                  Статус публикации задаётся у кампании: тест используется в тестировании и публикуется вместе с ним.
                </p>
              </section>

              <section className="min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5">
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">
                  Проверка перед публикацией
                </h2>

                <div className="flex flex-col gap-2 text-xs">
                  {([
                    [title.trim().length > 0, 'Название задано'],
                    [questions.length > 0, `${questions.length} ${questions.length === 1 ? 'вопрос добавлен' : 'вопросов добавлено'}`],
                    [questions.every((question) => question.text.trim().length > 0), 'у всех вопросов заполнен текст'],
                    [questions.every((question) => question.points > 0), 'у всех вопросов заданы баллы'],
                  ] as const).map(([ok, text]) => (
                    <div key={text} className={ok ? 'text-[#9DA7B3]' : 'text-[#F85149]'}>
                      {ok ? '✓' : '✕'} {text}
                    </div>
                  ))}

                  <div className="text-text-muted">Σ баллов за тест: {totalPoints}</div>
                </div>
              </section>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export { TestDetails };