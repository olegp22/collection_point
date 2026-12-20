import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  X,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Check,
  AlertTriangle,
} from 'lucide-react';

import { mockSpecialities } from '../data/specialities';

const inputClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';

const textareaClass =
  'w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';

const labelClass = 'mb-1.5 block text-xs text-text-muted';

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

type QuestionType =
  | 'single'
  | 'multiple'
  | 'text'
  | 'number'
  | 'matching'
  | 'sequence';

interface Answer {
  id: number;
  text: string;
  correct: boolean;
}

interface MatchingPair {
  id: number;
  left: string;
  right: string;
}

interface SequenceItem {
  id: number;
  text: string;
}

interface Question {
  id: number;
  title: string;
  type: QuestionType;
  text: string;
  answers: Answer[];
  pairs: MatchingPair[];
  sequenceItems: SequenceItem[];
  shuffle: boolean;
  points: number;
  required: boolean;
}

type PublicationStatus = 'draft' | 'published' | 'archive';
type PreviewMode = 'closed' | 'start' | 'passing';

let nextId = 100;

const createId = () => nextId++;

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

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'single', label: 'Один ответ' },
  { value: 'multiple', label: 'Несколько ответов' },
  { value: 'text', label: 'Текстовый ответ' },
  { value: 'number', label: 'Числовой ответ' },
  { value: 'matching', label: 'Соотнесение' },
  { value: 'sequence', label: 'Последовательность' },
];

const statusOptions: { value: PublicationStatus; label: string }[] = [
  { value: 'draft', label: 'Черновик' },
  { value: 'published', label: 'Опубликован' },
  { value: 'archive', label: 'Архив' },
];

const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainingSeconds = safe % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds,
  ).padStart(2, '0')}`;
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

  const steps = ['Основное', 'Вопросы', 'Публикация'];

  const [questions, setQuestions] = useState<Question[]>(initialQuestions);
  const [activeQuestionId, setActiveQuestionId] = useState(4);
  const [search, setSearch] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [saved, setSaved] = useState(false);

  // Параметры публикации
  const [publicationStatus, setPublicationStatus] =
    useState<PublicationStatus>('draft');
  const [passingScore] = useState<number>(70);
  const [timeLimit] = useState<string>('');

  // Предпросмотр
  const [previewMode, setPreviewMode] = useState<PreviewMode>('closed');
  const [previewFinished, setPreviewFinished] = useState(false);

  // Состояние прохождения предпросмотра
  const [previewStep, setPreviewStep] = useState(0);
  const [previewSeconds, setPreviewSeconds] = useState(30 * 60);
  const [previewSingle, setPreviewSingle] = useState<Record<number, number>>({});
  const [previewMultiple, setPreviewMultiple] = useState<
    Record<number, number[]>
  >({});
  const [previewText, setPreviewText] = useState<Record<number, string>>({});
  const [previewMatching, setPreviewMatching] = useState<
    Record<number, Record<number, string>>
  >({});
  const [previewSequence, setPreviewSequence] = useState<
    Record<number, number[]>
  >({});

  const activeQuestion =
    questions.find((question) => question.id === activeQuestionId) ??
    questions[0];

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

  // Пункты проверки перед публикацией
  const isTitleSet = title.trim().length > 0;
  const areQuestionsFilled = questions.length > 0;
  const isPassingScoreSet = passingScore > 0;
  const isTimeLimitSet = timeLimit.trim().length > 0;

  // Данные для предпросмотра
  const previewTitle = title.trim() || 'Основы алгоритмов';
  const specialityTitle =
    mockSpecialities.find((item) => item.value === speciality)?.title ??
    'Аналитик';
  const previewTimeMin = timeLimit.trim() ? Number(timeLimit) : 30;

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

  const changeType = (type: QuestionType) => updateQuestion({ type });

  const updateAnswer = (id: number, updates: Partial<Answer>) => {
    const answers = activeQuestion.answers.map((answer) => {
      if (activeQuestion.type === 'single' && updates.correct) {
        return { ...answer, correct: answer.id === id };
      }

      return answer.id === id ? { ...answer, ...updates } : answer;
    });

    updateQuestion({ answers });
  };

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

  const moveSequenceItem = (index: number, direction: -1 | 1) => {
    const items = [...activeQuestion.sequenceItems];
    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= items.length) return;

    [items[index], items[newIndex]] = [items[newIndex], items[index]];

    updateQuestion({ sequenceItems: items });
  };

  const handleFinish = () => navigate(returnTo);

  const resetPreviewPassing = () => {
    setPreviewStep(0);
    setPreviewSeconds(previewTimeMin * 60);
    setPreviewSingle({});
    setPreviewMultiple({});
    setPreviewText({});
    setPreviewMatching({});
    setPreviewSequence({});
    setPreviewFinished(false);
  };

  const openPreview = () => {
    resetPreviewPassing();
    setPreviewMode('start');
  };

  const closePreview = () => {
    setPreviewMode('closed');
    setPreviewFinished(false);
  };

  const startPreviewPassing = () => {
    resetPreviewPassing();
    setPreviewMode('passing');
  };

  const handleConfirmPublish = () => {
    setPreviewMode('closed');
    handleFinish();
  };

  // Таймер предпросмотра
  useEffect(() => {
    if (previewMode !== 'passing' || previewFinished) return;

    const timer = window.setInterval(() => {
      setPreviewSeconds((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [previewMode, previewFinished]);

  // Автозавершение по таймеру в предпросмотре
  useEffect(() => {
    if (previewMode === 'passing' && previewSeconds === 0 && !previewFinished) {
      setPreviewFinished(true);
    }
  }, [previewMode, previewSeconds, previewFinished]);

  // ---------- Помощники предпросмотра прохождения ----------

  const currentPreviewQuestion =
    questions[Math.min(previewStep, questions.length - 1)];

  const isPreviewQuestionAnswered = (question: Question): boolean => {
    if (question.type === 'single') {
      return previewSingle[question.id] !== undefined;
    }
    if (question.type === 'multiple') {
      return (previewMultiple[question.id] ?? []).length > 0;
    }
    if (question.type === 'text' || question.type === 'number') {
      return (previewText[question.id] ?? '').trim().length > 0;
    }
    if (question.type === 'matching') {
      const current = previewMatching[question.id] ?? {};
      return Object.values(current).filter(Boolean).length > 0;
    }
    if (question.type === 'sequence') {
      return (previewSequence[question.id] ?? []).length > 0;
    }
    return false;
  };

  const previewAnsweredCount = questions.filter(isPreviewQuestionAnswered).length;
  const previewProgressPercent =
    questions.length > 0
      ? Math.round((previewAnsweredCount / questions.length) * 100)
      : 0;

  const selectPreviewSingle = (questionId: number, answerId: number) => {
    setPreviewSingle((prev) => ({ ...prev, [questionId]: answerId }));
  };

  const togglePreviewMultiple = (questionId: number, answerId: number) => {
    setPreviewMultiple((prev) => {
      const current = prev[questionId] ?? [];
      const next = current.includes(answerId)
        ? current.filter((id) => id !== answerId)
        : [...current, answerId];
      return { ...prev, [questionId]: next };
    });
  };

  const setPreviewTextValue = (questionId: number, value: string) => {
    setPreviewText((prev) => ({ ...prev, [questionId]: value }));
  };

  const setPreviewMatchingValue = (
    questionId: number,
    pairId: number,
    value: string,
  ) => {
    setPreviewMatching((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] ?? {}),
        [pairId]: value,
      },
    }));
  };

  const getPreviewSequenceOrder = (question: Question): number[] => {
    const existing = previewSequence[question.id];
    if (existing && existing.length > 0) return existing;
    return question.sequenceItems.map((item) => item.id);
  };

  const movePreviewSequence = (
    question: Question,
    index: number,
    direction: -1 | 1,
  ) => {
    const current = getPreviewSequenceOrder(question);
    const target = index + direction;
    if (target < 0 || target >= current.length) return;

    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];

    setPreviewSequence((prev) => ({ ...prev, [question.id]: next }));
  };

  const Preview = () => {
    if (!activeQuestion) return null;

    const questionNumber =
      questions.findIndex((q) => q.id === activeQuestion.id) + 1;
    const type = activeQuestion.type;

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

        {(type === 'single' || type === 'multiple') && (
          <div className="space-y-1.5">
            {activeQuestion.answers.map((answer) => (
              <div
                key={answer.id}
                className="flex min-h-10 items-center gap-2.5 rounded-md border border-dark-border bg-[#151C24] px-3 py-2"
              >
                <div
                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-text-muted ${
                    type === 'single' ? 'rounded-full' : 'rounded-sm'
                  }`}
                >
                  {answer.correct && (
                    <span
                      className={`h-2 w-2 bg-accent ${
                        type === 'single' ? 'rounded-full' : 'rounded-sm'
                      }`}
                    />
                  )}
                </div>

                <span className="break-words text-xs text-text-main">
                  {answer.text || 'Вариант ответа'}
                </span>
              </div>
            ))}
          </div>
        )}

        {type === 'text' && (
          <textarea
            disabled
            placeholder="Введите ваш ответ..."
            className={`${textareaClass} min-h-24`}
          />
        )}

        {type === 'number' && (
          <input
            disabled
            type="number"
            placeholder="Введите число..."
            className={inputClass}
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
                    defaultValue=""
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
              {activeQuestion.sequenceItems.map((item, index) => (
                <div
                  key={item.id}
                  className="flex min-h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2.5 py-2"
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

  // ---------- Полноэкранный предпросмотр прохождения ----------

  const renderPreviewPassing = () => {
    if (!currentPreviewQuestion) return null;

    const question = currentPreviewQuestion;
    const questionIndex = questions.findIndex((q) => q.id === question.id);
    const questionNumber = questionIndex + 1;
    const isLast = questionIndex === questions.length - 1;

    const selectedSingle = previewSingle[question.id];
    const selectedMultiple = previewMultiple[question.id] ?? [];
    const textValue = previewText[question.id] ?? '';
    const matchingValue = previewMatching[question.id] ?? {};
    const sequenceOrder = getPreviewSequenceOrder(question);

    const sequenceMap = new Map(
      question.sequenceItems.map((item) => [item.id, item]),
    );

    return (
      <div className="fixed inset-0 z-50 flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">

        {/* ШАПКА ПРЕДПРОСМОТРА */}
        <header className="h-17 shrink-0 flex items-center justify-between px-7 border-b border-dark-border bg-[#161B22]">
          <div className="flex items-center gap-3 min-w-55">
            <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5">
                <polygon
                  points="12,2 20,7 20,17 12,22 4,17 4,7"
                  fill="#0D1117"
                />
              </svg>
            </div>

            <span className="font-semibold text-base">testcore</span>

            <span className="rounded bg-[#3B321B] px-2 py-0.5 text-[10px] font-medium text-[#D29922]">
              ПРЕДПРОСМОТР
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold tabular-nums text-text-main">
              {formatTime(previewSeconds)}
            </span>

            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-dark-border">
              <div
                className="h-full rounded-full bg-accent transition-all duration-200"
                style={{ width: `${previewProgressPercent}%` }}
              />
            </div>

            <span className="text-xs tabular-nums text-text-muted">
              {questionNumber} / {questions.length}
            </span>

            <button
              type="button"
              onClick={closePreview}
              aria-label="Закрыть предпросмотр"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
            >
              <X size={14} />
            </button>
          </div>
        </header>

        {previewFinished ? (
          <main className="flex flex-1 items-center justify-center p-6">
            <div className="w-full max-w-[420px] rounded-xl border border-dark-border bg-dark-panel p-6 text-center">
              <h2 className="text-base font-semibold text-text-main">
                Предпросмотр завершён
              </h2>

              <p className="mt-2 text-xs text-text-muted">
                Отвечено {previewAnsweredCount} из {questions.length}. Попытка не
                сохраняется — это режим предпросмотра.
              </p>

              <div className="mt-5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={startPreviewPassing}
                  className="h-8 rounded-md border border-dark-border bg-dark-bg px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
                >
                  Пройти ещё раз
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewMode('start')}
                  className="h-8 rounded-md bg-accent px-3.5 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  К публикации
                </button>
              </div>
            </div>
          </main>
        ) : (
          <div className="flex min-h-0 flex-1 overflow-hidden">

            {/* ВОПРОС */}
            <main className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
              <div className="mx-auto max-w-[860px]">

                <div className="flex items-center gap-1 text-xs text-text-muted">
                  <span>Вопрос {question.number || questionNumber}</span>

                  {question.required && (
                    <>
                      <span>·</span>
                      <span className="text-[#D29922]">★</span>
                      <span className="text-[#D29922]">обязательный</span>
                    </>
                  )}

                  <span>·</span>
                  <span>{question.points} б</span>
                </div>

                <h1 className="mt-2 mb-5 text-base font-semibold text-text-main">
                  {question.text || 'Текст вопроса'}
                </h1>

                {/* single / multiple */}
                {(question.type === 'single' ||
                  question.type === 'multiple') && (
                  <div className="space-y-2">
                    {question.answers.map((answer, index) => {
                      const isMultiple = question.type === 'multiple';
                      const isSelected = isMultiple
                        ? selectedMultiple.includes(answer.id)
                        : selectedSingle === answer.id;

                      return (
                        <button
                          key={answer.id}
                          type="button"
                          onClick={() =>
                            isMultiple
                              ? togglePreviewMultiple(question.id, answer.id)
                              : selectPreviewSingle(question.id, answer.id)
                          }
                          className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                            isSelected
                              ? 'border-accent bg-[#162A42]'
                              : 'border-dark-border bg-dark-panel/60 hover:border-[#484F58]'
                          }`}
                        >
                          {isMultiple ? (
                            <span
                              className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${
                                isSelected
                                  ? 'border-accent bg-accent text-dark-bg'
                                  : 'border-[#6E7681]'
                              }`}
                            >
                              {isSelected && <Check size={12} strokeWidth={3} />}
                            </span>
                          ) : (
                            <span
                              className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                                isSelected ? 'border-accent' : 'border-[#6E7681]'
                              }`}
                            >
                              {isSelected && (
                                <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                              )}
                            </span>
                          )}

                          <span className="text-xs text-text-main">
                            {answer.text || `Вариант ${index + 1}`}
                          </span>
                        </button>
                      );
                    })}

                    {question.type === 'multiple' && (
                      <p className="mt-3 text-[10px] uppercase tracking-wider text-text-muted">
                        можно выбрать несколько вариантов
                      </p>
                    )}
                  </div>
                )}

                {/* text */}
                {question.type === 'text' && (
                  <textarea
                    value={textValue}
                    onChange={(e) =>
                      setPreviewTextValue(question.id, e.target.value)
                    }
                    placeholder="Введите ваш ответ..."
                    rows={5}
                    className={textareaClass}
                  />
                )}

                {/* number */}
                {question.type === 'number' && (
                  <input
                    type="number"
                    value={textValue}
                    onChange={(e) =>
                      setPreviewTextValue(question.id, e.target.value)
                    }
                    placeholder="Введите число..."
                    className={inputClass}
                  />
                )}

                {/* matching */}
                {question.type === 'matching' && (
                  <div className="rounded-xl border border-dark-border bg-dark-panel p-4">
                    <p className="mb-3 text-xs font-semibold text-text-main">
                      Сопоставьте элементы
                    </p>

                    <div className="space-y-2">
                      {question.pairs.map((pair) => (
                        <div key={pair.id} className="flex items-center gap-2">
                          <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main">
                            {pair.left || 'Элемент'}
                          </div>

                          <span className="text-xs text-text-muted">⇄</span>

                          <select
                            value={matchingValue[pair.id] ?? ''}
                            onChange={(e) =>
                              setPreviewMatchingValue(
                                question.id,
                                pair.id,
                                e.target.value,
                              )
                            }
                            className="h-9 min-w-0 flex-1 rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none focus:border-accent"
                          >
                            <option value="">Выберите</option>

                            {question.pairs.map((item, idx) => (
                              <option
                                key={`${item.id}-${idx}`}
                                value={item.right}
                              >
                                {item.right || 'Соответствие'}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* sequence */}
                {question.type === 'sequence' && (
                  <div className="rounded-xl border border-dark-border bg-dark-panel p-4">
                    <p className="mb-3 text-xs font-semibold text-text-main">
                      Расставьте по порядку
                    </p>

                    <div className="space-y-2">
                      {sequenceOrder.map((itemId, index) => {
                        const item = sequenceMap.get(itemId);
                        if (!item) return null;

                        return (
                          <div
                            key={item.id}
                            className="flex h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-3"
                          >
                            <span className="text-xs text-text-muted">≡</span>

                            <span className="text-xs text-text-muted">
                              {index + 1}.
                            </span>

                            <span className="min-w-0 flex-1 truncate text-xs text-text-main">
                              {item.text || 'Элемент'}
                            </span>

                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() =>
                                movePreviewSequence(question, index, -1)
                              }
                              className="text-text-muted hover:text-accent disabled:opacity-20"
                              aria-label="Переместить вверх"
                            >
                              <ChevronUp size={15} />
                            </button>

                            <button
                              type="button"
                              disabled={index === sequenceOrder.length - 1}
                              onClick={() =>
                                movePreviewSequence(question, index, 1)
                              }
                              className="text-text-muted hover:text-accent disabled:opacity-20"
                              aria-label="Переместить вниз"
                            >
                              <ChevronDown size={15} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* НАВИГАЦИЯ */}
                <div className="mt-8 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewStep((prev) => Math.max(0, prev - 1))
                    }
                    disabled={previewStep === 0}
                    className="h-8.5 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ← Назад
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isLast) {
                        setPreviewFinished(true);
                        return;
                      }
                      setPreviewStep((prev) =>
                        Math.min(questions.length - 1, prev + 1),
                      );
                    }}
                    className="h-8.5 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                  >
                    {isLast ? 'Завершить' : 'Далее →'}
                  </button>
                </div>

              </div>
            </main>

            {/* КАРТА ВОПРОСОВ */}
            <aside className="w-64 shrink-0 overflow-y-auto border-l border-dark-border bg-dark-panel p-4">
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                КАРТА ВОПРОСОВ
              </h2>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const isCurrent = idx === previewStep;
                  const answered = isPreviewQuestionAnswered(q);

                  let boxClass =
                    'border-dark-border bg-input-bg text-text-muted hover:border-[#484F58]';
                  if (isCurrent) {
                    boxClass = 'border-accent bg-[#1C2D41] text-accent';
                  } else if (answered) {
                    boxClass = 'border-[#238636] bg-[#12271F] text-[#3FB950]';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setPreviewStep(idx)}
                      className={`flex h-8 items-center justify-center rounded-md border text-xs font-medium transition-colors ${boxClass}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-text-muted">
                <span>
                  <span className="text-[#3FB950]">✓</span> отвечен
                </span>
                <span>
                  <span className="text-accent">●</span> текущий
                </span>
                <span>
                  <span className="text-text-muted">○</span> пусто
                </span>
              </div>

              <div className="my-4 border-t border-dark-border" />

              <p className="text-xs text-text-muted">
                Отвечено {previewAnsweredCount} из {questions.length}
              </p>

              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-dark-border">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${previewProgressPercent}%` }}
                />
              </div>
            </aside>

          </div>
        )}

        {/* НИЖНЯЯ ПАНЕЛЬ ПРЕДПРОСМОТРА */}
        <footer className="h-14 shrink-0 border-t border-dark-border bg-dark-panel px-6 flex items-center justify-between">
          <span className="text-[11px] text-text-muted">
            это режим предпросмотра, попытка не создаётся
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode('start')}
              className="h-8 rounded-md border border-dark-border bg-dark-bg px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              К старту
            </button>

            <button
              type="button"
              onClick={closePreview}
              className="h-8 rounded-md bg-accent px-3.5 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
            >
              Закрыть предпросмотр
            </button>
          </div>
        </footer>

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
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-3">
          {steps.map((item, index) => {
            const stepNumber = index + 1;
            const isActive = step === stepNumber;
            const isCompleted = step > stepNumber;

            return (
              <div
                key={item}
                className={`flex items-center gap-2.5 px-3 ${
                  index !== 2 ? 'border-r border-dark-border' : ''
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
        {step === 2 && (
          <div className="flex h-full min-h-0 flex-col">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-dark-border px-4 md:px-5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-text-main">
                  Вопросы · {questions.length}
                </span>

                <span className="text-text-muted">Σ {totalPoints} б.</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPreview(!showPreview)}
                  className="flex h-8 items-center gap-1.5 rounded-md border border-dark-border bg-dark-panel px-2.5 text-xs text-text-muted hover:bg-dark-hover"
                >
                  {showPreview ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showPreview ? 'Скрыть' : 'Превью'}
                </button>

                <button
                  type="button"
                  onClick={addQuestion}
                  className="flex h-8 items-center gap-1 rounded-md bg-accent px-3 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  <Plus size={14} />
                  Вопрос
                </button>

                <button
                  type="button"
                  onClick={() => setSaved(true)}
                  className="flex h-8 items-center gap-1 rounded-md bg-accent px-3 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  ✓ {saved ? 'Сохранено' : 'Сохранить'}
                </button>
              </div>
            </div>

            <div
              className={`grid min-h-0 flex-1 grid-cols-1 overflow-auto ${
                showPreview
                  ? 'lg:grid-cols-[230px_minmax(300px,1fr)_minmax(240px,0.7fr)]'
                  : 'lg:grid-cols-[230px_minmax(300px,1fr)]'
              }`}
            >
              {/* Левая колонка */}
              <aside className="flex min-h-48 flex-col border-b border-dark-border bg-dark-panel lg:min-h-0 lg:border-b-0 lg:border-r">
                <div className="border-b border-dark-border p-3">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                    />

                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Поиск..."
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {filteredQuestions.map((question) => (
                    <div
                      key={question.id}
                      onClick={() => setActiveQuestionId(question.id)}
                      className={`flex min-h-16 cursor-pointer items-center justify-between gap-2 border-b border-dark-border px-3 py-2 transition-colors ${
                        activeQuestionId === question.id
                          ? 'border-l-2 border-l-accent bg-dark-hover'
                          : 'border-l-2 border-l-transparent hover:bg-dark-hover'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-text-muted">
                          {questions.indexOf(question) + 1}
                        </span>

                        <p className="truncate text-xs text-text-main">
                          {question.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[10px] text-text-muted">
                          {question.points} б.
                        </span>

                        <button
                          type="button"
                          title="Удалить вопрос"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteQuestion(question.id);
                          }}
                          disabled={questions.length <= 1}
                          className="text-text-muted hover:text-red-400 disabled:hidden"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ))}

                  {filteredQuestions.length === 0 && (
                    <p className="p-4 text-center text-xs text-text-muted">
                      Вопросы не найдены
                    </p>
                  )}
                </div>
              </aside>

              {/* Центральная колонка */}
              {activeQuestion && (
                <main className="min-h-0 overflow-y-auto p-4 md:p-5">
                  <div className="mx-auto max-w-2xl space-y-4">
                    <Field label="Тип">
                      <select
                        value={activeQuestion.type}
                        onChange={(e) =>
                          changeType(e.target.value as QuestionType)
                        }
                        className={`${inputClass} cursor-pointer`}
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
                        className={textareaClass}
                      />
                    </Field>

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
                              className="flex h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
                            >
                              <span className="text-[10px] text-text-muted">
                                ≡
                              </span>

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
                                className="h-full min-w-0 flex-1 bg-transparent text-xs text-text-main outline-none placeholder:text-[#6E7681]"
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
                            className={textareaClass}
                          />
                        </Field>

                        <p className="mt-2 text-[10px] text-text-muted">
                          Ответ участника будет проверяться по указанному значению.
                        </p>
                      </section>
                    )}

                    {activeQuestion.type === 'number' && (
                      <section>
                        <Field label="Правильный числовой ответ">
                          <input
                            type="number"
                            value={activeQuestion.answers[0]?.text ?? ''}
                            onChange={(e) =>
                              updateExpectedAnswer(e.target.value)
                            }
                            placeholder="Введите число"
                            className={inputClass}
                          />
                        </Field>
                      </section>
                    )}

                    {activeQuestion.type === 'matching' && (
                      <section>
                        <SectionHeader
                          title="Пары"
                          buttonLabel="пара"
                          onClick={addPair}
                        />

                        <div className="space-y-1.5">
                          {activeQuestion.pairs.map((pair) => (
                            <div key={pair.id} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={pair.left}
                                onChange={(e) =>
                                  updatePair(pair.id, { left: e.target.value })
                                }
                                placeholder="Элемент"
                                className={inputClass}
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
                                className={inputClass}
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
                              className="flex min-h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
                            >
                              <span className="shrink-0 text-[10px] text-text-muted">
                                ≡
                              </span>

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
                                className="h-8 min-w-0 flex-1 bg-transparent text-xs text-text-main outline-none placeholder:text-[#6E7681]"
                              />

                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => moveSequenceItem(index, -1)}
                                  disabled={index === 0}
                                  title="Переместить вверх"
                                  className="text-text-muted hover:text-accent disabled:opacity-20"
                                >
                                  <ChevronUp size={15} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => moveSequenceItem(index, 1)}
                                  disabled={
                                    index ===
                                    activeQuestion.sequenceItems.length - 1
                                  }
                                  title="Переместить вниз"
                                  className="text-text-muted hover:text-accent disabled:opacity-20"
                                >
                                  <ChevronDown size={15} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteSequenceItem(item.id)}
                                  disabled={
                                    activeQuestion.sequenceItems.length <= 2
                                  }
                                  title="Удалить элемент"
                                  className="ml-1 text-text-muted hover:text-red-400 disabled:opacity-30"
                                >
                                  <X size={15} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section className="max-w-40">
                      <Field label="Баллы">
                        <input
                          type="number"
                          min="0"
                          value={activeQuestion.points}
                          onChange={(e) =>
                            updateQuestion({
                              points: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className={inputClass}
                        />
                      </Field>
                    </section>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-text-muted">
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
                </main>
              )}

              {/* Правая колонка */}
              {showPreview && (
                <aside className="min-h-0 overflow-y-auto border-l border-dark-border">
                  <Preview />
                </aside>
              )}
            </div>
          </div>
        )}

        {/* Этап 3 — Публикация */}
        {step === 3 && (
          <div className="h-full overflow-auto px-5 pb-5 pt-6 md:px-8">
            <div className="mx-auto max-w-278.75">
              <h1 className="mb-1 text-xl font-semibold text-text-main">
                Публикация
              </h1>

              <p className="mb-5 text-xs text-text-muted">
                Статус теста и проверка перед публикацией
              </p>

              {/* СТАТУС */}
              <section className="rounded-xl border border-dark-border bg-dark-panel p-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  СТАТУС
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-6">
                  {statusOptions.map((option) => {
                    const isActive = publicationStatus === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setPublicationStatus(option.value)}
                        className={`text-xs transition-colors ${
                          isActive
                            ? 'font-semibold text-text-main'
                            : 'text-text-muted hover:text-text-main'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ПРОВЕРКА ПЕРЕД ПУБЛИКАЦИЕЙ */}
              <section className="mt-4 rounded-xl border border-dark-border bg-dark-panel p-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  ПРОВЕРКА ПЕРЕД ПУБЛИКАЦИЕЙ
                </h2>

                <div className="mt-3 flex flex-col gap-2 text-xs">
                  <div className="flex items-center gap-2 text-text-muted">
                    {isTitleSet ? (
                      <Check size={14} className="text-[#3FB950]" />
                    ) : (
                      <AlertTriangle size={14} className="text-[#D29922]" />
                    )}
                    <span className={isTitleSet ? '' : 'text-[#D29922]'}>
                      {isTitleSet ? 'название задано' : 'название не задано'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-text-muted">
                    {areQuestionsFilled ? (
                      <Check size={14} className="text-[#3FB950]" />
                    ) : (
                      <AlertTriangle size={14} className="text-[#D29922]" />
                    )}
                    <span className={areQuestionsFilled ? '' : 'text-[#D29922]'}>
                      {areQuestionsFilled
                        ? `${questions.length} вопросов заполнены`
                        : 'вопросы не добавлены'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-text-muted">
                    {isPassingScoreSet ? (
                      <Check size={14} className="text-[#3FB950]" />
                    ) : (
                      <AlertTriangle size={14} className="text-[#D29922]" />
                    )}
                    <span className={isPassingScoreSet ? '' : 'text-[#D29922]'}>
                      {isPassingScoreSet
                        ? `порог задан (${passingScore} б)`
                        : 'порог не задан'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isTimeLimitSet ? (
                      <>
                        <Check size={14} className="text-[#3FB950]" />
                        <span className="text-text-muted">
                          ограничение времени задано ({timeLimit} мин)
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={14} className="text-[#D29922]" />
                        <span className="text-[#D29922]">
                          ограничение времени не задано
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>

      {/* Нижние кнопки */}
      <div className="flex h-14 shrink-0 items-center justify-between border-t border-dark-border bg-dark-panel px-5 md:px-8">
        <button
          type="button"
          onClick={() => (step === 1 ? navigate(returnTo) : setStep(step - 1))}
          className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
        >
          {step === 1 ? 'Отмена' : '← Назад'}
        </button>

        <button
          type="button"
          disabled={step === 1 && (!title.trim() || !speciality)}
          onClick={() => {
            if (step === 3) {
              openPreview();
              return;
            }
            setStep(step + 1);
          }}
          className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {step === 3 ? 'Завершить' : 'Далее →'}
        </button>
      </div>

      {/* МОДАЛКА СТАРТА ПРЕДПРОСМОТРА */}
      {previewMode === 'start' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePreview();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="preview-modal-title"
            className="w-full max-w-[760px] overflow-hidden rounded-xl border border-dark-border bg-dark-panel shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-dark-border px-5 py-4">
              <div>
                <h2
                  id="preview-modal-title"
                  className="text-sm font-semibold text-text-main"
                >
                  Предпросмотр · {previewTitle}
                </h2>

                <p className="mt-1 text-xs text-text-muted">
                  как видит студент
                </p>
              </div>

              <button
                type="button"
                onClick={closePreview}
                aria-label="Закрыть"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border bg-dark-bg text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-5">
              <div className="rounded-xl border border-dark-border bg-dark-bg px-7 py-7">
                <h1 className="text-lg font-semibold text-text-main">
                  {previewTitle}
                </h1>

                <p className="mt-1 text-xs text-text-muted">
                  {specialityTitle} · {questions.length} вопросов ·{' '}
                  {previewTimeMin} мин · порог {passingScore}
                </p>

                <div className="my-4 border-t border-dark-border" />

                <h3 className="text-xs font-semibold text-text-main">
                  Инструкция
                </h3>

                <div className="mt-2 space-y-1 text-[11px] text-text-muted">
                  <p>1. Внимательно читайте.</p>
                  <p>2. {previewTimeMin} минут.</p>
                  <p>3. Можно возвращаться.</p>
                  <p>4. Обязательные — ★.</p>
                </div>

                <div className="my-4 border-t border-dark-border" />

                <div className="flex items-center gap-4 text-[11px] text-text-muted">
                  <span>{questions.length} вопр.</span>
                  <span>{previewTimeMin} мин</span>
                  <span>{passingScore} б</span>
                </div>

                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={startPreviewPassing}
                    className="h-9 rounded-md bg-accent px-8 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                  >
                    Начать тестирование
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-dark-border px-5 py-3.5">
              <span className="text-[11px] text-text-muted">
                это режим предпросмотра, попытка не создаётся
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closePreview}
                  className="h-8 rounded-md border border-dark-border bg-dark-bg px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
                >
                  Закрыть
                </button>

                <button
                  type="button"
                  onClick={handleConfirmPublish}
                  className="h-8 rounded-md bg-accent px-3.5 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  К публикации
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ПОЛНОЭКРАННЫЙ ПРЕДПРОСМОТР ПРОХОЖДЕНИЯ */}
      {previewMode === 'passing' && renderPreviewPassing()}
    </div>
  );
};