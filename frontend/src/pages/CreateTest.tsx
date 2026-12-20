import {
  useMemo,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  Plus,
  Search,
  X,
} from 'lucide-react';

import { NumberStepper } from '../components/NumberStepper';
import { mockSpecialities } from '../data/specialities';
import {
  getQuestionBank,
  questionTypes,
  saveQuestionBank,
  type Answer,
  type MatchingPair,
  type Question,
  type QuestionBankEntry,
  type QuestionType,
  type SequenceItem,
} from '../data/questionBank';
import { QuestionBank } from './QuestionBank';

const inputClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';

const textareaClass =
  'w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';

const labelClass = 'mb-1.5 block text-[11px] text-text-muted';

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <label className={labelClass}>{label}</label>
    {children}
  </div>
);

const SectionHeader = ({
  title,
  buttonLabel,
  onClick,
}: {
  title: string;
  buttonLabel: string;
  onClick: () => void;
}) => (
  <div className="mb-2 flex items-center justify-between">
    <label className={labelClass}>{title}</label>
    <button
      type="button"
      onClick={onClick}
      className="flex h-7 items-center gap-1 rounded-md border border-dark-border bg-dark-panel px-2 text-xs text-text-main hover:bg-dark-hover"
    >
      <Plus size={13} />
      {buttonLabel}
    </button>
  </div>
);

const questionTypeMarks: Record<QuestionType, string> = {
  single: '●',
  multiple: '◉',
  text: 'T',
  matching: '⇄',
  sequence: '≡',
};

const questionEditorInputClass =
  'h-[34px] w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';

const questionEditorTextareaClass =
  'min-h-16 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent';

type PreviewResponse = {
  selectedAnswerIds: number[];
  text: string;
  matching: Record<number, string>;
  sequenceIds: number[];
};

let nextId = 100;

const createId = () => nextId++;

const cloneQuestion = (question: Question): Question => ({
  ...question,
  id: createId(),
  answers: question.answers.map((answer) => ({ ...answer, id: createId() })),
  pairs: question.pairs.map((pair) => ({ ...pair, id: createId() })),
  sequenceItems: question.sequenceItems.map((item) => ({
    ...item,
    id: createId(),
  })),
});

const createAnswers = (): Answer[] => [
  { id: createId(), text: '', correct: true },
  { id: createId(), text: '', correct: false },
];

const createPairs = (): MatchingPair[] => [
  { id: createId(), left: '', right: '' },
  { id: createId(), left: '', right: '' },
];

const createSequenceItems = (): SequenceItem[] => [
  { id: createId(), text: '' },
  { id: createId(), text: '' },
];

const initialQuestions: Question[] = [
  {
    id: 1,
    title: 'Бинарный поиск',
    type: 'single',
    text: 'Какова временная сложность бинарного поиска?',
    answers: [
      { id: 11, text: 'O(n)', correct: false },
      { id: 12, text: 'O(log n)', correct: true },
      { id: 13, text: 'O(n²)', correct: false },
    ],
    pairs: [],
    sequenceItems: [],
    shuffle: false,
    points: 5,
    required: false,
  },
  {
    id: 2,
    title: 'Сортировки',
    type: 'multiple',
    text: 'Выберите сортировки O(n log n)',
    answers: [
      { id: 21, text: 'Быстрая', correct: true },
      { id: 22, text: 'Слиянием', correct: true },
      { id: 23, text: 'Пузырьком', correct: false },
      { id: 24, text: 'Вставками', correct: false },
    ],
    pairs: [],
    sequenceItems: [],
    shuffle: false,
    points: 8,
    required: false,
  },
  {
    id: 3,
    title: 'Дейкстра',
    type: 'single',
    text: 'Для чего используется алгоритм Дейкстры?',
    answers: [
      { id: 31, text: 'Поиск кратчайшего пути', correct: true },
      { id: 32, text: 'Сортировка массива', correct: false },
      { id: 33, text: 'Поиск элемента', correct: false },
    ],
    pairs: [],
    sequenceItems: [],
    shuffle: false,
    points: 10,
    required: false,
  },
  {
    id: 4,
    title: 'Соотнесение',
    type: 'matching',
    text: 'Соотнесите структуру и порядок работы',
    answers: [],
    pairs: [
      { id: 41, left: 'Стек', right: 'LIFO' },
      { id: 42, left: 'Очередь', right: 'FIFO' },
      { id: 43, left: 'Дерево', right: 'Иерархия' },
    ],
    sequenceItems: [],
    shuffle: true,
    points: 6,
    required: false,
  },
  {
    id: 5,
    title: 'Последовательность',
    type: 'sequence',
    text: 'Расставьте этапы быстрой сортировки по порядку',
    answers: [],
    pairs: [],
    sequenceItems: [
      { id: 51, text: 'Выбор опорного элемента' },
      { id: 52, text: 'Разбиение массива' },
      { id: 53, text: 'Рекурсивная сортировка частей' },
    ],
    shuffle: false,
    points: 8,
    required: false,
  },
];

const getTestCountLabel = (count: number) => {
  const remainder = count % 10;

  return remainder === 1 && count % 100 !== 11 ? 'тесте' : 'тестах';
};

const getQuestionCountLabel = (count: number) => {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;

  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return 'вопросов';
  if (lastDigit === 1) return 'вопрос';
  if (lastDigit >= 2 && lastDigit <= 4) return 'вопроса';
  return 'вопросов';
};

export const CreateTest = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedReturnTo = searchParams.get('returnTo');
  const returnTo =
    requestedReturnTo === '/testing/new' ? '/testing/new' : '/tests';

  const [title, setTitle] = useState('');
  const [speciality, setSpeciality] = useState(
    mockSpecialities[0]?.value ?? '',
  );
  const [description, setDescription] = useState('');
  const [step, setStep] = useState(1);

  const steps = ['Основное', 'Вопросы', 'Оценка', 'Публикация'];

  const [questions, setQuestions] = useState<Question[]>(initialQuestions);
  const [activeQuestionId, setActiveQuestionId] = useState(4);
  const [testInstanceId] = useState(
    () => `${Date.now()}-${createId()}`,
  );
  const [questionBank, setQuestionBank] =
    useState<QuestionBankEntry[]>(getQuestionBank);
  const [showQuestionBank, setShowQuestionBank] = useState(false);
  const [search, setSearch] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [previewResponses, setPreviewResponses] = useState<
    Record<number, PreviewResponse>
  >({});
  const [draggedPreviewSequenceId, setDraggedPreviewSequenceId] = useState<
    number | null
  >(null);
  const [saved, setSaved] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [showUsedInTestsPopover, setShowUsedInTestsPopover] = useState(false);
  const [draggedQuestionId, setDraggedQuestionId] = useState<number | null>(
    null,
  );
  const [draggedQuestionItem, setDraggedQuestionItem] = useState<{
    type: 'answer' | 'sequence';
    id: number;
  } | null>(null);

  const activeQuestion =
    questions.find((question) => question.id === activeQuestionId) ??
    questions[0];
  const activeBankEntry = activeQuestion?.bankSourceKey
    ? questionBank.find(
        (entry) =>
          (entry.sourceKey ?? `bank:${entry.id}`) ===
          activeQuestion.bankSourceKey,
      )
    : undefined;
  const activeBankTests = activeBankEntry?.usedInTests ?? [];
  const unlistedBankTestCount = Math.max(
    0,
    (activeBankEntry?.usedIn ?? 0) - activeBankTests.length,
  );

  const filteredQuestions = useMemo(() => {
    const value = search.toLowerCase().trim();

    return questions.filter(
      (question) =>
        question.title.toLowerCase().includes(value) ||
        question.text.toLowerCase().includes(value),
    );
  }, [questions, search]);

  const totalPoints = questions.reduce(
    (sum, question) => sum + question.points,
    0,
  );

  const updatePreviewResponse = (
    questionId: number,
    updates: Partial<PreviewResponse>,
  ) => {
    setPreviewResponses((previous) => {
      const current = previous[questionId] ?? {
        selectedAnswerIds: [],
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

  const persistQuestionBank = (entries: QuestionBankEntry[]) => {
    saveQuestionBank(entries);
    setQuestionBank(entries);
  };

  const saveActiveQuestionToBank = () => {
    if (!activeQuestion) return;

    const sourceKey =
      activeQuestion.bankSourceKey ??
      `${testInstanceId}:${activeQuestion.id}`;
    const questionToSave = { ...activeQuestion, bankSourceKey: sourceKey };
    const existingEntry = questionBank.find(
      (entry) =>
        (entry.sourceKey ?? `bank:${entry.id}`) === sourceKey,
    );
    const updatedAt = new Date().toISOString();
    const updatedEntries = existingEntry
      ? questionBank.map((entry) =>
          entry.id === existingEntry.id
            ? {
                ...entry,
                sourceKey,
                question: cloneQuestion(questionToSave),
                updatedAt,
              }
            : entry,
        )
      : [
          ...questionBank,
          {
            id: `${Date.now()}-${createId()}`,
            sourceKey,
            question: cloneQuestion(questionToSave),
            topic: 'Без темы',
            usedIn: 0,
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
    setSaved(true);
  };

  const requestSaveActiveQuestion = () => {
    if (!activeQuestion) return;

    const sourceKey =
      activeQuestion.bankSourceKey ??
      `${testInstanceId}:${activeQuestion.id}`;
    const alreadyInBank = questionBank.some(
      (entry) => (entry.sourceKey ?? `bank:${entry.id}`) === sourceKey,
    );

    if (alreadyInBank) {
      setShowSaveConfirmation(true);
      return;
    }

    saveActiveQuestionToBank();
  };

  const confirmSaveActiveQuestion = () => {
    saveActiveQuestionToBank();
    setShowSaveConfirmation(false);
  };

  const addBankQuestionsToTest = (ids: string[]) => {
    const selectedEntries = questionBank.filter((entry) =>
      ids.includes(entry.id),
    );
    const addedQuestions = selectedEntries.map((entry) =>
      cloneQuestion({
        ...entry.question,
        bankSourceKey:
          entry.sourceKey ??
          entry.question.bankSourceKey ??
          `bank:${entry.id}`,
      }),
    );

    if (addedQuestions.length === 0) return;

    setQuestions((previous) => [...previous, ...addedQuestions]);
    setActiveQuestionId(addedQuestions[0].id);
    setSearch('');
    setSaved(false);
    setShowQuestionBank(false);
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
    const confirmed = window.confirm(
      `Удалить выбранные вопросы из банка (${ids.length})?`,
    );

    if (!confirmed) return;

    const selectedIds = new Set(ids);
    persistQuestionBank(
      questionBank.filter((entry) => !selectedIds.has(entry.id)),
    );
  };

  const startNewBankQuestion = () => {
    setShowQuestionBank(false);
    addQuestion();
  };

  const updateQuestion = (updates: Partial<Question>) => {
    setSaved(false);

    setQuestions((previous) =>
      previous.map((question) =>
        question.id === activeQuestionId
          ? { ...question, ...updates }
          : question,
      ),
    );
  };

  const addQuestion = () => {
    const id = createId();

    setQuestions((previous) => [
      ...previous,
      {
        id,
        title: 'Новый вопрос',
        type: 'single',
        text: '',
        answers: createAnswers(),
        pairs: createPairs(),
        sequenceItems: createSequenceItems(),
        shuffle: false,
        points: 1,
        required: false,
      },
    ]);
    setActiveQuestionId(id);
    setSearch('');
    setSaved(false);
  };

  const deleteQuestion = (id: number) => {
    if (questions.length <= 1) return;

    const index = questions.findIndex((question) => question.id === id);
    const updated = questions.filter((question) => question.id !== id);

    setQuestions(updated);
    setSaved(false);

    if (activeQuestionId === id) {
      setActiveQuestionId(updated[Math.max(0, index - 1)].id);
    }
  };

  const changeType = (type: QuestionType) => {
    if ((activeBankEntry?.usedIn ?? 0) > 0) return;

    updateQuestion({ type });
  };

  const updateAnswer = (id: number, updates: Partial<Answer>) => {
    const answers = activeQuestion.answers.map((answer) => {
      if (activeQuestion.type === 'single' && updates.correct) {
        return { ...answer, correct: answer.id === id };
      }

      return answer.id === id ? { ...answer, ...updates } : answer;
    });

    updateQuestion({ answers });
  };

  // Обновление единственного правильного ответа для текстового вопроса
  const updateExpectedAnswer = (text: string) => {
    const answer = activeQuestion.answers[0];

    if (answer) {
      updateAnswer(answer.id, { text });
    } else {
      updateQuestion({
        answers: [{ id: createId(), text, correct: true }],
      });
    }
  };

  const addAnswer = () => {
    updateQuestion({
      answers: [
        ...activeQuestion.answers,
        { id: createId(), text: '', correct: false },
      ],
    });
  };

  const deleteAnswer = (id: number) => {
    if (activeQuestion.answers.length <= 2) return;

    updateQuestion({
      answers: activeQuestion.answers.filter((answer) => answer.id !== id),
    });
  };

  const updatePair = (id: number, updates: Partial<MatchingPair>) => {
    updateQuestion({
      pairs: activeQuestion.pairs.map((pair) =>
        pair.id === id ? { ...pair, ...updates } : pair,
      ),
    });
  };

  const addPair = () => {
    updateQuestion({
      pairs: [
        ...activeQuestion.pairs,
        { id: createId(), left: '', right: '' },
      ],
    });
  };

  const deletePair = (id: number) => {
    if (activeQuestion.pairs.length <= 2) return;

    updateQuestion({
      pairs: activeQuestion.pairs.filter((pair) => pair.id !== id),
    });
  };

  const updateSequenceItem = (id: number, text: string) => {
    updateQuestion({
      sequenceItems: activeQuestion.sequenceItems.map((item) =>
        item.id === id ? { ...item, text } : item,
      ),
    });
  };

  const addSequenceItem = () => {
    updateQuestion({
      sequenceItems: [
        ...activeQuestion.sequenceItems,
        { id: createId(), text: '' },
      ],
    });
  };

  const deleteSequenceItem = (id: number) => {
    if (activeQuestion.sequenceItems.length <= 2) return;

    updateQuestion({
      sequenceItems: activeQuestion.sequenceItems.filter(
        (item) => item.id !== id,
      ),
    });
  };

  const handleQuestionItemDragStart = (
    event: DragEvent,
    type: 'answer' | 'sequence',
    id: number,
  ) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(id));
    setDraggedQuestionItem({ type, id });
  };

  const handleQuestionDragStart = (
    event: DragEvent<HTMLButtonElement>,
    questionId: number,
  ) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(questionId));
    setDraggedQuestionId(questionId);
  };

  const reorderQuestions = (
    targetId: number,
    position: 'before' | 'after',
  ) => {
    if (draggedQuestionId === null || draggedQuestionId === targetId) return;

    setQuestions((current) => {
      const sourceIndex = current.findIndex(
        (question) => question.id === draggedQuestionId,
      );
      const targetIndex = current.findIndex(
        (question) => question.id === targetId,
      );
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

  const reorderQuestionItems = (
    type: 'answer' | 'sequence',
    targetId: number,
  ) => {
    if (!activeQuestion || draggedQuestionItem?.type !== type) return;

    if (type === 'answer') {
      const items = [...activeQuestion.answers];
      const sourceIndex = items.findIndex(
        (item) => item.id === draggedQuestionItem.id,
      );
      const targetIndex = items.findIndex((item) => item.id === targetId);

      if (sourceIndex >= 0 && targetIndex >= 0) {
        [items[sourceIndex], items[targetIndex]] = [
          items[targetIndex],
          items[sourceIndex],
        ];
        updateQuestion({ answers: items });
      }
    } else {
      const items = [...activeQuestion.sequenceItems];
      const sourceIndex = items.findIndex(
        (item) => item.id === draggedQuestionItem.id,
      );
      const targetIndex = items.findIndex((item) => item.id === targetId);

      if (sourceIndex >= 0 && targetIndex >= 0) {
        [items[sourceIndex], items[targetIndex]] = [
          items[targetIndex],
          items[sourceIndex],
        ];
        updateQuestion({ sequenceItems: items });
      }
    }

    setDraggedQuestionItem(null);
  };

  const handleFinish = () => {
    const sourceKeys = new Set<string>();
    questions.forEach((question) => {
      if (question.bankSourceKey) sourceKeys.add(question.bankSourceKey);
    });

    const testName = title.trim() || 'Новый тест';
    let usageChanged = false;
    const updatedEntries = questionBank.map((entry) => {
      const sourceKey =
        entry.sourceKey ?? entry.question.bankSourceKey ?? `bank:${entry.id}`;
      if (!sourceKeys.has(sourceKey)) return entry;

      const usedInTests = entry.usedInTests ?? [];
      if (usedInTests.some((test) => test.id === testInstanceId)) {
        return entry;
      }

      usageChanged = true;
      return {
        ...entry,
        usedIn: entry.usedIn + 1,
        usedInTests: [
          ...usedInTests,
          {
            id: testInstanceId,
            title: testName,
            speciality:
              mockSpecialities.find((item) => item.value === speciality)
                ?.title ?? speciality,
            questionCount: questions.length,
          },
        ],
        updatedAt: new Date().toISOString(),
      };
    });

    if (usageChanged) persistQuestionBank(updatedEntries);
    navigate(returnTo);
  };

  const renderPreview = () => {
    if (!activeQuestion) return null;

    const questionNumber =
      questions.findIndex((q) => q.id === activeQuestion.id) + 1;
    const type = activeQuestion.type;
    const response = previewResponses[activeQuestion.id] ?? {
      selectedAnswerIds: [],
      text: '',
      matching: {},
      sequenceIds: [],
    };
    const currentSequenceIds = activeQuestion.sequenceItems.map(
      (item) => item.id,
    );
    const sequenceIds = [
      ...response.sequenceIds.filter((id) => currentSequenceIds.includes(id)),
      ...currentSequenceIds.filter((id) => !response.sequenceIds.includes(id)),
    ];
    const previewSequenceItems = sequenceIds
      .map((id) => activeQuestion.sequenceItems.find((item) => item.id === id))
      .filter((item): item is SequenceItem => Boolean(item));

    const movePreviewSequenceItem = (targetId: number) => {
      if (draggedPreviewSequenceId === null) return;

      const sourceIndex = sequenceIds.indexOf(draggedPreviewSequenceId);
      const targetIndex = sequenceIds.indexOf(targetId);
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
        return;
      }

      const nextSequenceIds = [...sequenceIds];
      const [movedId] = nextSequenceIds.splice(sourceIndex, 1);
      nextSequenceIds.splice(targetIndex, 0, movedId);
      updatePreviewResponse(activeQuestion.id, {
        sequenceIds: nextSequenceIds,
      });
      setDraggedPreviewSequenceId(null);
    };

    return (
      <div className="flex h-full min-h-0 flex-col bg-[#151C24] p-4">
        <div className="mb-4">
          <p className="text-[10px] text-text-muted">
            Вопрос {questionNumber} / {questions.length}
          </p>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-dark-border">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(questionNumber / questions.length) * 100}%` }}
            />
          </div>
        </div>

        <h3 className="mb-3 text-xs font-semibold text-text-main">
          {activeQuestion.text || 'Текст вопроса'}
        </h3>

        {/* Один / Несколько ответов */}
        {(type === 'single' || type === 'multiple') && (
          <div className="space-y-1.5">
            {activeQuestion.answers.map((answer) => (
              <label
                key={answer.id}
                className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 ${
                  response.selectedAnswerIds.includes(answer.id)
                    ? 'border-accent bg-[#1C2A3A]'
                    : 'border-dark-border bg-[#151C24]'
                }`}
              >
                <input
                  type={type === 'single' ? 'radio' : 'checkbox'}
                  name={`preview-${activeQuestion.id}`}
                  checked={response.selectedAnswerIds.includes(answer.id)}
                  onChange={() => {
                    const selectedAnswerIds =
                      type === 'single'
                        ? [answer.id]
                        : response.selectedAnswerIds.includes(answer.id)
                          ? response.selectedAnswerIds.filter(
                              (id) => id !== answer.id,
                            )
                          : [...response.selectedAnswerIds, answer.id];
                    updatePreviewResponse(activeQuestion.id, {
                      selectedAnswerIds,
                    });
                  }}
                  className={`h-3.5 w-3.5 shrink-0 accent-[#58A6FF] ${
                    type === 'single' ? 'rounded-full' : 'rounded-sm'
                  }`}
                />
                <span className="break-words text-xs text-text-main">
                  {answer.text || 'Вариант ответа'}
                </span>
              </label>
            ))}
          </div>
        )}

        {type === 'text' && (
          <textarea
            value={response.text}
            onChange={(event) =>
              updatePreviewResponse(activeQuestion.id, {
                text: event.target.value,
              })
            }
            placeholder="Введите ваш ответ..."
            className={`${textareaClass} min-h-24`}
          />
        )}

        {type === 'matching' && (
          <div>
            <p className="mb-2 text-xs font-medium text-text-main">
              Сопоставьте элементы
            </p>

            <div className="space-y-2">
              {activeQuestion.pairs.map((pair) => (
                <div key={pair.id} className="flex min-w-0 items-center gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-md border border-dark-border bg-input-bg px-2 py-2 text-xs text-text-main">
                    {pair.left || 'Элемент'}
                  </div>

                  <span className="shrink-0 text-text-muted">⇄</span>

                  <select
                    value={response.matching[pair.id] ?? ''}
                    onChange={(event) =>
                      updatePreviewResponse(activeQuestion.id, {
                        matching: {
                          ...response.matching,
                          [pair.id]: event.target.value,
                        },
                      })
                    }
                    aria-label={`Выберите соответствие для ${pair.left || 'элемента'}`}
                    className="h-9 min-w-0 flex-1 rounded-md border border-dark-border bg-input-bg px-2 text-xs text-text-main outline-none focus:border-accent"
                  >
                    <option value="">Выберите...</option>

                    {activeQuestion.pairs.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.right || 'Соответствие'}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {type === 'sequence' && (
          <div>
            <p className="mb-3 text-xs font-semibold text-text-main">
              Расставьте по порядку
            </p>

            <div className="space-y-1.5">
              {previewSequenceItems.map((item, index) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggedPreviewSequenceId(item.id)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => movePreviewSequenceItem(item.id)}
                  onDragEnd={() => setDraggedPreviewSequenceId(null)}
                  className="flex min-h-9 cursor-grab items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2.5 py-2 active:cursor-grabbing"
                >
                  <span className="shrink-0 text-xs text-text-muted">
                    ≡ {index + 1}.
                  </span>

                  <span className="break-words text-xs text-text-main">
                    {item.text || 'Элемент последовательности'}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3 text-[10px] text-text-muted">
            Перетащите элементы для изменения порядка
            </p>
          </div>
        )}

        <div className="mt-auto border-t border-dark-border pt-3">
          <span className="text-[10px] text-text-muted">
            {activeQuestion.points} б.
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-dark-bg">
      {/* Верхняя панель */}
      <div className="flex h-15 shrink-0 items-center border-b border-dark-hover px-6 md:px-8">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="font-semibold text-text-main">testcore</span>
          <span className="text-[#484F58]">›</span>

          <button
            type="button"
            onClick={() => navigate(returnTo)}
            className="text-text-muted hover:text-text-main"
          >
            Тесты
          </button>

          <span className="text-[#484F58]">›</span>
          <span className="text-text-main">Новый тест</span>
        </div>
      </div>

      {/* Этапы создания */}
      <div className="flex h-12.5 shrink-0 items-center border-b border-dark-border bg-dark-panel px-5 md:px-8">
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-4">
          {steps.map((item, index) => {
            const stepNumber = index + 1;
            const isActive = step === stepNumber;
            const isCompleted = step > stepNumber;

            return (
              <div
                key={item}
                className={`flex items-center gap-2.5 px-3 ${
                  index !== 3 ? 'border-r border-dark-border' : ''
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                    isCompleted
                      ? 'bg-[#123D25] text-[#3FB950]'
                      : isActive
                        ? 'bg-accent font-semibold text-dark-bg'
                        : 'border border-dark-border bg-[#1C2128] text-[#6E7681]'
                  }`}
                >
                  {isCompleted ? '✓' : stepNumber}
                </div>

                <span
                  className={`text-xs ${
                    isActive
                      ? 'font-semibold text-text-main'
                      : 'text-text-muted'
                  }`}
                >
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Основное содержимое */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {/* Этап 1 */}
        {step === 1 && (
          <div className="h-full overflow-auto px-5 pb-5 pt-6 md:px-8">
            <div className="mx-auto max-w-278.75">
              <h1 className="mb-1 text-xl font-semibold text-text-main">
                Основное о тесте
              </h1>

              <p className="mb-5 text-xs text-text-muted">
                Название, специальность, описание
              </p>

              <div className="space-y-4">
                <Field label="Название *">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Введите название теста"
                    className={inputClass}
                  />
                </Field>

                <Field label="Специальность *">
                  <select
                    value={speciality}
                    onChange={(e) => setSpeciality(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">Выберите специальность</option>

                    {mockSpecialities.map((item) => (
                      <option key={item.id} value={item.value}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Описание">
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Введите описание теста"
                    rows={4}
                    className={textareaClass}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {/* Этап 2 — Вопросы */}
        {step === 2 && showQuestionBank && (
          <QuestionBank
            entries={questionBank}
            onClose={() => setShowQuestionBank(false)}
            onNewQuestion={startNewBankQuestion}
            onAddToTest={addBankQuestionsToTest}
            onArchive={updateQuestionBankArchive}
            onDelete={deleteQuestionBankEntries}
          />
        )}

        {step === 2 && !showQuestionBank && (
          <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-dark-panel">
            {/* Заголовок */}
            <div className="flex h-13.75 shrink-0 items-center justify-between gap-2 border-b border-dark-border px-4 py-3.5 md:px-6">
              <div className="text-sm font-semibold text-text-main">
                <span className="font-semibold text-text-main">
                  Вопросы · {questions.length}
                </span>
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
                  onClick={addQuestion}
                  className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-dark-bg hover:bg-[#388BFD]"
                >
                  + Вопрос
                </button>

                <button
                  type="button"
                  onClick={requestSaveActiveQuestion}
                  className="rounded-md border border-dark-border px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
                >
                  ✓ {saved ? 'Сохранено' : 'Сохранить'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPreview((previous) => !previous)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                    showPreview
                      ? 'border-accent/60 text-text-main'
                      : 'border-dark-border text-text-muted hover:bg-dark-hover'
                  }`}
                >
                  {showPreview ? 'Скрыть превью' : 'Превью'}
                </button>
              </div>
            </div>

            {/* Три колонки */}
            <div
              className={`grid min-h-0 flex-1 grid-cols-1 overflow-auto ${
                showPreview
                  ? 'grid-cols-[minmax(0,25%)_minmax(0,43.333333%)_minmax(0,31.666667%)]'
                  : 'grid-cols-[300px_minmax(0,1fr)]'
              } max-[900px]:grid-cols-[minmax(160px,30%)_minmax(0,1fr)]`}
            >
              {/* Левая колонка */}
              <aside className="flex h-full min-h-0 w-full min-w-0 flex-col border-r border-dark-border">
                <div className="shrink-0 border-b border-dark-border p-2">
                  <div className="relative">
                    <Search
                      size={13}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                    />

                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Поиск..."
                      className="h-8 w-full rounded-md border border-dark-border bg-input-bg pl-8 pr-2.5 text-xs text-text-main outline-none placeholder:text-text-muted focus:border-accent"
                    />
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {filteredQuestions.map((question) => {
                    const index = questions.findIndex(
                      (item) => item.id === question.id,
                    );

                    return (
                      <div
                        key={question.id}
                        onDragOver={(event) => {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const bounds = event.currentTarget.getBoundingClientRect();
                          reorderQuestions(
                            question.id,
                            event.clientY > bounds.top + bounds.height / 2
                              ? 'after'
                              : 'before',
                          );
                        }}
                        className={`flex min-h-14 items-stretch border-b border-dark-border/70 ${
                          draggedQuestionId === question.id ? 'opacity-50' : ''
                        }`}
                      >
                        <button
                          type="button"
                          draggable
                          title="Перетащите, чтобы изменить порядок"
                          onDragStart={(event) =>
                            handleQuestionDragStart(event, question.id)
                          }
                          onDragEnd={() => setDraggedQuestionId(null)}
                          onClick={() => setActiveQuestionId(question.id)}
                          className={`flex min-w-0 flex-1 cursor-grab items-start gap-2 border-l-2 px-2.5 py-2 text-left transition-colors active:cursor-grabbing ${
                            activeQuestionId === question.id
                              ? 'border-l-accent bg-[#1C2128] text-text-main'
                              : 'border-l-transparent text-text-muted hover:bg-dark-hover'
                          }`}
                        >
                          <span className="mt-0.5 w-3 shrink-0 text-[11px] text-text-muted">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 text-xs leading-4">
                            {question.text || question.title || 'Без названия'}
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-[10px] text-text-muted">
                            {questionTypeMarks[question.type]} {question.points}
                          </span>
                        </button>
                        <button
                          type="button"
                          title="Удалить вопрос"
                          aria-label={`Удалить вопрос ${index + 1}`}
                          onClick={() => deleteQuestion(question.id)}
                          disabled={questions.length <= 1}
                          className="shrink-0 px-2 text-text-muted hover:text-[#F85149] disabled:hidden"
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

              {/* Центральная колонка */}
              <main className="h-full min-h-0 min-w-0 overflow-y-auto border-r border-dark-border bg-dark-bg p-5">
                {activeQuestion ? (
                  <div className="space-y-4">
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
                              {activeBankTests.map((test) => (
                                <div
                                  key={test.id}
                                  className="flex items-center justify-between gap-3 rounded-md border border-dark-border bg-[#151C24] px-3 py-2"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-text-main">
                                      {test.title}
                                    </p>
                                    {(test.speciality ||
                                      test.questionCount !== undefined) && (
                                      <p className="mt-0.5 truncate text-[10px] text-text-muted">
                                        {test.speciality}
                                        {test.speciality &&
                                          test.questionCount !== undefined &&
                                          ' · '}
                                        {test.questionCount !== undefined &&
                                          `${test.questionCount} ${getQuestionCountLabel(test.questionCount)}`}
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

                    <Field label="Тип">
                      <select
                        value={activeQuestion.type}
                        onChange={(e) =>
                          changeType(e.target.value as QuestionType)
                        }
                        disabled={(activeBankEntry?.usedIn ?? 0) > 0}
                        className={`${questionEditorInputClass} cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        {questionTypes.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Текст">
                      <textarea
                        value={activeQuestion.text}
                        onChange={(e) =>
                          updateQuestion({
                            text: e.target.value,
                            title: e.target.value.trim() || 'Новый вопрос',
                          })
                        }
                        placeholder="Введите текст вопроса"
                        rows={3}
                        className={questionEditorTextareaClass}
                      />
                    </Field>

                    {/* Один и несколько ответов */}
                    {(activeQuestion.type === 'single' ||
                      activeQuestion.type === 'multiple') && (
                      <section>
                        <SectionHeader
                          title="Варианты"
                          buttonLabel="вариант"
                          onClick={addAnswer}
                        />

                        <div className="space-y-1.5">
                          {activeQuestion.answers.map((answer, index) => (
                            <div
                              key={answer.id}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault();
                                reorderQuestionItems('answer', answer.id);
                              }}
                              className="flex min-h-[38px] items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
                            >
                              <button
                                type="button"
                                draggable
                                aria-label={`Переместить вариант ${index + 1}`}
                                onDragStart={(event) =>
                                  handleQuestionItemDragStart(
                                    event,
                                    'answer',
                                    answer.id,
                                  )
                                }
                                onDragEnd={() => setDraggedQuestionItem(null)}
                                className="cursor-grab text-xs text-text-muted active:cursor-grabbing"
                              >
                                ≡
                              </button>

                              <input
                                type={
                                  activeQuestion.type === 'single'
                                    ? 'radio'
                                    : 'checkbox'
                                }
                                name={`correct-${activeQuestion.id}`}
                                checked={answer.correct}
                                onChange={() =>
                                  updateAnswer(answer.id, { correct: true })
                                }
                                className="h-3.5 w-3.5 shrink-0 accent-[#58A6FF]"
                              />

                              <input
                                type="text"
                                value={answer.text}
                                onChange={(e) =>
                                  updateAnswer(answer.id, {
                                    text: e.target.value,
                                  })
                                }
                                placeholder={`Вариант ${index + 1}`}
                                className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm text-text-main outline-none placeholder:text-[#6E7681]"
                              />

                              <button
                                type="button"
                                onClick={() => deleteAnswer(answer.id)}
                                disabled={activeQuestion.answers.length <= 2}
                                className="text-text-muted transition-colors hover:text-red-400 disabled:opacity-30"
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Текстовый ответ */}
                    {activeQuestion.type === 'text' && (
                      <section>
                        <Field label="Ожидаемый ответ">
                          <textarea
                            value={activeQuestion.answers[0]?.text ?? ''}
                            onChange={(e) =>
                              updateExpectedAnswer(e.target.value)
                            }
                            placeholder="Введите правильный ответ для проверки"
                            rows={3}
                            className={questionEditorTextareaClass}
                          />
                        </Field>

                        <p className="mt-2 text-[10px] text-text-muted">
                          Ответ участника будет проверяться по указанному значению.
                        </p>
                      </section>
                    )}

                    {/* Соотнесение */}
                    {activeQuestion.type === 'matching' && (
                      <section>
                        <SectionHeader
                          title="Пары"
                          buttonLabel="пара"
                          onClick={addPair}
                        />

                        <div className="space-y-1.5">
                          {activeQuestion.pairs.map((pair) => (
                            <div
                              key={pair.id}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                value={pair.left}
                                onChange={(e) =>
                                  updatePair(pair.id, { left: e.target.value })
                                }
                                placeholder="Элемент"
                                className={`${questionEditorInputClass} min-w-0 flex-1`}
                              />

                              <span className="shrink-0 text-text-muted">⇄</span>

                              <input
                                type="text"
                                value={pair.right}
                                onChange={(e) =>
                                  updatePair(pair.id, {
                                    right: e.target.value,
                                  })
                                }
                                placeholder="Соответствие"
                                className={`${questionEditorInputClass} min-w-0 flex-1`}
                              />

                              <button
                                type="button"
                                onClick={() => deletePair(pair.id)}
                                disabled={activeQuestion.pairs.length <= 2}
                                title="Удалить пару"
                                className="shrink-0 text-text-muted transition-colors hover:text-red-400 disabled:opacity-30"
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </div>

                        <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-text-muted">
                          <input
                            type="checkbox"
                            checked={activeQuestion.shuffle}
                            onChange={(e) =>
                              updateQuestion({ shuffle: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-[#58A6FF]"
                          />
                          перемешать правую колонку
                        </label>
                      </section>
                    )}

                    {/* Последовательность */}
                    {activeQuestion.type === 'sequence' && (
                      <section>
                        <SectionHeader
                          title="Элементы"
                          buttonLabel="элемент"
                          onClick={addSequenceItem}
                        />

                        <div className="space-y-1.5">
                          {activeQuestion.sequenceItems.map((item, index) => (
                            <div
                              key={item.id}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault();
                                reorderQuestionItems('sequence', item.id);
                              }}
                              className="flex min-h-[38px] items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
                            >
                              <button
                                type="button"
                                draggable
                                aria-label={`Переместить элемент ${index + 1}`}
                                onDragStart={(event) =>
                                  handleQuestionItemDragStart(
                                    event,
                                    'sequence',
                                    item.id,
                                  )
                                }
                                onDragEnd={() => setDraggedQuestionItem(null)}
                                className="shrink-0 cursor-grab text-xs text-text-muted active:cursor-grabbing"
                              >
                                ≡
                              </button>

                              <span className="w-4 shrink-0 text-center text-[10px] text-text-muted">
                                {index + 1}.
                              </span>

                              <input
                                type="text"
                                value={item.text}
                                onChange={(e) =>
                                  updateSequenceItem(item.id, e.target.value)
                                }
                                placeholder={`Элемент ${index + 1}`}
                                className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm text-text-main outline-none placeholder:text-[#6E7681]"
                              />

                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => deleteSequenceItem(item.id)}
                                  disabled={
                                    activeQuestion.sequenceItems.length <= 2
                                  }
                                  title="Удалить элемент"
                                  className="ml-1 text-text-muted hover:text-[#F85149] disabled:opacity-30"
                                >
                                  <X size={15} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Оценка */}
                    <div className="flex flex-wrap items-end gap-4 border-t border-dark-border pt-3">
                      <div className="w-24">
                        <Field label="Баллы">
                          <NumberStepper
                            min={0}
                            value={activeQuestion.points}
                            onChange={(points) => updateQuestion({ points })}
                            className="h-[34px] w-full"
                          />
                        </Field>
                      </div>
                      <label className="flex h-[34px] cursor-pointer items-center gap-2 text-[11px] text-text-muted">
                        <input
                          type="checkbox"
                          checked={activeQuestion.required}
                          onChange={(e) =>
                            updateQuestion({ required: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-[#58A6FF]"
                        />
                        обязательный
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-text-muted">
                    Выберите вопрос или добавьте новый
                  </div>
                )}
              </main>

              {/* Правая колонка */}
              {showPreview && (
                <aside className="h-full min-h-0 min-w-0 overflow-y-auto max-[900px]:hidden">
                  {renderPreview()}
                </aside>
              )}
            </div>
          </div>
        )}

        {/* Этапы 3 и 4 */}
        {step >= 3 && (
          <div className="h-full overflow-auto px-5 pb-5 pt-6 md:px-8">
            <div className="mx-auto max-w-278.75">
              <h1 className="mb-1 text-xl font-semibold text-text-main">
                {steps[step - 1]}
              </h1>

              <p className="mb-5 text-xs text-text-muted">
                Следующий этап создания теста.
              </p>

              <div className="rounded-lg border border-dark-border bg-dark-panel p-5">
                <h2 className="text-sm font-semibold text-text-main">
                  {steps[step - 1]}
                </h2>

                <p className="mt-2 text-xs text-text-muted">
                  Настройки будут добавлены на следующем этапе разработки.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Нижние кнопки */}
      <div className="flex h-14 shrink-0 items-center justify-between border-t border-dark-border bg-dark-panel px-5 md:px-8">
        <button
          type="button"
          onClick={() => {
            if (step === 1) {
              navigate(returnTo);
            } else if (step === 2 && showQuestionBank) {
              setShowQuestionBank(false);
            } else {
              setStep(step - 1);
            }
          }}
          className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
        >
          {step === 1
            ? 'Отмена'
            : step === 2 && showQuestionBank
              ? '← К тесту'
              : '← Назад'}
        </button>

        <button
          type="button"
          disabled={step === 1 && (!title.trim() || !speciality)}
          onClick={() => {
            if (step === 4) {
              handleFinish();
            } else {
              setShowQuestionBank(false);
              setStep(step + 1);
            }
          }}
          className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {step === 4 ? 'Завершить' : 'Далее →'}
        </button>
      </div>

      {showSaveConfirmation && activeBankEntry && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-question-confirmation-title"
            className="w-full max-w-80 rounded-md border border-dark-border bg-dark-panel shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-dark-border px-4 py-3">
              <h2
                id="save-question-confirmation-title"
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
              <p>
                Изменения отразятся во всех тестах, где используется этот
                вопрос:
              </p>
              <div className="space-y-1 pt-2">
                {activeBankTests.map((test) => (
                  <p key={test.id}>«{test.title}»</p>
                ))}
                {unlistedBankTestCount > 0 && (
                  <p className="text-text-muted">
                    Ещё {unlistedBankTestCount}{' '}
                    {getTestCountLabel(unlistedBankTestCount)} без названия
                  </p>
                )}
                {activeBankEntry.usedIn === 0 && (
                  <p className="text-text-muted">
                    Пока не используется в тестах
                  </p>
                )}
              </div>
            </div>

            <footer className="flex justify-end gap-2 border-t border-dark-border px-4 py-2.5">
              <button
                type="button"
                onClick={() => setShowSaveConfirmation(false)}
                className="h-7 rounded-md border border-dark-border px-2.5 text-[10px] text-text-main hover:bg-dark-hover"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={confirmSaveActiveQuestion}
                className="h-7 rounded-md bg-accent px-2.5 text-[10px] font-semibold text-dark-bg hover:bg-[#388BFD]"
              >
                Продолжить
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
};