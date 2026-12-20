import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronRight, X } from 'lucide-react';
import { NumberStepper } from '../components/NumberStepper';
import { mockTestsLibraryData } from '../data/testsLibrary';
import type { TestQuestion } from '../data/testsLibrary';
import { mockSpecialities } from '../data/specialities';
import {
  getQuestionBank,
  saveQuestionBank,
  type Question,
  type QuestionBankEntry,
} from '../data/questionBank';
import { QuestionBank } from './QuestionBank';

type Tab = 'Основное' | 'Вопросы' | 'Публикация';
const tabs: Tab[] = ['Основное', 'Вопросы', 'Публикация'];

const inputClass =
  'h-[34px] w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';
const labelClass = 'mb-1 block text-xs text-text-muted';
const cardClass = 'min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5';

const TYPE_MARK: Record<TestQuestion['type'], string> = {
  single: '●',
  multiple: '◉',
  text: 'T',
  matching: '⇄',
  sequence: '≡',
};
const TYPE_LABEL: Record<TestQuestion['type'], string> = {
  single: 'Один ответ',
  multiple: 'Несколько ответов',
  text: 'Текстовый ответ',
  matching: 'Соотнесение',
  sequence: 'Последовательность',
};

const STATUS_OPTIONS = ['Опубликован', 'Черновик', 'Архив'];
const PUBLISH_STATUSES = ['Черновик', 'Опубликован', 'Архив'] as const;

type ListKey = 'options' | 'pairs' | 'sequenceItems';

type PreviewResponse = {
  selectedOptionIds: string[];
  text: string;
  matching: Record<string, string>;
  sequenceIds: string[];
};

function swapItemsById<T extends { id: string }>(items: T[], sourceId: string, targetId: string) {
  const s = items.findIndex((i) => i.id === sourceId);
  const t = items.findIndex((i) => i.id === targetId);
  if (s < 0 || t < 0 || s === t) return items;
  const next = [...items];
  [next[s], next[t]] = [next[t], next[s]];
  return next;
}

const getBankSourceKey = (entry: QuestionBankEntry) =>
  entry.sourceKey ?? entry.question.bankSourceKey ?? `bank:${entry.id}`;

const bankQuestionToTestQuestion = (
  entry: QuestionBankEntry,
  id: number,
): TestQuestion => {
  const question = entry.question;
  const sourceKey = getBankSourceKey(entry);
  const hasExpectedAnswer = question.type === 'text';

  return {
    id,
    text: question.text,
    type: question.type,
    options: hasExpectedAnswer
      ? []
      : question.answers.map((answer, index) => ({
          id: `${sourceKey}:option:${index}`,
          text: answer.text,
          isCorrect: answer.correct,
        })),
    ...(hasExpectedAnswer && {
      expectedAnswer:
        question.answers.find((answer) => answer.correct)?.text ??
        question.answers[0]?.text ??
        '',
    }),
    points: question.points,
    isRequired: question.required,
    pairs: question.pairs.map((pair, index) => ({
      id: `${sourceKey}:pair:${index}`,
      left: pair.left,
      right: pair.right,
    })),
    sequenceItems: question.sequenceItems.map((item, index) => ({
      id: `${sourceKey}:sequence:${index}`,
      text: item.text,
    })),
    shuffleRight: question.shuffle,
    bankSourceKey: sourceKey,
  };
};

const testQuestionToBankQuestion = (
  question: TestQuestion,
  sourceKey: string,
): Question => {
  const hasExpectedAnswer = question.type === 'text';

  return {
    id: question.id,
    title: question.text.trim() || 'Новый вопрос',
    type: question.type,
    text: question.text,
    answers: hasExpectedAnswer
      ? [
          {
            id: 1,
            text: question.expectedAnswer ?? '',
            correct: true,
          },
        ]
      : question.options.map((option, index) => ({
          id: index + 1,
          text: option.text,
          correct: option.isCorrect,
        })),
    pairs: (question.pairs ?? []).map((pair, index) => ({
      id: index + 1,
      left: pair.left,
      right: pair.right,
    })),
    sequenceItems: (question.sequenceItems ?? []).map((item, index) => ({
      id: index + 1,
      text: item.text,
    })),
    shuffle: question.shuffleRight ?? false,
    points: question.points,
    required: question.isRequired,
    bankSourceKey: sourceKey,
  };
};

const getTestCountLabel = (count: number) => {
  const remainder = count % 10;
  return remainder === 1 && count % 100 !== 11 ? 'тесте' : 'тестах';
};

function TestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const test = mockTestsLibraryData.find((item) => item.id === Number(id));

  const [activeTab, setActiveTab] = useState<Tab>('Основное');

  const [title, setTitle] = useState(test?.title ?? '');
  const [description, setDescription] = useState(test?.description ?? test?.subtitle ?? '');
  const [speciality, setSpeciality] = useState(test?.speciality ?? mockSpecialities[0]?.title ?? 'Аналитик');
  const [status, setStatus] = useState(test?.status ?? 'Опубликован');
  const [instruction, setInstruction] = useState(test?.instruction ?? '');

  const [questions, setQuestions] = useState<TestQuestion[]>(test?.questions ?? []);
  const [activeQuestionId, setActiveQuestionId] = useState<number | null>(test?.questions?.[0]?.id ?? null);
  const [questionSearch, setQuestionSearch] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [previewResponses, setPreviewResponses] = useState<
    Record<number, PreviewResponse>
  >({});
  const [draggedPreviewSequenceId, setDraggedPreviewSequenceId] = useState<
    string | null
  >(null);
  const [questionBank, setQuestionBank] = useState<QuestionBankEntry[]>(getQuestionBank);
  const [showQuestionBank, setShowQuestionBank] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [showUsedInTestsPopover, setShowUsedInTestsPopover] = useState(false);
  const [draggedAnswer, setDraggedAnswer] = useState<{ type: 'option' | 'sequence'; id: string } | null>(null);
  const [draggedQuestionId, setDraggedQuestionId] = useState<number | null>(null);

  const activeQuestion = questions.find((q) => q.id === activeQuestionId);
  const activeIndex = activeQuestion ? questions.findIndex((q) => q.id === activeQuestion.id) : -1;
  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const activeBankEntry = activeQuestion?.bankSourceKey
    ? questionBank.find(
        (entry) => getBankSourceKey(entry) === activeQuestion.bankSourceKey,
      )
    : undefined;
  const activeBankTests = activeBankEntry?.usedInTests ?? [];
  const unlistedBankTestCount = Math.max(
    0,
    (activeBankEntry?.usedIn ?? 0) - activeBankTests.length,
  );
  const filteredQuestions = questions.filter((q) =>
    q.text.toLowerCase().includes(questionSearch.toLowerCase())
  );
  const activePreviewResponse: PreviewResponse | null = activeQuestion
    ? previewResponses[activeQuestion.id] ?? {
        selectedOptionIds: [],
        text: '',
        matching: {},
        sequenceIds: [],
      }
    : null;
  const activePreviewSequenceItems = activeQuestion?.type === 'sequence'
    ? (() => {
        const sequenceItems = activeQuestion.sequenceItems ?? [];
        const currentIds = sequenceItems.map((item) => item.id);
        const sequenceIds = [
          ...(activePreviewResponse?.sequenceIds ?? []).filter((itemId) =>
            currentIds.includes(itemId),
          ),
          ...currentIds.filter(
            (itemId) => !activePreviewResponse?.sequenceIds.includes(itemId),
          ),
        ];
        return sequenceIds
          .map((itemId) => sequenceItems.find((item) => item.id === itemId))
          .filter((item): item is NonNullable<typeof item> => Boolean(item));
      })()
    : [];

  const titleFilled = title.trim().length > 0;
  const questionsFilled =
    questions.length > 0 &&
    questions.every((q) => {
      if (!q.text.trim()) return false;
      if (q.type === 'single' || q.type === 'multiple') {
        return (
          (q.options?.length ?? 0) >= 2 &&
          q.options.every((o) => o.text.trim()) &&
          q.options.some((o) => o.isCorrect)
        );
      }
      if (q.type === 'text') {
        return Boolean(q.expectedAnswer?.trim());
      }
      if (q.type === 'matching') {
        const pairs = q.pairs ?? [];
        return pairs.length >= 1 && pairs.every((p) => p.left.trim() && p.right.trim());
      }
      const items = q.sequenceItems ?? [];
      return items.length >= 2 && items.every((i) => i.text.trim());
    });
  const pointsThresholdReached = totalPoints >= 70;
  const isPublished = status.toLowerCase().includes('опубликован');
  const currentTestUsageId = test ? `test:${test.id}` : '';

  const syncQuestionBankUsage = (nextQuestions: TestQuestion[]) => {
    if (!test) return;

    const sourceKeysInTest = new Set(
      nextQuestions
        .map((question) => question.bankSourceKey)
        .filter((sourceKey): sourceKey is string => Boolean(sourceKey)),
    );
    const currentUsage = {
      id: currentTestUsageId,
      title,
      speciality,
      questionCount: nextQuestions.length,
    };

    const updatedEntries = questionBank.map((entry) => {
      const sourceKey = getBankSourceKey(entry);
      const usages = entry.usedInTests ?? [];
      const otherUsages = usages.filter(
        (usage) => usage.id !== currentTestUsageId,
      );
      const hasCurrentUsage = otherUsages.length !== usages.length;
      const unlistedUsages = Math.max(0, entry.usedIn - usages.length);

      if (sourceKeysInTest.has(sourceKey)) {
        return {
          ...entry,
          usedIn: unlistedUsages + otherUsages.length + 1,
          usedInTests: [...otherUsages, currentUsage],
        };
      }

      if (hasCurrentUsage) {
        return {
          ...entry,
          usedIn: unlistedUsages + otherUsages.length,
          usedInTests: otherUsages,
        };
      }

      return entry;
    });

    saveQuestionBank(updatedEntries);
    setQuestionBank(updatedEntries);
  };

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

  const updatePreviewResponse = (
    questionId: number,
    updates: Partial<PreviewResponse>,
  ) => {
    setPreviewResponses((previous) => {
      const current = previous[questionId] ?? {
        selectedOptionIds: [],
        text: '',
        matching: {},
        sequenceIds: [],
      };

      return {
        ...previous,
        [questionId]: { ...current, ...updates },
      };
    });
  };

  const movePreviewSequenceItem = (targetId: string) => {
    if (!activeQuestion || draggedPreviewSequenceId === null) return;

    const sequenceItems = activeQuestion.sequenceItems ?? [];
    const currentIds = sequenceItems.map((item) => item.id);
    const response = previewResponses[activeQuestion.id];
    const sequenceIds = [
      ...(response?.sequenceIds ?? []).filter((id) => currentIds.includes(id)),
      ...currentIds.filter((id) => !response?.sequenceIds.includes(id)),
    ];
    const sourceIndex = sequenceIds.indexOf(draggedPreviewSequenceId);
    const targetIndex = sequenceIds.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;

    const nextSequenceIds = [...sequenceIds];
    const [movedId] = nextSequenceIds.splice(sourceIndex, 1);
    nextSequenceIds.splice(targetIndex, 0, movedId);
    updatePreviewResponse(activeQuestion.id, {
      sequenceIds: nextSequenceIds,
    });
    setDraggedPreviewSequenceId(null);
  };

  const handleQuestionDragStart = (event: React.DragEvent<HTMLButtonElement>, questionId: number) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(questionId));
    setDraggedQuestionId(questionId);
  };
  const reorderQuestions = (targetId: number, position: 'before' | 'after') => {
    if (draggedQuestionId === null || draggedQuestionId === targetId) return;

    setQuestions((current) => {
      const sourceIndex = current.findIndex((q) => q.id === draggedQuestionId);
      const targetIndex = current.findIndex((q) => q.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;

      const reordered = [...current];
      const [draggedQuestion] = reordered.splice(sourceIndex, 1);
      const insertionIndex =
        targetIndex + (position === 'after' ? 1 : 0) -
        (sourceIndex < targetIndex ? 1 : 0);
      reordered.splice(insertionIndex, 0, draggedQuestion);
      return reordered;
    });
    setDraggedQuestionId(null);
  };

  //добавление вопроса
  const handleAddQuestion = () => {
    const newId = questions.length > 0 ? Math.max(...questions.map((q) => q.id)) + 1 : 1;
    const newQuestion: TestQuestion = {
      id: newId,
      text: '',
      type: 'single',
      points: 1,
      isRequired: false,
      options: [
        { id: `o_${Date.now()}_1`, text: '', isCorrect: false },
        { id: `o_${Date.now()}_2`, text: '', isCorrect: false },
      ],
    };
    const nextQuestions = [
      ...questions,
      newQuestion,
    ];
    setQuestions(nextQuestions);
    syncQuestionBankUsage(nextQuestions);
    setActiveQuestionId(newId);
  };

  const handleDeleteQuestion = (questionId: number) => {
    const deletedIndex = questions.findIndex((q) => q.id === questionId);
    const remaining = questions.filter((q) => q.id !== questionId);
    setQuestions(remaining);
    syncQuestionBankUsage(remaining);

    if (activeQuestionId === questionId) {
      const nextIndex = Math.min(deletedIndex, remaining.length - 1);
      setActiveQuestionId(remaining[nextIndex]?.id ?? null);
    }
  };

  //изменение типа
  const handleTypeChange = (newType: TestQuestion['type']) => {
    if (!activeQuestion) return;
    const updates: Partial<TestQuestion> = { type: newType };
    if (newType === 'matching' && !activeQuestion.pairs) updates.pairs = [];
    if (newType === 'sequence' && !activeQuestion.sequenceItems) updates.sequenceItems = [];
    if ((newType === 'single' || newType === 'multiple') && !activeQuestion.options) updates.options = [];
    if (newType === 'text') {
      updates.expectedAnswer = activeQuestion.expectedAnswer ?? '';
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

  const persistQuestionBank = (entries: QuestionBankEntry[]) => {
    saveQuestionBank(entries);
    setQuestionBank(entries);
  };

  const addBankQuestionsToTest = (ids: string[]) => {
    const selectedEntries = questionBank.filter(
      (entry) => ids.includes(entry.id) && !entry.archived,
    );
    if (selectedEntries.length === 0) return;

    let nextQuestionId = Math.max(0, ...questions.map((question) => question.id));
    const addedQuestions = selectedEntries.map((entry) =>
      bankQuestionToTestQuestion(entry, ++nextQuestionId),
    );
    const nextQuestions = [...questions, ...addedQuestions];

    setQuestions(nextQuestions);
    setActiveQuestionId(addedQuestions[0].id);
    setQuestionSearch('');
    setShowQuestionBank(false);
    syncQuestionBankUsage(nextQuestions);
  };

  const updateQuestionBankArchive = (ids: string[], archived: boolean) => {
    const selectedIds = new Set(ids);
    persistQuestionBank(
      questionBank.map((entry) =>
        selectedIds.has(entry.id)
          ? { ...entry, archived, updatedAt: new Date().toISOString() }
          : entry,
      ),
    );
  };

  const deleteQuestionBankEntries = (ids: string[]) => {
    if (!window.confirm(`Удалить выбранные вопросы из банка (${ids.length})?`)) {
      return;
    }

    const selectedIds = new Set(ids);
    persistQuestionBank(
      questionBank.filter((entry) => !selectedIds.has(entry.id)),
    );
  };

  const saveActiveQuestionToBank = () => {
    if (!test || !activeQuestion) return;

    const sourceKey =
      activeQuestion.bankSourceKey ??
      `${currentTestUsageId}:${activeQuestion.id}`;
    const questionToSave = { ...activeQuestion, bankSourceKey: sourceKey };
    const existingEntry = questionBank.find(
      (entry) => getBankSourceKey(entry) === sourceKey,
    );
    const currentUsage = {
      id: currentTestUsageId,
      title,
      speciality,
      questionCount: questions.length,
    };
    const updatedAt = new Date().toISOString();

    const updatedEntries = existingEntry
      ? questionBank.map((entry) => {
          if (entry.id !== existingEntry.id) return entry;

          const usages = entry.usedInTests ?? [];
          const otherUsages = usages.filter(
            (usage) => usage.id !== currentTestUsageId,
          );
          const unlistedUsages = Math.max(0, entry.usedIn - usages.length);

          return {
            ...entry,
            sourceKey,
            question: testQuestionToBankQuestion(questionToSave, sourceKey),
            usedIn: unlistedUsages + otherUsages.length + 1,
            usedInTests: [...otherUsages, currentUsage],
            updatedAt,
          };
        })
      : [
          ...questionBank,
          {
            id: `${Date.now()}-${activeQuestion.id}`,
            sourceKey,
            question: testQuestionToBankQuestion(questionToSave, sourceKey),
            topic: 'Без темы',
            usedIn: 1,
            usedInTests: [currentUsage],
            updatedAt,
            archived: false,
          },
        ];

    persistQuestionBank(updatedEntries);
    setQuestions((previous) =>
      previous.map((question) =>
        question.id === activeQuestion.id ? questionToSave : question,
      ),
    );
  };

  const requestSaveActiveQuestion = () => {
    if (!activeQuestion) return;

    const sourceKey =
      activeQuestion.bankSourceKey ??
      `${currentTestUsageId}:${activeQuestion.id}`;
    const existingEntry = questionBank.find(
      (entry) => getBankSourceKey(entry) === sourceKey,
    );

    if (existingEntry && existingEntry.usedIn > 0) {
      setShowSaveConfirmation(true);
      return;
    }

    saveActiveQuestionToBank();
  };

  const confirmSaveActiveQuestion = () => {
    saveActiveQuestionToBank();
    setShowSaveConfirmation(false);
  };

  if (!test) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-dark-bg text-text-main">
        <h1 className="text-xl font-semibold">Тест не найден</h1>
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
            <span
              className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${
                isPublished ? 'bg-[#102A43] text-accent' : 'bg-dark-hover text-text-muted'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isPublished ? 'bg-accent' : 'bg-text-muted'}`} />
              {status}
            </span>
          </div>

          <p className="mt-1.5 text-xs text-text-muted">
            {speciality} · {questions.length} вопросов · 30 мин · 100 б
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
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
                </div>

                <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Специальность</label>
                    <select value={speciality} onChange={(e) => setSpeciality(e.target.value)} className={inputClass}>
                      {mockSpecialities.map((item) => (
                        <option key={item.id} value={item.title}>{item.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Статус</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
                      {STATUS_OPTIONS.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Описание</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    className="min-h-17.5 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                  />
                </div>
              </section>

              <section className={cardClass}>
                <label className={labelClass}>Инструкция для студента</label>
                <textarea
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  rows={5}
                  className="min-h-35 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                />
              </section>
            </div>
          )}

          {/*вопросы*/}
          {activeTab === 'Вопросы' && showQuestionBank && (
            <QuestionBank
              entries={questionBank}
              onClose={() => setShowQuestionBank(false)}
              onNewQuestion={() => {
                setShowQuestionBank(false);
                handleAddQuestion();
              }}
              onAddToTest={addBankQuestionsToTest}
              onArchive={updateQuestionBankArchive}
              onDelete={deleteQuestionBankEntries}
            />
          )}

          {activeTab === 'Вопросы' && !showQuestionBank && (
            <div className="flex h-full w-full min-h-0 flex-col overflow-hidden bg-dark-panel">

              <div className="flex h-13.75 shrink-0 items-center justify-between gap-2 border-b border-dark-border px-6 py-3.5">
                <div className="text-sm font-semibold text-text-main">
                  Вопросы · {questions.length}
                  <span className="text-text-muted"> · Σ {totalPoints}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuestionBank(true)}
                    className="flex h-8 items-center gap-1.5 rounded-md border border-dark-border px-2.5 text-xs text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
                  >
                    <BookOpen size={13} />
                    Банк вопросов
                  </button>
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80"
                  >
                    + Вопрос
                  </button>
                  <button
                    type="button"
                    onClick={requestSaveActiveQuestion}
                    className="rounded-md border border-dark-border px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
                  >
                    ✓ Сохранить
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
                        <div
                          key={q.id}
                          onDragOver={(event) => {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = 'move';
                          }}
                          onDrop={(event) => {
                            event.preventDefault();
                            const bounds = event.currentTarget.getBoundingClientRect();
                            reorderQuestions(
                              q.id,
                              event.clientY > bounds.top + bounds.height / 2
                                ? 'after'
                                : 'before',
                            );
                          }}
                          className={`group flex min-h-14 items-stretch border-b border-dark-border/70 ${
                            draggedQuestionId === q.id ? 'opacity-50' : ''
                          }`}
                        >
                          <button
                            type="button"
                            draggable
                            title="Перетащите, чтобы изменить порядок"
                            onDragStart={(event) => handleQuestionDragStart(event, q.id)}
                            onDragEnd={() => setDraggedQuestionId(null)}
                            onClick={() => setActiveQuestionId(q.id)}
                            className={`flex min-w-0 flex-1 cursor-grab items-start gap-2 border-l-2 px-2.5 py-2 text-left transition-colors active:cursor-grabbing ${
                              activeQuestionId === q.id
                                ? 'border-l-accent bg-[#1C2128] text-text-main'
                                : 'border-l-transparent text-text-muted hover:bg-dark-hover'
                            }`}
                          >
                            <span className="mt-0.5 w-3 shrink-0 text-[11px] text-text-muted">{index + 1}</span>
                            <span className="min-w-0 flex-1 text-xs leading-4">{q.text || 'Без названия'}</span>
                            <span className="shrink-0 whitespace-nowrap text-[10px] text-text-muted">
                              {TYPE_MARK[q.type]} {q.points}
                            </span>
                          </button>
                          <button
                            type="button"
                            title="Удалить вопрос"
                            aria-label={`Удалить вопрос ${index + 1}`}
                            onClick={() => handleDeleteQuestion(q.id)}
                            disabled={questions.length <= 1}
                            className="shrink-0 px-2 text-text-muted transition-colors hover:text-[#F85149] disabled:hidden"
                          >
                            <X size={13} />
                          </button>
                        </div>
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
                    <div className="flex flex-col gap-4">
                      {activeBankEntry && activeBankEntry.usedIn > 0 && (
                        <div
                          className="relative"
                          onMouseEnter={() => setShowUsedInTestsPopover(true)}
                          onMouseLeave={() => setShowUsedInTestsPopover(false)}
                          onFocus={() => setShowUsedInTestsPopover(true)}
                          onBlur={(event) => {
                            if (
                              event.relatedTarget instanceof Node &&
                              !event.currentTarget.contains(event.relatedTarget)
                            ) {
                              setShowUsedInTestsPopover(false);
                            }
                          }}
                        >
                          <button
                            type="button"
                            aria-expanded={showUsedInTestsPopover}
                            aria-controls="question-usage-tests"
                            onClick={() => setShowUsedInTestsPopover(true)}
                            className="w-full rounded-lg border border-[#D29922] bg-[#2D2412] px-4 py-3 text-left text-xs leading-5 text-[#D29922]"
                          >
                            Вопрос используется в {activeBankEntry.usedIn}{' '}
                            {getTestCountLabel(activeBankEntry.usedIn)}.
                            {' '}Изменения отражены во всех тестах.
                          </button>
                          {showUsedInTestsPopover && (
                            <div
                              id="question-usage-tests"
                              role="region"
                              aria-label="Тесты, использующие вопрос"
                              className="absolute left-0 top-full z-30 mt-2 w-full rounded-lg border border-dark-border bg-dark-panel p-3 shadow-2xl"
                            >
                              <h2 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                                Используется в тестах
                              </h2>
                              <div className="space-y-2">
                                {activeBankTests.map((usedTest) => (
                                  <div
                                    key={usedTest.id}
                                    className="flex items-center justify-between gap-3 rounded-md border border-dark-border bg-[#151C24] px-3 py-2"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-text-main">
                                        {usedTest.title}
                                      </p>
                                      {(usedTest.speciality ||
                                        usedTest.questionCount !== undefined) && (
                                        <p className="mt-0.5 truncate text-[10px] text-text-muted">
                                          {usedTest.speciality}
                                          {usedTest.speciality &&
                                            usedTest.questionCount !== undefined &&
                                            ' · '}
                                          {usedTest.questionCount !== undefined &&
                                            `${usedTest.questionCount} ${usedTest.questionCount === 1 ? 'вопрос' : 'вопросов'}`}
                                        </p>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => navigate('/tests')}
                                      className="flex shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline"
                                    >
                                      Открыть
                                      <ChevronRight size={13} />
                                    </button>
                                  </div>
                                ))}
                                {unlistedBankTestCount > 0 && (
                                  <div className="flex items-center justify-between gap-3 rounded-md border border-dark-border bg-[#151C24] px-3 py-2">
                                    <p className="text-xs text-text-muted">
                                      Ещё {unlistedBankTestCount}{' '}
                                      {getTestCountLabel(unlistedBankTestCount)} без названия
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => navigate('/tests')}
                                      className="flex shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline"
                                    >
                                      Открыть
                                      <ChevronRight size={13} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div>
                        <label className={labelClass}>Тип</label>
                        <select
                          value={activeQuestion.type}
                          onChange={(e) => handleTypeChange(e.target.value as TestQuestion['type'])}
                          className={inputClass}
                        >
                          {(Object.keys(TYPE_LABEL) as TestQuestion['type'][]).map((t) => (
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

                      {activeQuestion.type === 'text' && (
                        <div>
                          <label className={labelClass}>Ожидаемый ответ</label>
                          <input
                            type="text"
                            value={activeQuestion.expectedAnswer ?? ''}
                            onChange={(e) => updateActiveQuestion({ expectedAnswer: e.target.value })}
                            placeholder="Введите правильный ответ для проверки"
                            className={inputClass}
                          />
                          <p className="mt-2 text-[10px] text-text-muted">
                            Ответ участника будет проверяться по указанному значению.
                          </p>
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
                          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-text-main">
                            <input
                              type="checkbox"
                              checked={activeQuestion.shuffleRight || false}
                              onChange={(e) => updateActiveQuestion({ shuffleRight: e.target.checked })}
                              className="h-4 w-4 accent-accent"
                            />
                            перемешать правую колонку
                          </label>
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

                      <div className="mt-1 flex flex-wrap items-center gap-4 border-t border-dark-border pt-3">
                        <div>
                          <label className={labelClass}>Баллы</label>
                          <NumberStepper
                            min={0}
                            value={activeQuestion.points}
                            onChange={(points) => updateActiveQuestion({ points })}
                            className="h-8 w-20"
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
                    </div>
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
                              <label
                                key={opt.id}
                                className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${
                                  activePreviewResponse?.selectedOptionIds.includes(opt.id)
                                    ? 'border-accent bg-[#1C2A3A] text-text-main'
                                    : 'border-dark-border bg-dark-bg text-text-muted'
                                }`}
                              >
                                <input
                                  type={activeQuestion.type === 'single' ? 'radio' : 'checkbox'}
                                  name={`preview-${activeQuestion.id}`}
                                  checked={activePreviewResponse?.selectedOptionIds.includes(opt.id) ?? false}
                                  onChange={() => {
                                    if (!activePreviewResponse) return;
                                    const selectedOptionIds =
                                      activeQuestion.type === 'single'
                                        ? [opt.id]
                                        : activePreviewResponse.selectedOptionIds.includes(opt.id)
                                          ? activePreviewResponse.selectedOptionIds.filter(
                                              (optionId) => optionId !== opt.id,
                                            )
                                          : [...activePreviewResponse.selectedOptionIds, opt.id];
                                    updatePreviewResponse(activeQuestion.id, {
                                      selectedOptionIds,
                                    });
                                  }}
                                  className="h-4 w-4 shrink-0 accent-[#58A6FF]"
                                />
                                <span>{opt.text || 'Вариант ответа'}</span>
                              </label>
                            ))}
                          </div>
                        )}

                        {activeQuestion.type === 'text' && (
                          <textarea
                            value={activePreviewResponse?.text ?? ''}
                            onChange={(event) =>
                              updatePreviewResponse(activeQuestion.id, {
                                text: event.target.value,
                              })
                            }
                            placeholder="Введите ваш ответ..."
                            rows={3}
                            className="min-h-24 w-full resize-none rounded-md border border-dark-border bg-dark-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                          />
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
                                  value={activePreviewResponse?.matching[pair.id] ?? ''}
                                  onChange={(event) =>
                                    updatePreviewResponse(activeQuestion.id, {
                                      matching: {
                                        ...activePreviewResponse?.matching,
                                        [pair.id]: event.target.value,
                                      },
                                    })
                                  }
                                  aria-label={`Выберите соответствие для ${pair.left || 'элемента'}`}
                                  className="min-w-0 flex-1 rounded-md border border-dark-border bg-dark-bg px-2 py-2 text-xs text-text-main outline-none focus:border-accent"
                                >
                                  <option value="">Выберите...</option>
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
                            {activePreviewSequenceItems.map((item, idx) => (
                              <div
                                key={item.id}
                                draggable
                                onDragStart={() => setDraggedPreviewSequenceId(item.id)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={() => movePreviewSequenceItem(item.id)}
                                onDragEnd={() => setDraggedPreviewSequenceId(null)}
                                className="flex cursor-grab items-center gap-2 rounded-md border border-dark-border bg-dark-bg px-2.5 py-2 text-xs text-text-main active:cursor-grabbing"
                              >
                                <span className="text-text-muted">=</span>
                                <span className="text-text-muted">{idx + 1}.</span>
                                <span>{item.text || 'Элемент'}</span>
                              </div>
                            ))}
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
              <section className={cardClass}>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">Статус</h2>
                <div className="flex flex-wrap items-center gap-5">
                  {PUBLISH_STATUSES.map((statusOption) => (
                    <button
                      key={statusOption}
                      type="button"
                      aria-pressed={status === statusOption}
                      onClick={() => setStatus(statusOption)}
                      className={`py-1 text-xs transition-colors ${
                        status === statusOption ? 'text-text-main' : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      {statusOption}
                    </button>
                  ))}
                </div>
              </section>

              <section className={cardClass}>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">
                  Проверка перед публикацией
                </h2>
                <div className="flex flex-col gap-2 text-xs">
                  {([
                    [titleFilled, 'Название задано'],
                    [questionsFilled, `${questions.length} ${questions.length === 1 ? 'вопрос заполнен' : 'вопросов заполнены'}`],
                    [pointsThresholdReached, 'порог задач (70 б)'],
                  ] as const).map(([ok, text]) => (
                    <div key={text} className={ok ? 'text-[#9DA7B3]' : 'text-[#F85149]'}>
                      {ok ? '✓' : '✕'} {text}
                    </div>
                  ))}
                  <div className="text-[#D29922]">⚠ ограничение времени не задано</div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {showSaveConfirmation && activeBankEntry && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-save-question-title"
            className="w-full max-w-80 rounded-md border border-dark-border bg-dark-panel shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-dark-border px-4 py-3">
              <h2
                id="edit-save-question-title"
                className="text-[11px] font-medium text-text-main"
              >
                Вопрос: используется в {activeBankEntry.usedIn}{' '}
                {getTestCountLabel(activeBankEntry.usedIn)}
              </h2>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setShowSaveConfirmation(false)}
                className="flex h-6 w-6 items-center justify-center rounded border border-dark-border text-text-muted hover:text-text-main"
              >
                <X size={13} />
              </button>
            </header>
            <div className="space-y-2 px-4 py-4 text-[10px] leading-4 text-text-main">
              {activeBankTests.map((usedTest) => (
                <p key={usedTest.id} className="rounded border border-dark-border px-2 py-1.5">
                  {usedTest.title}
                  {usedTest.speciality && (
                    <span className="text-text-muted"> · {usedTest.speciality}</span>
                  )}
                </p>
              ))}
              {unlistedBankTestCount > 0 && (
                <p className="text-text-muted">
                  Ещё {unlistedBankTestCount} {getTestCountLabel(unlistedBankTestCount)} без названия
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-dark-border px-4 py-3">
              <button
                type="button"
                onClick={() => setShowSaveConfirmation(false)}
                className="h-7 rounded border border-dark-border px-3 text-[10px] text-text-main hover:bg-dark-hover"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={confirmSaveActiveQuestion}
                className="h-7 rounded bg-accent px-3 text-[10px] font-semibold text-white hover:bg-accent/80"
              >
                Продолжить
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

export { TestDetails };