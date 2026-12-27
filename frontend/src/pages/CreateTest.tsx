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
  Search,
  X,
} from 'lucide-react';

import { NumberStepper } from '../components/NumberStepper';
import {
  MatchingQuestionEditor,
  MultipleChoiceQuestionEditor,
  ParameterizedTaskEditor,
  ParameterizedTaskMismatchAlert,
  ParameterizedTaskPreview,
  SequenceQuestionEditor,
  SingleChoiceQuestionEditor,
  TextAnswerQuestionEditor,
} from '../components/question-editors';
import type {
  ChoiceEditorOption,
  MatchingEditorPair,
  SequenceEditorItem,
} from '../components/question-editors';
import { mockSpecialities } from '../data/specialities';
import {
  getQuestionBank,
  createDefaultParameterizedTask,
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
import { createTestWithQuestions } from '../api/tests';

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

const questionTypeMarks: Record<QuestionType, string> = {
  single: '●',
  multiple: '◉',
  text: 'T',
  matching: '⇄',
  sequence: '≡',
  parameterized: '{x}',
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

const publicationStatusOptions = [
  { value: 'draft', label: 'Черновик' },
  { value: 'published', label: 'Опубликован' },
  { value: 'archived', label: 'Архив' },
] as const;

type PublicationStatus =
  (typeof publicationStatusOptions)[number]['value'];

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
  parameterizedTask: question.parameterizedTask
    ? {
        ...question.parameterizedTask,
        parameters: question.parameterizedTask.parameters.map((parameter) => ({
          ...parameter,
          allowedValues: parameter.allowedValues
            ? [...parameter.allowedValues]
            : undefined,
        })),
      }
    : undefined,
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
  const [publicationStatus, setPublicationStatus] =
    useState<PublicationStatus>('draft');
  const [step, setStep] = useState(1);

  const steps = ['Основное', 'Вопросы', 'Публикация'];

  const [questions, setQuestions] = useState<Question[]>([]);
  const [activeQuestionId, setActiveQuestionId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [createdTestId, setCreatedTestId] = useState<number | null>(null);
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

    updateQuestion({
      type,
      ...(type === 'parameterized' &&
        !activeQuestion.parameterizedTask && {
          parameterizedTask: createDefaultParameterizedTask(),
        }),
    });
  };

  // Обновление единственного правильного ответа для текстового вопроса
  const updateExpectedAnswer = (text: string) => {
    const answer = activeQuestion.answers[0];

    if (answer) {
      updateQuestion({
        answers: activeQuestion.answers.map((item, index) => ({
          ...item,
          text: index === 0 ? text : item.text,
          correct: index === 0,
        })),
      });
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

  const handleFinish = async () => {
    if (isSaving) return;

    setSaveError('');
    setCreatedTestId(null);
    setIsSaving(true);

    try {
      const createdTest = await createTestWithQuestions(
        {
          title: title.trim(),
          // The current form does not collect a separate student instruction.
          // The backend requires the field, so send an empty value rather than
          // changing the form or the backend contract.
          instruction: '',
          description: description.trim(),
          specialty: speciality,
        },
        questions,
      );

      const sourceKeys = new Set<string>();
      questions.forEach((question) => {
        if (question.bankSourceKey) sourceKeys.add(question.bankSourceKey);
      });

      const savedTestId = String(createdTest.id);
      const testName = createdTest.title;
      let usageChanged = false;
      const updatedEntries = questionBank.map((entry) => {
        const sourceKey =
          entry.sourceKey ?? entry.question.bankSourceKey ?? `bank:${entry.id}`;
        if (!sourceKeys.has(sourceKey)) return entry;

        const usedInTests = entry.usedInTests ?? [];
        if (usedInTests.some((test) => test.id === savedTestId)) {
          return entry;
        }

        usageChanged = true;
        return {
          ...entry,
          usedIn: entry.usedIn + 1,
          usedInTests: [
            ...usedInTests,
            {
              id: savedTestId,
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
    } catch (requestError: unknown) {
      if (
        requestError instanceof Error &&
        'testId' in requestError &&
        typeof requestError.testId === 'number'
      ) {
        // Keep the id so the user can open the partially created test instead
        // of accidentally creating a duplicate with the same title.
        setCreatedTestId(requestError.testId);
      }
      setSaveError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось создать тест. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setIsSaving(false);
    }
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

        {type === 'parameterized' ? (
          <ParameterizedTaskPreview
            key={`${activeQuestion.id}:${JSON.stringify(activeQuestion.parameterizedTask?.parameters ?? [])}`}
            text={activeQuestion.text}
            parameterizedTask={activeQuestion.parameterizedTask}
          />
        ) : (
          <h3 className="mb-3 text-xs font-semibold text-text-main">
            {activeQuestion.text || 'Текст вопроса'}
          </h3>
        )}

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
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-3">
          {steps.map((item, index) => {
            const stepNumber = index + 1;
            const isActive = step === stepNumber;
            const isCompleted = step > stepNumber;

            return (
              <div
                key={item}
                className={`flex items-center gap-2.5 px-3 ${
                  index !== steps.length - 1
                    ? 'border-r border-dark-border'
                    : ''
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

                    {activeQuestion.type === 'parameterized' && (
                      <ParameterizedTaskMismatchAlert
                        parameterizedTask={activeQuestion.parameterizedTask}
                      />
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

                    {activeQuestion.type !== 'parameterized' && (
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
                    )}

                    {activeQuestion.type === 'parameterized' && (
                      <ParameterizedTaskEditor
                        text={activeQuestion.text}
                        parameterizedTask={activeQuestion.parameterizedTask}
                        onTextChange={(text) =>
                          updateQuestion({
                            text,
                            title: text.trim() || 'Новый вопрос',
                          })
                        }
                        onChange={(parameterizedTask) =>
                          updateQuestion({ parameterizedTask })
                        }
                      />
                    )}

                    {activeQuestion.type === 'single' && (
                      <SingleChoiceQuestionEditor
                        questionId={activeQuestion.id}
                        options={activeQuestion.answers.map((answer) => ({
                          id: String(answer.id),
                          text: answer.text,
                          correct: answer.correct,
                        }))}
                        onChange={(options: ChoiceEditorOption[]) =>
                          updateQuestion({
                            answers: options.map((option) => ({
                              id: Number(option.id),
                              text: option.text,
                              correct: option.correct,
                            })),
                          })
                        }
                        onAdd={addAnswer}
                        onRemove={(id) => deleteAnswer(Number(id))}
                      />
                    )}

                    {activeQuestion.type === 'multiple' && (
                      <MultipleChoiceQuestionEditor
                        questionId={activeQuestion.id}
                        options={activeQuestion.answers.map((answer) => ({
                          id: String(answer.id),
                          text: answer.text,
                          correct: answer.correct,
                        }))}
                        onChange={(options: ChoiceEditorOption[]) =>
                          updateQuestion({
                            answers: options.map((option) => ({
                              id: Number(option.id),
                              text: option.text,
                              correct: option.correct,
                            })),
                          })
                        }
                        onAdd={addAnswer}
                        onRemove={(id) => deleteAnswer(Number(id))}
                      />
                    )}

                    {activeQuestion.type === 'text' && (
                      <TextAnswerQuestionEditor
                        value={activeQuestion.answers[0]?.text ?? ''}
                        onChange={updateExpectedAnswer}
                      />
                    )}

                    {activeQuestion.type === 'matching' && (
                      <MatchingQuestionEditor
                        pairs={activeQuestion.pairs.map((pair) => ({
                          id: String(pair.id),
                          left: pair.left,
                          right: pair.right,
                        }))}
                        shuffle={activeQuestion.shuffle}
                        onChange={(pairs: MatchingEditorPair[]) =>
                          updateQuestion({
                            pairs: pairs.map((pair) => ({
                              id: Number(pair.id),
                              left: pair.left,
                              right: pair.right,
                            })),
                          })
                        }
                        onAdd={addPair}
                        onRemove={(id) => deletePair(Number(id))}
                        onShuffleChange={(shuffle) =>
                          updateQuestion({ shuffle })
                        }
                      />
                    )}

                    {activeQuestion.type === 'sequence' && (
                      <SequenceQuestionEditor
                        items={activeQuestion.sequenceItems.map((item) => ({
                          id: String(item.id),
                          text: item.text,
                        }))}
                        onChange={(items: SequenceEditorItem[]) =>
                          updateQuestion({
                            sequenceItems: items.map((item) => ({
                              id: Number(item.id),
                              text: item.text,
                            })),
                          })
                        }
                        onAdd={addSequenceItem}
                        onRemove={(id) => deleteSequenceItem(Number(id))}
                      />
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

        {/* Этап 3 — Публикация */}
        {step === 3 && (
          <div className="h-full overflow-auto px-5 pb-5 pt-6 md:px-8">
            <div className="mx-auto max-w-278.75">
              <h1 className="mb-1 text-xl font-semibold text-text-main">
                Публикация
              </h1>

              <p className="mb-5 text-xs text-text-muted">
                Выберите статус теста
              </p>

              <div>
                <h2
                  id="test-status-title"
                  className="text-xs font-semibold uppercase tracking-wide text-text-muted"
                >
                  СТАТУС
                </h2>

                <div
                  role="radiogroup"
                  aria-labelledby="test-status-title"
                  className="mt-4 flex flex-col gap-3"
                >
                  {publicationStatusOptions.map((option) => {
                    const isActive = publicationStatus === option.value;
                    const inputId = `publication-status-${option.value}`;

                    return (
                      <label
                        key={option.value}
                        htmlFor={inputId}
                        className="flex w-fit cursor-pointer items-center gap-3 py-1 text-sm"
                      >
                        <input
                          id={inputId}
                          type="radio"
                          name="publication-status"
                          value={option.value}
                          checked={isActive}
                          onChange={() => setPublicationStatus(option.value)}
                          className="h-4 w-4 shrink-0 cursor-pointer accent-accent"
                        />
                        <span
                          className={
                            isActive ? 'text-text-main' : 'text-text-muted'
                          }
                        >
                          {option.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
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
            setSaveError('');
            setCreatedTestId(null);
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
          disabled={
            isSaving || (step === 1 && (!title.trim() || !speciality))
          }
          onClick={() => {
            if (step === 3) {
              if (createdTestId !== null) {
                navigate(`/tests/${createdTestId}`);
              } else {
                void handleFinish();
              }
            } else {
              setShowQuestionBank(false);
              setStep(step + 1);
            }
          }}
          className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {step === 3
            ? createdTestId !== null
              ? 'Открыть созданный тест'
              : isSaving
                ? 'Сохраняем...'
                : 'Завершить'
            : 'Далее →'}
        </button>
      </div>

      {saveError && (
        <div
          role="alert"
          className="fixed bottom-16 left-1/2 z-40 flex w-[min(90%,40rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-xs text-[#FF7B72] shadow-lg"
        >
          <span>{saveError}</span>
          {createdTestId !== null && (
            <button
              type="button"
              onClick={() => navigate(`/tests/${createdTestId}`)}
              className="shrink-0 rounded-md border border-[#F85149]/40 px-2.5 py-1.5 text-[#FF7B72] hover:bg-[#F85149]/10"
            >
              Открыть тест №{createdTestId}
            </button>
          )}
        </div>
      )}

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