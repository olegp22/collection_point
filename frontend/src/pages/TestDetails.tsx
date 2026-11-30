import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { mockTestsLibraryData } from '../data/testsLibrary';
import type {
  TestQuestion,
  TestOption,
  MatchPair,
} from '../data/testsLibrary';
import { mockSpecialities } from '../data/specialities';

type Tab = 'Основное' | 'Вопросы' | 'Публикация';

const tabs: Tab[] = ['Основное', 'Вопросы', 'Публикация'];

const inputClass =
  'h-[34px] w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';

const labelClass = 'mb-1 block text-xs text-text-muted';

const cardClass =
  'min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5';

function swapItemsById<T extends { id: string }>(
  items: T[],
  sourceId: string,
  targetId: string
) {
  const sourceIndex = items.findIndex((item) => item.id === sourceId);
  const targetIndex = items.findIndex((item) => item.id === targetId);

  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return items;
  }

  const reordered = [...items];
  [reordered[sourceIndex], reordered[targetIndex]] = [
    reordered[targetIndex],
    reordered[sourceIndex],
  ];
  return reordered;
}

function TestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const test = mockTestsLibraryData.find(
    (item) => item.id === Number(id)
  );

  const [activeTab, setActiveTab] = useState<Tab>('Основное');

  const [title, setTitle] = useState(test?.title ?? '');
  const [description, setDescription] = useState(
    test?.description ?? test?.subtitle ?? ''
  );
  const [speciality, setSpeciality] = useState(
    test?.speciality ?? mockSpecialities[0]?.title ?? 'Аналитик'
  );
  const [status, setStatus] = useState(
    test?.status ?? 'Опубликован'
  );
  const [instruction, setInstruction] = useState(
    test?.instruction ?? ''
  );

  const [questions, setQuestions] = useState<TestQuestion[]>(
    test?.questions ?? []
  );

  const [activeQuestionId, setActiveQuestionId] = useState<
    number | null
  >(test?.questions?.[0]?.id ?? null);

  const [questionSearch, setQuestionSearch] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [draggedAnswer, setDraggedAnswer] = useState<{
    type: 'option' | 'sequence';
    id: string;
  } | null>(null);

  const activeQuestion = questions.find(
    (q) => q.id === activeQuestionId
  );

  const totalPoints = questions.reduce(
    (sum, question) =>
      sum + (Number(question.points) || 0),
    0
  );

  const filteredQuestions = questions.filter((question) =>
    question.text
      .toLowerCase()
      .includes(questionSearch.toLowerCase())
  );

  const titleFilled = title.trim().length > 0;
  const questionsFilled =
    questions.length > 0 &&
    questions.every((question) => {
      if (!question.text.trim()) return false;

      if (question.type === 'single' || question.type === 'multiple') {
        return (
          (question.options?.length ?? 0) >= 2 &&
          question.options.every((option) => option.text.trim()) &&
          question.options.some((option) => option.isCorrect)
        );
      }

      if (question.type === 'matching') {
        const pairs = question.pairs ?? [];
        return (
          pairs.length >= 1 &&
          pairs.every(
            (pair) => pair.left.trim() && pair.right.trim()
          )
        );
      }

      const sequenceItems = question.sequenceItems ?? [];
      return (
        sequenceItems.length >= 2 &&
        sequenceItems.every((item) => item.text.trim())
      );
    });
  const pointsThresholdReached = totalPoints >= 70;

  // Импорт вопросов из JSON
  const handleImportQuestions = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(
          String(reader.result)
        );

        if (!Array.isArray(parsed)) {
          throw new Error('Ожидается JSON-массив вопросов');
        }

        const imported = parsed as TestQuestion[];

        if (
          !imported.every(
            (question) =>
              question &&
              typeof question.text === 'string' &&
              [
                'single',
                'multiple',
                'matching',
                'sequence',
              ].includes(question.type)
          )
        ) {
          throw new Error('Неверный формат вопросов');
        }

        const normalized = imported.map(
          (question, index) => ({
            ...question,
            id:
              Math.max(
                0,
                ...questions.map((item) => item.id)
              ) +
              index +
              1,
          })
        );

        setQuestions((current) => [
          ...current,
          ...normalized,
        ]);

        if (normalized[0]) {
          setActiveQuestionId(normalized[0].id);
        }
      } catch {
        window.alert(
          'Не удалось импортировать вопросы. Проверьте формат JSON.'
        );
      }

      event.target.value = '';
    };

    reader.readAsText(file);
  };

  // Добавление вопроса
  const handleAddQuestion = () => {
    const newId =
      questions.length > 0
        ? Math.max(...questions.map((q) => q.id)) + 1
        : 1;

    const newQuestion: TestQuestion = {
      id: newId,
      text: '',
      type: 'single',
      points: 1,
      isRequired: false,
      options: [
        {
          id: `o_${Date.now()}_1`,
          text: '',
          isCorrect: false,
        },
        {
          id: `o_${Date.now()}_2`,
          text: '',
          isCorrect: false,
        },
      ],
    };

    setQuestions([...questions, newQuestion]);
    setActiveQuestionId(newId);
  };

  // Обновление активного вопроса
  const updateActiveQuestion = (
    updates: Partial<TestQuestion>
  ) => {
    if (activeQuestionId === null) return;

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === activeQuestionId
          ? { ...q, ...updates }
          : q
      )
    );
  };

  // Варианты ответов
  const handleAddOption = () => {
    if (!activeQuestion) return;

    updateActiveQuestion({
      options: [
        ...(activeQuestion.options || []),
        {
          id: `o_${Date.now()}`,
          text: '',
          isCorrect: false,
        },
      ],
    });
  };

  const updateOption = (
    optionId: string,
    updates: Partial<TestOption>
  ) => {
    if (!activeQuestion?.options) return;

    updateActiveQuestion({
      options: activeQuestion.options.map((o) =>
        o.id === optionId ? { ...o, ...updates } : o
      ),
    });
  };

  const removeOption = (optionId: string) => {
    if (!activeQuestion?.options) return;

    updateActiveQuestion({
      options: activeQuestion.options.filter(
        (o) => o.id !== optionId
      ),
    });
  };

  const handleAnswerDragStart = (
    event: React.DragEvent,
    type: 'option' | 'sequence',
    id: string
  ) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    setDraggedAnswer({ type, id });
  };

  const reorderOptions = (targetId: string) => {
    if (
      draggedAnswer?.type !== 'option' ||
      !activeQuestion?.options
    ) {
      return;
    }

    updateActiveQuestion({
      options: swapItemsById(
        activeQuestion.options,
        draggedAnswer.id,
        targetId
      ),
    });
    setDraggedAnswer(null);
  };

  const setSingleCorrect = (optionId: string) => {
    if (!activeQuestion?.options) return;

    updateActiveQuestion({
      options: activeQuestion.options.map((o) => ({
        ...o,
        isCorrect: o.id === optionId,
      })),
    });
  };

  const toggleMultipleCorrect = (optionId: string) => {
    if (!activeQuestion?.options) return;

    updateActiveQuestion({
      options: activeQuestion.options.map((o) =>
        o.id === optionId
          ? { ...o, isCorrect: !o.isCorrect }
          : o
      ),
    });
  };

  // Сопоставление
  const handleAddPair = () => {
    if (!activeQuestion) return;

    updateActiveQuestion({
      pairs: [
        ...(activeQuestion.pairs || []),
        {
          id: `p_${Date.now()}`,
          left: '',
          right: '',
        },
      ],
    });
  };

  const updatePair = (
    pairId: string,
    updates: Partial<MatchPair>
  ) => {
    if (!activeQuestion?.pairs) return;

    updateActiveQuestion({
      pairs: activeQuestion.pairs.map((p) =>
        p.id === pairId ? { ...p, ...updates } : p
      ),
    });
  };

  const removePair = (pairId: string) => {
    if (!activeQuestion?.pairs) return;

    updateActiveQuestion({
      pairs: activeQuestion.pairs.filter(
        (p) => p.id !== pairId
      ),
    });
  };

  // Последовательность
  const handleAddSequenceItem = () => {
    if (!activeQuestion) return;

    updateActiveQuestion({
      sequenceItems: [
        ...(activeQuestion.sequenceItems || []),
        {
          id: `s_${Date.now()}`,
          text: '',
        },
      ],
    });
  };

  const updateSequenceItem = (
    itemId: string,
    text: string
  ) => {
    if (!activeQuestion?.sequenceItems) return;

    updateActiveQuestion({
      sequenceItems: activeQuestion.sequenceItems.map((i) =>
        i.id === itemId ? { ...i, text } : i
      ),
    });
  };

  const removeSequenceItem = (itemId: string) => {
    if (!activeQuestion?.sequenceItems) return;

    updateActiveQuestion({
      sequenceItems: activeQuestion.sequenceItems.filter(
        (i) => i.id !== itemId
      ),
    });
  };

  const reorderSequenceItems = (targetId: string) => {
    if (
      draggedAnswer?.type !== 'sequence' ||
      !activeQuestion?.sequenceItems
    ) {
      return;
    }

    updateActiveQuestion({
      sequenceItems: swapItemsById(
        activeQuestion.sequenceItems,
        draggedAnswer.id,
        targetId
      ),
    });
    setDraggedAnswer(null);
  };

  // Изменение типа вопроса
  const handleTypeChange = (
    newType: TestQuestion['type']
  ) => {
    if (!activeQuestion) return;

    const updates: Partial<TestQuestion> = {
      type: newType,
    };

    if (
      newType === 'matching' &&
      !activeQuestion.pairs
    ) {
      updates.pairs = [];
    }

    if (
      newType === 'sequence' &&
      !activeQuestion.sequenceItems
    ) {
      updates.sequenceItems = [];
    }

    if (
      (newType === 'single' || newType === 'multiple') &&
      !activeQuestion.options
    ) {
      updates.options = [];
    }

    updateActiveQuestion(updates);
  };

  if (!test) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-dark-bg text-text-main">
        <h1 className="text-xl font-semibold">
          Тест не найден
        </h1>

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

      {/* Заголовок */}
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

          <span className="truncate text-[#C9D1D9]">
            {test.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-text-main md:text-2xl">
            {title}
          </h1>

          <span
            className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${
              status.toLowerCase().includes('опубликован')
                ? 'bg-[#102A43] text-[#58A6FF]'
                : 'bg-dark-hover text-text-muted'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                status.toLowerCase().includes('опубликован')
                  ? 'bg-[#58A6FF]'
                  : 'bg-text-muted'
              }`}
            />
            {status}
          </span>
        </div>

        <p className="mt-1.5 text-xs text-text-muted">
          {speciality} · {questions.length} вопросов · 30 мин · 100 б
        </p>
      </div>
      )}

      {/* Вкладки */}
      <div className="flex h-10.5 shrink-0 items-center gap-6 overflow-x-auto border-b border-dark-border px-5 md:px-7">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`relative h-full shrink-0 text-sm transition-colors ${
              activeTab === tab
                ? 'font-medium text-text-main'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            {tab}

            {activeTab === tab && (
              <span className="absolute bottom-0 left-0 h-0.75 w-full rounded-t-full bg-accent" />
            )}
          </button>
        ))}
      </div>

      {/* Содержимое */}
      <div
        className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto ${
          activeTab === 'Вопросы'
            ? ''
            : 'px-5 pb-3 pt-3 md:px-7 md:pt-4'
        }`}
      >
        <div
          className={`mx-auto w-full ${
            activeTab === 'Вопросы'
              ? 'h-full max-w-none'
              : 'max-w-375'
          }`}
        >

          {/* ОСНОВНОЕ */}
          {activeTab === 'Основное' && (
            <div className="flex flex-col gap-3">
              <section className={cardClass}>
                <div className="mb-3">
                  <label className={labelClass}>
                    Название *
                  </label>

                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>
                      Специальность
                    </label>

                    <select
                      value={speciality}
                      onChange={(e) =>
                        setSpeciality(e.target.value)
                      }
                      className={inputClass}
                    >
                      {mockSpecialities.map((item) => (
                        <option
                          key={item.id}
                          value={item.title}
                        >
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>
                      Статус
                    </label>

                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value)
                      }
                      className={inputClass}
                    >
                      <option>Опубликован</option>
                      <option>Черновик</option>
                      <option>Архив</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Описание
                  </label>

                  <textarea
                    value={description}
                    onChange={(e) =>
                      setDescription(e.target.value)
                    }
                    rows={4}
                    className="min-h-17.5 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                  />
                </div>
              </section>

              <section className={cardClass}>
                <label className={labelClass}>
                      Инструкция для студента
                </label>

                <textarea
                  value={instruction}
                  onChange={(e) =>
                    setInstruction(e.target.value)
                  }
                  rows={5}
                  className="min-h-[140px] w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                />
              </section>
            </div>
          )}

          {/* ВОПРОСЫ */}
          {activeTab === 'Вопросы' && (
            <div className="flex h-full w-full min-h-0 flex-col overflow-hidden bg-dark-panel">

              {/* Верхняя панель — 55px */}
              <div className="flex h-[55px] shrink-0 items-center justify-between gap-2 border-b border-dark-border px-6 py-3.5">
                <div className="text-sm font-semibold text-text-main">
                  Вопросы · {questions.length}
                  <span className="text-text-muted">
                    {' '}· Σ {totalPoints}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <label className="cursor-pointer rounded-md border border-dark-border px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main">
                    Импорт

                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportQuestions}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80"
                  >
                    + Вопрос
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowPreview((visible) => !visible)
                    }
                    className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      showPreview
                        ? 'border-accent/60 text-text-main'
                        : 'border-dark-border text-text-muted hover:bg-dark-hover'
                    }`}
                  >
                    {showPreview
                      ? 'Скрыть превью'
                      : 'Превью'}
                  </button>
                </div>
              </div>

              {/* Три колонки — 300 / 520 / 380 px */}
              <div
                className={`grid min-h-0 flex-1 ${
                  showPreview
                    ? 'grid-cols-[minmax(0,25%)_minmax(0,43.333333%)_minmax(0,31.666667%)]'
                    : 'grid-cols-[300px_minmax(0,1fr)]'
                } max-[900px]:grid-cols-[minmax(160px,30%)_minmax(0,1fr)]`}
              >

                {/* Левая колонка — 300px */}
                <aside className="flex h-full min-h-0 w-full min-w-0 flex-col border-r border-dark-border">

                  <div className="shrink-0 border-b border-dark-border p-2">
                    <input
                      value={questionSearch}
                      onChange={(event) =>
                        setQuestionSearch(event.target.value)
                      }
                      placeholder="Поиск..."
                      className="h-8 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none placeholder:text-text-muted focus:border-accent"
                    />
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto">
                    {filteredQuestions.map((q) => {
                      const index = questions.findIndex(
                        (item) => item.id === q.id
                      );

                      const typeMark =
                        q.type === 'single'
                          ? '●'
                          : q.type === 'multiple'
                            ? '◉'
                            : q.type === 'matching'
                              ? '⇄'
                              : '≡';

                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            setActiveQuestionId(q.id)
                          }
                          className={`flex min-h-[56px] w-full items-start gap-2 border-b border-dark-border/70 px-2.5 py-2 text-left transition-colors ${
                            activeQuestionId === q.id
                              ? 'border-l-2 border-l-accent bg-[#1C2128] text-text-main'
                              : 'text-text-muted hover:bg-dark-hover'
                          }`}
                        >
                          <span className="mt-0.5 w-3 shrink-0 text-[11px] text-text-muted">
                            {index + 1}
                          </span>

                          <span className="min-w-0 flex-1 text-xs leading-4">
                            {q.text || 'Без названия'}
                          </span>

                          <span className="shrink-0 whitespace-nowrap text-[10px] text-text-muted">
                            {typeMark} {q.points}
                          </span>
                        </button>
                      );
                    })}

                    {filteredQuestions.length === 0 && (
                      <p className="p-4 text-center text-xs text-text-muted">
                        {questions.length
                          ? 'Ничего не найдено'
                          : 'Нет вопросов'}
                      </p>
                    )}
                  </div>
                </aside>

                {/* Центральная колонка — 520px */}
                <section className="h-full min-h-0 min-w-0 overflow-y-auto border-r border-dark-border bg-dark-bg p-5">

                  {activeQuestion ? (
                    <div className="flex flex-col gap-4">

                      {/* Тип */}
                      <div>
                        <label className={labelClass}>
                          Тип
                        </label>

                        <select
                          value={activeQuestion.type}
                          onChange={(e) =>
                            handleTypeChange(
                              e.target.value as TestQuestion['type']
                            )
                          }
                          className={inputClass}
                        >
                          <option value="single">
                            Один ответ
                          </option>
                          <option value="multiple">
                            Несколько ответов
                          </option>
                          <option value="matching">
                            Соотнесение
                          </option>
                          <option value="sequence">
                            Последовательность
                          </option>
                        </select>
                      </div>

                      {/* Текст вопроса */}
                      <div>
                        <label className={labelClass}>
                          Текст
                        </label>

                        <textarea
                          value={activeQuestion.text}
                          onChange={(e) =>
                            updateActiveQuestion({
                              text: e.target.value,
                            })
                          }
                          rows={3}
                          className="min-h-[64px] w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                          placeholder="Введите текст вопроса..."
                        />
                      </div>

                      {/* Варианты ответов */}
                      {(activeQuestion.type === 'single' ||
                        activeQuestion.type === 'multiple') && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">
                              Варианты
                            </label>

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
                                className="flex min-h-[40px] items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2"
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => reorderOptions(opt.id)}
                              >
                                <button
                                  type="button"
                                  draggable
                                  aria-label="Переместить вариант"
                                  title="Перетащите, чтобы поменять порядок"
                                  onDragStart={(event) =>
                                    handleAnswerDragStart(
                                      event,
                                      'option',
                                      opt.id
                                    )
                                  }
                                  onDragEnd={() => setDraggedAnswer(null)}
                                  className="cursor-grab px-1 text-xs text-text-muted active:cursor-grabbing"
                                >
                                  =
                                </button>

                                <input
                                  type={
                                    activeQuestion.type === 'single'
                                      ? 'radio'
                                      : 'checkbox'
                                  }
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
                                  onChange={(e) =>
                                    updateOption(opt.id, {
                                      text: e.target.value,
                                    })
                                  }
                                  placeholder="Текст варианта"
                                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-xs text-text-main outline-none"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeOption(opt.id)
                                  }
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

                      {/* Сопоставление */}
                      {activeQuestion.type === 'matching' && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">
                              Пары
                            </label>

                            <button
                              type="button"
                              onClick={handleAddPair}
                              className="text-xs font-medium text-accent"
                            >
                              + пара
                            </button>
                          </div>

                          <div className="flex flex-col gap-2">
                            {activeQuestion.pairs?.map((pair) => (
                              <div
                                key={pair.id}
                                className="flex items-center gap-2"
                              >
                                <input
                                  value={pair.left}
                                  onChange={(e) =>
                                    updatePair(pair.id, {
                                      left: e.target.value,
                                    })
                                  }
                                  placeholder="Левая часть"
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-sm text-text-main outline-none focus:border-accent"
                                />

                                <span className="text-text-muted">
                                  ⇄
                                </span>

                                <input
                                  value={pair.right}
                                  onChange={(e) =>
                                    updatePair(pair.id, {
                                      right: e.target.value,
                                    })
                                  }
                                  placeholder="Правая часть"
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-sm text-text-main outline-none focus:border-accent"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    removePair(pair.id)
                                  }
                                  className="text-text-muted hover:text-[#F85149]"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>

                          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-text-main">
                            <input
                              type="checkbox"
                              checked={
                                activeQuestion.shuffleRight || false
                              }
                              onChange={(e) =>
                                updateActiveQuestion({
                                  shuffleRight: e.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-accent"
                            />
                            перемешать правую колонку
                          </label>
                        </div>
                      )}

                      {/* Последовательность */}
                      {activeQuestion.type === 'sequence' && (
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="block text-xs text-text-muted">
                              Элементы
                            </label>

                            <button
                              type="button"
                              onClick={handleAddSequenceItem}
                              className="text-xs font-medium text-accent"
                            >
                              + элемент
                            </button>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.sequenceItems?.map(
                              (item, idx) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2 py-1"
                                  onDragOver={(event) => event.preventDefault()}
                                  onDrop={() => reorderSequenceItems(item.id)}
                                >
                                  <button
                                    type="button"
                                    draggable
                                    aria-label="Переместить элемент"
                                    title="Перетащите, чтобы поменять порядок"
                                    onDragStart={(event) =>
                                      handleAnswerDragStart(
                                        event,
                                        'sequence',
                                        item.id
                                      )
                                    }
                                    onDragEnd={() => setDraggedAnswer(null)}
                                    className="cursor-grab px-1 text-xs text-text-muted active:cursor-grabbing"
                                  >
                                    =
                                  </button>

                                  <span className="pl-1 text-xs text-text-muted">
                                    {idx + 1}
                                  </span>

                                  <input
                                    value={item.text}
                                    onChange={(e) =>
                                      updateSequenceItem(
                                        item.id,
                                        e.target.value
                                      )
                                    }
                                    placeholder="Текст элемента"
                                    className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-text-main outline-none"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeSequenceItem(item.id)
                                    }
                                    className="p-1 text-text-muted hover:text-[#F85149]"
                                  >
                                    ×
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}

                      {/* Баллы и обязательность */}
                      <div className="mt-1 flex flex-wrap items-center gap-4 border-t border-dark-border pt-3">
                        <div>
                          <label className={labelClass}>
                            Баллы
                          </label>

                          <input
                            type="number"
                            min="0"
                            value={activeQuestion.points}
                            onChange={(e) =>
                              updateActiveQuestion({
                                points: Number(e.target.value),
                              })
                            }
                            className="h-8 w-20 rounded-md border border-dark-border bg-input-bg px-2 text-sm text-text-main outline-none focus:border-accent"
                          />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 pt-4 text-xs text-text-main">
                          <input
                            type="checkbox"
                            checked={activeQuestion.isRequired}
                            onChange={(e) =>
                              updateActiveQuestion({
                                isRequired: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-accent"
                          />
                          обязательный
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-text-muted">
                      Выберите вопрос для редактирования
                    </div>
                  )}
                </section>

                {/* Правая колонка — 380px */}
                {showPreview && (
                  <aside className="h-full min-h-0 w-full min-w-0 overflow-y-auto p-[18px] max-[900px]:hidden">

                    {activeQuestion ? (
                      <div>
                        <div className="mb-3 flex items-center justify-between text-xs text-text-muted">
                          <span>
                            Вопрос{' '}
                            {questions.findIndex(
                              (q) => q.id === activeQuestion.id
                            ) + 1}{' '}
                            / {questions.length}
                          </span>
                        </div>

                        <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-dark-border">
                          <div
                            className="h-full bg-accent"
                            style={{
                              width: `${
                                questions.length
                                  ? ((questions.findIndex(
                                      (q) =>
                                        q.id === activeQuestion.id
                                    ) +
                                      1) /
                                      questions.length) *
                                    100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>

                        <h3 className="mb-3 text-sm font-semibold text-text-main">
                          {activeQuestion.text || 'Текст вопроса'}
                        </h3>

                        {(activeQuestion.type === 'single' ||
                          activeQuestion.type === 'multiple') && (
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.options?.map((opt) => (
                              <div
                                key={opt.id}
                                className={`flex min-h-[40px] items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${
                                  opt.isCorrect
                                    ? 'border-[#388BFD] bg-[#1C2A3A] text-text-main'
                                    : 'border-dark-border bg-dark-bg text-text-muted'
                                }`}
                              >
                                <div
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                                    opt.isCorrect
                                      ? 'border-accent bg-accent text-white'
                                      : 'border-[#484F58]'
                                  } ${
                                    activeQuestion.type === 'single'
                                      ? 'rounded-full'
                                      : 'rounded-sm'
                                  }`}
                                >
                                  {opt.isCorrect && (
                                    <span className="text-[10px]">
                                      ✓
                                    </span>
                                  )}
                                </div>

                                <span>
                                  {opt.text || 'Вариант ответа'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'matching' && (
                          <div className="flex flex-col gap-2">
                            {activeQuestion.pairs?.map((pair) => (
                              <div
                                key={pair.id}
                                className="flex items-center gap-2"
                              >
                                <div className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2 py-2 text-xs text-text-main">
                                  {pair.left || '...'}
                                </div>

                                <span className="text-text-muted">
                                  ⇄
                                </span>

                                <select
                                  defaultValue=""
                                  aria-label={`Выберите соответствие для ${pair.left || 'элемента'}`}
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2 py-2 text-xs text-text-muted outline-none focus:border-accent"
                                >
                                  <option value="" disabled>
                                    Выберите...
                                  </option>
                                  {activeQuestion.pairs?.map(
                                    (optionPair, index) => (
                                      <option
                                        key={optionPair.id}
                                        value={optionPair.id}
                                      >
                                        {optionPair.right ||
                                          `Вариант ${index + 1}`}
                                      </option>
                                    )
                                  )}
                                </select>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'sequence' && (
                          <div className="flex flex-col gap-1.5">
                            {activeQuestion.sequenceItems?.map(
                              (item, idx) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-xs text-text-main"
                                  onDragOver={(event) => event.preventDefault()}
                                  onDrop={() => reorderSequenceItems(item.id)}
                                >
                                  <button
                                    type="button"
                                    draggable
                                    aria-label="Переместить элемент"
                                    title="Перетащите, чтобы поменять порядок"
                                    onDragStart={(event) =>
                                      handleAnswerDragStart(
                                        event,
                                        'sequence',
                                        item.id
                                      )
                                    }
                                    onDragEnd={() => setDraggedAnswer(null)}
                                    className="cursor-grab text-text-muted active:cursor-grabbing"
                                  >
                                    =
                                  </button>

                                  <span className="text-text-muted">
                                    {idx + 1}.
                                  </span>

                                  <span>
                                    {item.text || 'Элемент'}
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-text-muted">
                        Превью
                      </div>
                    )}
                  </aside>
                )}
              </div>
            </div>
          )}

          {/* ПУБЛИКАЦИЯ */}
          {activeTab === 'Публикация' && (
            <div className="flex flex-col gap-3">
              <section className={cardClass}>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">
                  Статус
                </h2>

                <div className="flex flex-wrap items-center gap-5">
                  {(['Черновик', 'Опубликован', 'Архив'] as const).map(
                    (statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        aria-pressed={status === statusOption}
                        onClick={() => setStatus(statusOption)}
                        className={`py-1 text-xs transition-colors ${
                          status === statusOption
                            ? 'text-text-main'
                            : 'text-text-muted hover:text-text-main'
                        }`}
                      >
                        {statusOption}
                      </button>
                    )
                  )}
                </div>
              </section>

              <section className={cardClass}>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">
                  Проверка перед публикацией
                </h2>

                <div className="flex flex-col gap-2 text-xs">
                  <div
                    className={
                      titleFilled
                        ? 'text-[#9DA7B3]'
                        : 'text-[#F85149]'
                    }
                  >
                    {titleFilled ? '✓' : '✕'} Название задано
                  </div>

                  <div
                    className={
                      questionsFilled
                        ? 'text-[#9DA7B3]'
                        : 'text-[#F85149]'
                    }
                  >
                    {questionsFilled ? '✓' : '✕'} {questions.length} {questions.length === 1 ? 'вопрос заполнен' : 'вопросов заполнены'}
                  </div>

                  <div
                    className={
                      pointsThresholdReached
                        ? 'text-[#9DA7B3]'
                        : 'text-[#F85149]'
                    }
                  >
                    {pointsThresholdReached ? '✓' : '✕'} порог задач (70 б)
                  </div>

                  <div className="text-[#D29922]">
                    ⚠ ограничение времени не задано
                  </div>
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
