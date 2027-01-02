import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { ApiError } from '../api/client';
import {
  addTestToTesting,
  archiveTesting,
  copyTesting,
  deleteTesting,
  getTesting,
  publishTesting,
  regenerateInviteLink,
  removeTestFromTesting,
  reorderTestingTests,
  updateTesting,
  type TestingDetail,
  type TestingSummary,
  type TestingStatus,
} from '../api/testings';
import { getTests, type TestSummary } from '../api/tests';

type Tab = 'Основное' | 'Состав' | 'Проверка' | 'Публикация' | 'Результаты';
const tabs: Tab[] = ['Основное', 'Состав', 'Проверка', 'Публикация', 'Результаты'];

type LoadResult =
  | { id: number; testing: TestingDetail; testLibrary: TestSummary[]; error?: never }
  | { id: number; testing?: never; error: string };

const statusLabels: Record<TestingStatus, string> = {
  draft: 'Черновик',
  published: 'Опубликовано',
  archived: 'В архиве',
  deleted: 'Удалено',
};

const statusClasses: Record<TestingStatus, string> = {
  draft: 'bg-dark-hover text-text-muted',
  published: 'bg-[#12271F] text-[#3FB950]',
  archived: 'bg-dark-hover text-text-muted',
  deleted: 'bg-[#3D2020] text-[#F85149]',
};

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

export const TestingDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const testingId = Number(id);
  const isValidId = Number.isSafeInteger(testingId) && testingId > 0;
  const [loadResult, setLoadResult] = useState<LoadResult | null>(null);
  const [draft, setDraft] = useState<{
    id: number;
    name: string;
    description: string;
    startDate: string;
    endDate: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [isManagingSteps, setIsManagingSteps] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isRegeneratingInvite, setIsRegeneratingInvite] = useState(false);
  const [isInviteCopied, setIsInviteCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('Основное');
  const [actionMessage, setActionMessage] = useState('');
  const [selectedTestId, setSelectedTestId] = useState<number | null>(null);
  const [transitionSourceId, setTransitionSourceId] = useState<number | null>(null);
  const [transitionMinScore, setTransitionMinScore] = useState('0');
  const [transitionMaxScore, setTransitionMaxScore] = useState('');
  const [transitionDrafts, setTransitionDrafts] = useState<
    Record<number, { minScore: string; maxScore: string }>
  >({});
  const [stepTimeLimit, setStepTimeLimit] = useState('0');
  const [stepPassingScore, setStepPassingScore] = useState('0');

  useEffect(() => {
    let isMounted = true;

    if (!isValidId) return () => { isMounted = false; };

    Promise.all([getTesting(testingId), getTests()])
      .then(([testing, testLibrary]) => {
        if (isMounted) setLoadResult({ id: testingId, testing, testLibrary });
      })
      .catch((requestError: unknown) => {
        if (isMounted) {
          setLoadResult({
            id: testingId,
            error: getErrorMessage(
              requestError,
              'Не удалось загрузить тестирование. Проверьте соединение и попробуйте ещё раз.',
            ),
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isValidId, testingId]);

  const currentResult = loadResult?.id === testingId ? loadResult : null;
  const testing = currentResult && 'testing' in currentResult ? currentResult.testing : undefined;
  const testLibrary =
    currentResult && 'testLibrary' in currentResult ? currentResult.testLibrary : [];
  const loadError = currentResult && 'error' in currentResult ? currentResult.error : '';
  const isLoading = isValidId && currentResult === null;
  const name = draft?.id === testingId ? draft.name : testing?.name ?? '';
  const description =
    draft?.id === testingId ? draft.description : testing?.description ?? '';
  const startDate =
    draft?.id === testingId ? draft.startDate : testing?.start_date ?? '';
  const endDate =
    draft?.id === testingId ? draft.endDate : testing?.end_date ?? '';
  const isDirty =
    Boolean(testing) &&
    (name !== testing?.name ||
      description !== (testing?.description ?? '') ||
      startDate !== (testing?.start_date ?? '') ||
      endDate !== (testing?.end_date ?? ''));
  const isDeleted = testing?.status === 'deleted';
  const isBusy = isSaving || isChangingStatus || isDeleting || isCopying || isManagingSteps;
  const steps = testing
    ? [...testing.tests].sort((left, right) => left.order_index - right.order_index)
    : [];
  const availableTests = testLibrary.filter(
    (test) => !steps.some((step) => step.test_id === test.id),
  );
  const defaultTransitionSourceId = steps.find((step) => step.is_entry)?.id ?? null;
  const activeTransitionSourceId = steps.some((step) => step.id === transitionSourceId)
    ? transitionSourceId
    : defaultTransitionSourceId;
  const activeSelectedTestId = availableTests.some((test) => test.id === selectedTestId)
    ? selectedTestId
    : availableTests[0]?.id ?? null;

  const updateLoadedTesting = (updated: TestingSummary) => {
    setLoadResult((current) => {
      if (!current || current.id !== testingId || !current.testing) return current;
      return {
        id: testingId,
        testing: { ...current.testing, ...updated },
        testLibrary: current.testLibrary,
      };
    });
  };

  const replaceLoadedTesting = (updated: TestingDetail) => {
    setLoadResult((current) =>
      current?.id === testingId && current.testing
        ? { ...current, testing: updated }
        : current,
    );
  };

  const handleSave = async () => {
    if (!testing || !name.trim()) return;

    setActionError('');
    setActionMessage('');
    if (startDate && endDate && endDate < startDate) {
      setActionError('Дата окончания не может быть раньше даты начала.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateTesting(testingId, {
        name: name.trim(),
        description,
        start_date: startDate || null,
        end_date: endDate || null,
      });
      updateLoadedTesting(updated);
      setDraft(null);
      setActionMessage('Изменения сохранены.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось сохранить изменения. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerateInvite = async () => {
    setActionError('');
    setActionMessage('');
    setIsRegeneratingInvite(true);
    try {
      updateLoadedTesting(await regenerateInviteLink(testingId));
      setActionMessage('Ссылка обновлена. Старая ссылка больше не работает.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(requestError, 'Не удалось обновить ссылку. Попробуйте ещё раз.'),
      );
    } finally {
      setIsRegeneratingInvite(false);
    }
  };

  const handleCopyInvite = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setIsInviteCopied(true);
      window.setTimeout(() => setIsInviteCopied(false), 1500);
    } catch {
      setActionError('Не удалось скопировать. Выделите ссылку и скопируйте вручную.');
    }
  };

  const handleStatusAction = async (
    action: (id: number) => Promise<TestingSummary>,
    message: string,
  ) => {
    setActionError('');
    setActionMessage('');
    setIsChangingStatus(true);
    try {
      updateLoadedTesting(await action(testingId));
      setDraft(null);
      setActionMessage(message);
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось изменить статус. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsChangingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!testing || isDeleted || !window.confirm('Удалить это тестирование? Оно будет помечено как удалённое.')) {
      return;
    }

    setActionError('');
    setIsDeleting(true);
    try {
      await deleteTesting(testingId);
      navigate('/testing');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось удалить тестирование. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopy = async () => {
    if (!testing) return;
    setActionError('');
    setIsCopying(true);
    try {
      const copy = await copyTesting(testingId);
      navigate(`/testing/${copy.id}`);
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось скопировать тестирование. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsCopying(false);
    }
  };

  const handleAddStep = async () => {
    if (!testing || activeSelectedTestId === null || activeTransitionSourceId === null) return;

    const minScore = Number(transitionMinScore);
    const maxScore = transitionMaxScore.trim() ? Number(transitionMaxScore) : null;
    const timeLimit = Number(stepTimeLimit);
    const passingScore = Number(stepPassingScore);
    if (
      !Number.isFinite(minScore) ||
      minScore < 0 ||
      (maxScore !== null && (!Number.isFinite(maxScore) || maxScore <= minScore))
    ) {
      setActionError('Укажите корректный диапазон баллов: максимум должен быть больше минимума.');
      return;
    }
    if (
      !Number.isSafeInteger(timeLimit) ||
      timeLimit < 0 ||
      !Number.isSafeInteger(passingScore) ||
      passingScore < 0
    ) {
      setActionError('Лимит времени и проходной балл должны быть целыми неотрицательными числами.');
      return;
    }

    setActionError('');
    setActionMessage('');
    setIsManagingSteps(true);
    try {
      const updated = await addTestToTesting(testingId, {
        test_id: activeSelectedTestId,
        time_limit_test: timeLimit,
        passing_score: passingScore,
        incoming_transitions: [
          {
            from_testing_test_id: activeTransitionSourceId,
            min_score: minScore,
            max_score: maxScore,
          },
        ],
      });
      replaceLoadedTesting(updated);
      setSelectedTestId(null);
      setTransitionMaxScore('');
      setActionMessage('Тест добавлен в состав тестирования.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось добавить тест. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsManagingSteps(false);
    }
  };

  const handleRemoveStep = async (stepId: number) => {
    if (
      !testing ||
      steps.find((step) => step.id === stepId)?.is_entry ||
      !window.confirm('Удалить этот шаг? Связанные с ним переходы также будут удалены.')
    ) {
      return;
    }

    setActionError('');
    setActionMessage('');
    setIsManagingSteps(true);
    try {
      await removeTestFromTesting(testingId, stepId);
      const remainingSteps = steps.filter((step) => step.id !== stepId);
      const remainingTransitionRecords = testing.transitions
        .filter(
          (transition) =>
            transition.from_testing_test_id !== stepId &&
            transition.to_testing_test_id !== stepId,
        );
      const remainingTransitions = remainingTransitionRecords.map(
        ({ from_testing_test_id, to_testing_test_id, min_score, max_score }) => ({
          from_testing_test_id,
          to_testing_test_id,
          min_score,
          max_score,
        }),
      );
      try {
        const updated = await reorderTestingTests(testingId, {
          items: remainingSteps.map((step, index) => ({
            testing_test_id: step.id,
            order_index: index + 1,
            is_entry: step.is_entry,
          })),
          transitions: remainingTransitions,
        });
        replaceLoadedTesting(updated);
        setActionMessage('Шаг удалён из тестирования.');
      } catch (requestError) {
        replaceLoadedTesting({
          ...testing,
          tests: remainingSteps.map((step, index) => ({ ...step, order_index: index + 1 })),
          transitions: remainingTransitionRecords,
        });
        setActionError(
          `Шаг удалён, но порядок оставшихся шагов не обновлён. ${getErrorMessage(
            requestError,
            'Попробуйте упорядочить шаги ещё раз.',
          )}`,
        );
      }
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось удалить шаг. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsManagingSteps(false);
    }
  };

  const handleMoveStep = async (stepId: number, direction: -1 | 1) => {
    if (!testing) return;
    const currentIndex = steps.findIndex((step) => step.id === stepId);
    const nextIndex = currentIndex + direction;
    if (
      currentIndex < 1 ||
      nextIndex < 1 ||
      nextIndex >= steps.length ||
      isManagingSteps
    ) {
      return;
    }

    const reorderedSteps = [...steps];
    [reorderedSteps[currentIndex], reorderedSteps[nextIndex]] = [
      reorderedSteps[nextIndex],
      reorderedSteps[currentIndex],
    ];

    setActionError('');
    setActionMessage('');
    setIsManagingSteps(true);
    try {
      const updated = await reorderTestingTests(testingId, {
        items: reorderedSteps.map((step, index) => ({
          testing_test_id: step.id,
          order_index: index + 1,
          is_entry: step.is_entry,
        })),
        transitions: testing.transitions.map(
          ({ from_testing_test_id, to_testing_test_id, min_score, max_score }) => ({
            from_testing_test_id,
            to_testing_test_id,
            min_score,
            max_score,
          }),
        ),
      });
      replaceLoadedTesting(updated);
      setActionMessage('Порядок шагов обновлён.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось изменить порядок шагов. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsManagingSteps(false);
    }
  };

  const handleSaveTransition = async (transitionId: number) => {
    if (!testing) return;
    const draftValues = transitionDrafts[transitionId];
    const transition = testing.transitions.find((item) => item.id === transitionId);
    if (!draftValues || !transition) return;

    const minScore = Number(draftValues.minScore);
    const maxScore = draftValues.maxScore.trim() ? Number(draftValues.maxScore) : null;
    if (
      !Number.isFinite(minScore) ||
      minScore < 0 ||
      (maxScore !== null && (!Number.isFinite(maxScore) || maxScore <= minScore))
    ) {
      setActionError('Укажите корректный диапазон баллов: максимум должен быть больше минимума.');
      return;
    }

    const transitions = testing.transitions.map((item) => ({
      from_testing_test_id: item.from_testing_test_id,
      to_testing_test_id: item.to_testing_test_id,
      min_score: item.id === transitionId ? minScore : item.min_score,
      max_score: item.id === transitionId ? maxScore : item.max_score,
    }));

    setActionError('');
    setActionMessage('');
    setIsManagingSteps(true);
    try {
      const updated = await reorderTestingTests(testingId, {
        items: steps.map((step) => ({
          testing_test_id: step.id,
          order_index: step.order_index,
          is_entry: step.is_entry,
        })),
        transitions,
      });
      replaceLoadedTesting(updated);
      setTransitionDrafts((current) => {
        const next = { ...current };
        delete next[transitionId];
        return next;
      });
      setActionMessage('Условие перехода обновлено.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось сохранить условие перехода. Проверьте диапазоны баллов.',
        ),
      );
    } finally {
      setIsManagingSteps(false);
    }
  };

  const handleDeleteTransition = async (transitionId: number) => {
    if (!testing || !window.confirm('Удалить это условие перехода?')) return;

    setActionError('');
    setActionMessage('');
    setIsManagingSteps(true);
    try {
      const updated = await reorderTestingTests(testingId, {
        items: steps.map((step) => ({
          testing_test_id: step.id,
          order_index: step.order_index,
          is_entry: step.is_entry,
        })),
        transitions: testing.transitions
          .filter((transition) => transition.id !== transitionId)
          .map(({ from_testing_test_id, to_testing_test_id, min_score, max_score }) => ({
            from_testing_test_id,
            to_testing_test_id,
            min_score,
            max_score,
          })),
      });
      replaceLoadedTesting(updated);
      setTransitionDrafts((current) => {
        const next = { ...current };
        delete next[transitionId];
        return next;
      });
      setActionMessage('Условие перехода удалено.');
    } catch (requestError) {
      setActionError(
        getErrorMessage(
          requestError,
          'Не удалось удалить условие перехода. Проверьте соединение и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsManagingSteps(false);
    }
  };

  if (!isValidId) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-dark-bg text-text-main">
        Некорректный идентификатор тестирования.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-dark-bg text-sm text-text-muted">
        Загружаем тестирование...
      </div>
    );
  }

  if (loadError || !testing) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-dark-bg text-text-main">
        <p role="alert" className="text-sm">{loadError || 'Тестирование не найдено.'}</p>
        <button
          type="button"
          onClick={() => navigate('/testing')}
          className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover"
        >
          К тестированиям
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-dark-bg text-text-main">

      {/*заголовок*/}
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
            onClick={() => navigate('/testing')}
            className="shrink-0 text-[#6E7681] hover:text-text-main"
          >
            Тестирования
          </button>

          <span className="text-[#484F58]">›</span>

          <span className="truncate text-[#C9D1D9]">{testing.name}</span>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-text-main md:text-2xl">{testing.name}</h1>
              <span
                className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${
                  testing.status === 'published' ? 'bg-[#0D2818] text-[#3FB950]' : statusClasses[testing.status]
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${testing.status === 'published' ? 'bg-[#3FB950]' : 'bg-current'}`} />
                {statusLabels[testing.status]}
              </span>
            </div>

            <p className="mt-1.5 text-xs text-text-muted">
              Тестирование #{testing.id} · шагов в кампании: {steps.length}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={isBusy}
              className="rounded-lg border border-dark-border px-3 py-2 text-sm hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isCopying ? 'Копируем...' : 'Копировать'}
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={isDeleted || isBusy}
              className="rounded-lg border border-[#F85149]/50 px-3 py-2 text-sm text-[#FF7B72] hover:bg-[#F85149]/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isDeleting ? 'Удаляем...' : 'Удалить'}
            </button>
          </div>
        </div>
      </div>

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
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 pb-3 pt-3 md:px-7 md:pt-4">
        <div className="mx-auto flex w-full max-w-375 flex-col gap-3">

          {actionError && (
            <p role="alert" className="rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72]">
              {actionError}
            </p>
          )}
          {actionMessage && (
            <p role="status" className="rounded-lg border border-[#3FB950]/30 bg-[#12271F] p-3 text-sm text-[#3FB950]">
              {actionMessage}
            </p>
          )}

          {activeTab === 'Основное' && (
            <div className="flex flex-col gap-3">
          <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <h2 className="mb-4 text-sm font-semibold">Основная информация</h2>
            <div className="mb-4">
              <label htmlFor="testing-name" className="mb-1.5 block text-sm text-text-muted">
                Название *
              </label>
              <input
                id="testing-name"
                required
                maxLength={255}
                value={name}
                disabled={isDeleted || isBusy}
                onChange={(event) =>
                  setDraft({
                    id: testingId,
                    name: event.target.value,
                    description,
                    startDate,
                    endDate,
                  })
                }
                className="w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="testing-description" className="mb-1.5 block text-sm text-text-muted">
                Описание
              </label>
              <textarea
                id="testing-description"
                rows={4}
                value={description}
                disabled={isDeleted || isBusy}
                onChange={(event) =>
                  setDraft({
                    id: testingId,
                    name,
                    description: event.target.value,
                    startDate,
                    endDate,
                  })
                }
                className="w-full resize-y rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent disabled:opacity-50"
              />
            </div>
            <div className="mt-4">
              <label htmlFor="testing-start-date" className="mb-1.5 block text-sm text-text-muted">
                Дата начала доступа
              </label>
              <input
                id="testing-start-date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                disabled={isDeleted || isBusy}
                onChange={(event) =>
                  setDraft({
                    id: testingId,
                    name,
                    description,
                    startDate: event.target.value,
                    endDate,
                  })
                }
                className="w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent disabled:opacity-50"
              />
            </div>
            <div className="mt-4">
              <label htmlFor="testing-end-date" className="mb-1.5 block text-sm text-text-muted">
                Дата окончания доступа
              </label>
              <input
                id="testing-end-date"
                type="date"
                value={endDate}
                min={startDate || undefined}
                disabled={isDeleted || isBusy}
                onChange={(event) =>
                  setDraft({
                    id: testingId,
                    name,
                    description,
                    startDate,
                    endDate: event.target.value,
                  })
                }
                className="w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent disabled:opacity-50"
              />
              <p className="mt-1.5 text-xs text-text-muted">
                Оставьте даты пустыми, чтобы не ограничивать доступ. Кампания появится в «Требует внимания» за 3 дня до окончания.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || !name.trim() || isDeleted || isBusy}
              className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? 'Сохраняем...' : 'Сохранить'}
            </button>
          </section>

            </div>
          )}

          {activeTab === 'Состав' && (
            <div className="flex flex-col gap-3">
          <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <h2 className="mb-3 text-sm font-semibold">Состав и переходы</h2>
            {steps.length > 0 ? (
              <ol className="mb-5 flex flex-col gap-2">
                {steps.map((step, index) => {
                  const outgoing = testing.transitions.filter(
                    (transition) => transition.from_testing_test_id === step.id,
                  );
                  return (
                    <li
                      key={step.id}
                      className="rounded-lg border border-dark-border bg-input-bg p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">
                            Шаг {step.order_index} · {testLibrary.find((test) => test.id === step.test_id)?.title ?? `тест #${step.test_id}`}
                            {step.is_entry && <span className="ml-2 text-accent">Стартовый</span>}
                          </p>
                          <p className="mt-1 text-xs text-text-muted">
                            Лимит: {step.time_limit_test || 'без лимита'} мин · проходной балл: {step.passing_score}
                          </p>
                          {outgoing.length > 0 && (
                            <ul className="mt-3 flex flex-col gap-2">
                              {outgoing.map((transition) => {
                                const target = steps.find(
                                  (item) => item.id === transition.to_testing_test_id,
                                );
                                const range = transitionDrafts[transition.id] ?? {
                                  minScore: String(transition.min_score),
                                  maxScore:
                                    transition.max_score === null
                                      ? ''
                                      : String(transition.max_score),
                                };
                                return (
                                  <li
                                    key={transition.id}
                                    className="rounded border border-dark-border p-2"
                                  >
                                    <p className="mb-2 text-xs text-text-muted">
                                      Переход на шаг {target?.order_index ?? '?'}
                                    </p>
                                    <div className="flex flex-wrap items-end gap-2">
                                      <label className="text-[11px] text-text-muted">
                                        От, включительно
                                        <input
                                          type="number"
                                          min="0"
                                          step="any"
                                          value={range.minScore}
                                          onChange={(event) =>
                                            setTransitionDrafts((current) => ({
                                              ...current,
                                              [transition.id]: {
                                                ...range,
                                                minScore: event.target.value,
                                              },
                                            }))
                                          }
                                          disabled={isBusy || isDeleted}
                                          className="mt-1 block w-28 rounded border border-dark-border bg-dark-bg px-2 py-1 text-xs text-text-main"
                                        />
                                      </label>
                                      <label className="text-[11px] text-text-muted">
                                        До, не включая
                                        <input
                                          type="number"
                                          min="0"
                                          step="any"
                                          value={range.maxScore}
                                          onChange={(event) =>
                                            setTransitionDrafts((current) => ({
                                              ...current,
                                              [transition.id]: {
                                                ...range,
                                                maxScore: event.target.value,
                                              },
                                            }))
                                          }
                                          disabled={isBusy || isDeleted}
                                          placeholder="∞"
                                          className="mt-1 block w-28 rounded border border-dark-border bg-dark-bg px-2 py-1 text-xs text-text-main"
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveTransition(transition.id)}
                                        disabled={
                                          isBusy ||
                                          isDeleted ||
                                          transitionDrafts[transition.id] === undefined
                                        }
                                        className="rounded border border-dark-border px-2 py-1 text-xs hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        Сохранить
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteTransition(transition.id)}
                                        disabled={isBusy || isDeleted}
                                        className="rounded border border-[#F85149]/40 px-2 py-1 text-xs text-[#FF7B72] hover:bg-[#F85149]/10 disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        Удалить переход
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                        {!step.is_entry && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleMoveStep(step.id, -1)}
                              disabled={index <= 1 || isBusy || isDeleted}
                              aria-label={`Переместить шаг ${step.order_index} выше`}
                              className="rounded border border-dark-border px-2 py-1 text-xs hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleMoveStep(step.id, 1)}
                              disabled={index === steps.length - 1 || isBusy || isDeleted}
                              aria-label={`Переместить шаг ${step.order_index} ниже`}
                              className="rounded border border-dark-border px-2 py-1 text-xs hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemoveStep(step.id)}
                              disabled={isBusy || isDeleted}
                              className="rounded border border-[#F85149]/40 px-2 py-1 text-xs text-[#FF7B72] hover:bg-[#F85149]/10 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Удалить шаг
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mb-5 text-sm text-text-muted">В тестировании пока нет тестов.</p>
            )}

            <fieldset disabled={isBusy || isDeleted || availableTests.length === 0} className="border-t border-dark-border pt-4">
              <legend className="mb-3 text-sm font-medium">Добавить шаг</legend>
              {availableTests.length === 0 ? (
                <p className="text-sm text-text-muted">Нет тестов, которые ещё не добавлены.</p>
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-xs text-text-muted">
                      Тест
                      <select
                        value={activeSelectedTestId ?? ''}
                        onChange={(event) => setSelectedTestId(Number(event.target.value))}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      >
                        {availableTests.map((test) => (
                          <option key={test.id} value={test.id}>{test.title}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs text-text-muted">
                      Переход из шага
                      <select
                        value={activeTransitionSourceId ?? ''}
                        onChange={(event) => setTransitionSourceId(Number(event.target.value))}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      >
                        {steps.map((step) => (
                          <option key={step.id} value={step.id}>
                            Шаг {step.order_index} · тест #{step.test_id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs text-text-muted">
                      Лимит времени, мин
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={stepTimeLimit}
                        onChange={(event) => setStepTimeLimit(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      />
                    </label>
                    <label className="text-xs text-text-muted">
                      Проходной балл
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={stepPassingScore}
                        onChange={(event) => setStepPassingScore(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      />
                    </label>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                    <label className="text-xs text-text-muted">
                      Минимум баллов для перехода
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={transitionMinScore}
                        onChange={(event) => setTransitionMinScore(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      />
                    </label>
                    <label className="text-xs text-text-muted">
                      Максимум, не включая (пусто — без ограничения)
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={transitionMaxScore}
                        onChange={(event) => setTransitionMaxScore(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleAddStep()}
                      disabled={activeSelectedTestId === null || activeTransitionSourceId === null}
                      className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Добавить тест
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-text-muted">
                    Диапазон перехода задаётся как [минимум, максимум). Пересечения диапазонов для одного шага backend отклонит.
                  </p>
                </>
              )}
            </fieldset>
          </section>

            </div>
          )}

          {activeTab === 'Проверка' && (
            <div className="flex flex-col gap-3">
              <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
                <h2 className="mb-3 text-sm font-semibold">Проверка перед публикацией</h2>

                <ul className="flex flex-col gap-2">
                  {[
                    { label: 'Название кампании заполнено', done: name.trim().length > 0 },
                    { label: 'В составе есть хотя бы один тест', done: steps.length > 0 },
                    { label: 'Назначен стартовый тест', done: steps.some((step) => step.is_entry) },
                    {
                      label: 'Переходы настроены для всех шагов, кроме последнего',
                      done: steps.length <= 1 || steps.slice(0, -1).every((step) =>
                        testing.transitions.some((transition) => transition.from_testing_test_id === step.id),
                      ),
                    },
                    { label: 'Ссылка для студентов сгенерирована', done: Boolean(testing.invite_url) },
                  ].map((check) => (
                    <li key={check.label} className="flex items-center gap-2 text-sm">
                      <span className={check.done ? 'text-[#3FB950]' : 'text-[#D29922]'}>
                        {check.done ? '✓' : '!'}
                      </span>
                      <span className={check.done ? 'text-text-main' : 'text-text-muted'}>
                        {check.label}
                      </span>
                    </li>
                  ))}
                </ul>

                <p className="mt-4 text-xs text-text-muted">
                  Порог прохождения и лимит времени задаются для каждого шага на вкладке «Состав».
                </p>
              </section>

              <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
                <h2 className="mb-3 text-sm font-semibold">Пороги по шагам</h2>
                {steps.length === 0 ? (
                  <p className="text-sm text-text-muted">В кампании пока нет шагов.</p>
                ) : (
                  <ul className="flex flex-col gap-2 text-sm">
                    {steps.map((step) => (
                      <li key={step.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dark-border bg-input-bg px-3 py-2">
                        <span className="text-text-main">
                          Шаг {step.order_index} · {testLibrary.find((test) => test.id === step.test_id)?.title ?? `тест #${step.test_id}`}
                        </span>
                        <span className="text-xs text-text-muted">
                          порог {step.passing_score} б · лимит {step.time_limit_test || 'без лимита'} мин
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {activeTab === 'Результаты' && (
            <div className="flex flex-col gap-3">
              <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
                <h2 className="mb-3 text-sm font-semibold">Результаты тестирования</h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { label: 'Шагов в кампании', value: String(steps.length) },
                    { label: 'Статус', value: statusLabels[testing.status] },
                    { label: 'Прошли', value: 'нет данных от API' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-md border border-dark-border bg-dark-bg p-3">
                      <p className="text-xs text-text-muted">{item.label}</p>
                      <p className="mt-1 text-sm font-medium">{item.value}</p>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-xs text-text-muted">
                  Список прохождений кампании появится, когда backend отдаст ручку результатов по тестированию.
                </p>
              </section>
            </div>
          )}

          {activeTab === 'Публикация' && (
            <div className="flex flex-col gap-3">
          <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <h2 className="mb-3 text-sm font-semibold">Ссылка для студентов</h2>
            {testing.invite_url ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-dark-border bg-input-bg px-3">
                    <a
                      href={testing.invite_url}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-sm text-accent hover:underline"
                    >
                      {testing.invite_url}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite(testing.invite_url ?? '')}
                    className="h-9 rounded-lg border border-dark-border px-3 text-xs hover:bg-dark-hover"
                  >
                    {isInviteCopied ? 'Скопировано' : 'Копировать'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRegenerateInvite()}
                    disabled={isDeleted || isBusy || isRegeneratingInvite}
                    className="h-9 rounded-lg border border-dark-border px-3 text-xs hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRegeneratingInvite ? 'Обновляем...' : 'Новая ссылка'}
                  </button>
                </div>
                <p className="mt-3 text-xs text-text-muted">
                  Откройте ссылку в другом браузере или режиме инкогнито, войдите под студентом и проверьте прохождение.
                </p>
              </>
            ) : (
              <p className="text-sm text-text-muted">
                Ссылка появится после публикации тестирования.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <h2 className="mb-3 text-sm font-semibold">Действия со статусом</h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleStatusAction(publishTesting, 'Тестирование опубликовано.')}
                disabled={isDeleted || testing.status === 'published' || isBusy}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isChangingStatus ? 'Обновляем...' : 'Опубликовать'}
              </button>
              <button
                type="button"
                onClick={() => void handleStatusAction(archiveTesting, 'Тестирование отправлено в архив.')}
                disabled={isDeleted || testing.status === 'archived' || isBusy}
                className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                В архив
              </button>
            </div>
            <p className="mt-3 text-xs text-text-muted">
              Публикация проверяет, что в тестах есть вопросы и переходы настроены корректно.
            </p>
          </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
