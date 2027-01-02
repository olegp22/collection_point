import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy } from 'lucide-react';

import { ApiError } from '../api/client';
import {
  archiveTesting,
  createTesting,
  publishTesting,
} from '../api/testings';
import { getTests, type TestSummary } from '../api/tests';
import { getAccessDateInputValue } from '../dateUtils';
// import { mockSpecialities } from '../data/specialities';

type Step = 1 | 2 | 3 | 4;
type AdditionalTest = { id: number; threshold: string; hasDeadline: boolean; days: number; message: string; };
type ModalMode = 'add' | 'edit' | null;
type LibraryTest = TestSummary & {
  questionsCount?: number;
  subtitle?: string;
  usedIn?: number | null;
};

const DEFAULT_MESSAGE = 'Пройдите дополнительный тест, чтобы продолжить отбор.';
const publicationStatusOptions = [
  { value: 'draft', label: 'Черновик' },
  { value: 'published', label: 'Опубликовано' },
  { value: 'archived', label: 'Архив' },
] as const;

//локальные компоненты
const Label = ({ children, required }: { children: ReactNode, required?: boolean }) => (
  <label className="mb-1.5 block text-xs font-medium text-text-muted">
    {children} {required && <span className="text-[#F85149]">*</span>}
  </label>
);

const Input = ({ label, wrapperClass = '', required, ...props }: any) => (
  <div className={wrapperClass}>
    {label && <Label required={required}>{label}</Label>}
    <input {...props} required={required} className={`h-9 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent ${props.className || ''}`} />
  </div>
);

const Textarea = ({ label, wrapperClass = '', ...props }: any) => (
  <div className={wrapperClass}>
    {label && <Label>{label}</Label>}
    <textarea {...props} className={`w-full resize-y rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent ${props.className || ''}`} />
  </div>
);

const Section = ({ title, children, className = '' }: any) => (
  <section className={`rounded-lg border border-dark-border bg-dark-panel p-4 md:p-5 ${className}`}>
    {title && <h2 className="mb-4 text-sm font-semibold text-text-main">{title}</h2>}
    {children}
  </section>
);

const NavButtons = ({
  onBack,
  onNext,
  onDraft,
  disableNext,
  disableDraft = false,
  isBusy = false,
  nextLabel = 'Далее →',
}: any) => (
  <div className="mt-7 flex items-center justify-between">
    <button
      type="button"
      onClick={onBack}
      className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
    >
      ← Назад
    </button>
    <div className="flex items-center gap-2">
      {onDraft && (
        <button
          type="button"
          onClick={onDraft}
          disabled={disableDraft || isBusy}
          className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
        >
          Черновик
        </button>
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={disableNext || isBusy}
        className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {nextLabel}
      </button>
    </div>
  </div>
);

//модальное окно
const AdditionalTestModal = ({ mode, onClose, onSave, onDelete, libraryData, primaryTestId, addedTests, modalState, setModalState }: any) => {
  if (mode === null) return null;
  
  const modalTest = libraryData.find((t: any) => t.id === modalState.editingId);
  const modalTitle = mode === 'edit' ? 'Настройка доп. теста' : 'Добавить дополнительный тест';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="additional-test-modal-title" className="my-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-dark-border bg-dark-panel shadow-2xl">
        <div className="flex shrink-0 items-start justify-between border-b border-dark-border px-5 py-4">
          <div>
            <h2 id="additional-test-modal-title" className="text-base font-semibold text-text-main">{modalTitle}</h2>
            <p className="mt-1 text-xs text-text-muted">{mode === 'add' ? 'Набор аналитиков - весна 2025' : modalTest?.title ?? ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Закрыть окно" className="flex h-8 w-8 items-center justify-center rounded-lg text-xl text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main">×</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {mode === 'add' && (
            <section className="mb-5">
              <h3 className="mb-3 text-sm font-semibold text-text-main">Тест из библиотеки</h3>
              <div className="flex flex-col gap-2">
                {libraryData.map((test: any) => {
                  const isSelected = modalState.selectedTestId === test.id;
                  const isAlreadyAdded = addedTests.some((item: any) => item.id === test.id);
                  const isPrimary = primaryTestId === test.id;
                  const isDisabled = isAlreadyAdded || isPrimary;
                  return (
                    <button key={test.id} type="button" disabled={isDisabled} onClick={() => setModalState({ ...modalState, selectedTestId: test.id })}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${isSelected ? 'border-accent bg-[#1C2D41]' : 'border-dark-border bg-input-bg hover:border-[#484F58]'} disabled:cursor-not-allowed disabled:opacity-40`}>
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${isSelected ? 'border-accent' : 'border-[#6E7681]'}`}>
                          {isSelected && <div className="h-2.5 w-2.5 rounded-full bg-accent" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-text-main">{test.title}</p>
                          <p className="mt-1 text-xs text-text-muted">{test.questionsCount ?? '—'} вопросов</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-text-muted">{isPrimary ? 'Основной тест' : isAlreadyAdded ? 'Уже добавлен' : test.usedIn === undefined ? 'использование неизвестно' : test.usedIn === null ? 'не используется' : `используется: ${test.usedIn}`}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="mb-5">
            <h3 className="mb-3 text-sm font-semibold text-text-main">Условие перехода</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm text-text-main">
              <span>Открыть, если баллы основного</span>
              <span className="text-text-muted">&lt;</span>
              <input type="number" min="0" max="100" value={modalState.threshold} onChange={(e) => setModalState({ ...modalState, threshold: e.target.value })} placeholder="70" className="h-9 w-20 rounded-lg border border-dark-border bg-input-bg px-3 text-center text-sm text-text-main outline-none focus:border-accent" />
            </div>
            <p className="mt-2 text-xs leading-5 text-text-muted">
              {mode === 'add' ? 'Если оставить пустым — условие будет "меньше проходного балла (70)".' : 'Текущий проходной балл кампании: 70. Если кандидат наберёт 60 баллов из 70, но больше 50, дополнительный тест ему не откроется.'}
            </p>
          </section>

          <section className="mb-5">
            <h3 className="mb-3 text-sm font-semibold text-text-main">Срок доступности</h3>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-text-main">
                <input type="checkbox" checked={modalState.hasDeadline} onChange={(e) => setModalState({ ...modalState, hasDeadline: e.target.checked })} className="h-4 w-4 accent-accent" />
                Ограничить срок прохождения
              </label>
              {modalState.hasDeadline && (
                <div className="flex items-center gap-2">
                  <input type="number" min="1" value={modalState.days} onChange={(e) => setModalState({ ...modalState, days: Math.max(1, Number(e.target.value)) })} className="h-9 w-20 rounded-lg border border-dark-border bg-input-bg px-3 text-center text-sm text-text-main outline-none focus:border-accent" />
                  <span className="text-sm text-text-muted">дня</span>
                </div>
              )}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-text-main">Сообщение студенту</h3>
            <Textarea value={modalState.message} onChange={(e: any) => setModalState({ ...modalState, message: e.target.value })} rows={3} />
          </section>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-dark-border px-5 py-4">
          {mode === 'add' ? (
            <span className="text-xs text-text-muted">из библиотеки, не копия</span>
          ) : (
            <button type="button" onClick={() => onDelete(modalState.editingId)} className="text-xs font-medium text-[#F85149] transition-colors hover:text-[#FF7B72]">Удалить</button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-lg border border-dark-border bg-dark-panel px-4 text-xs text-text-main transition-colors hover:bg-dark-hover">Отмена</button>
            <button
              type="button"
              disabled={mode === 'add' && (modalState.selectedTestId === null || modalState.selectedTestId === primaryTestId || addedTests.some((t: any) => t.id === modalState.selectedTestId))}
              onClick={onSave}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {mode === 'add' ? 'Добавить' : 'Сохранить'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

//основной компонент
export const CreateTesting = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [search, setSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [libraryData, setLibraryData] = useState<LibraryTest[]>([]);
  const [isLoadingTests, setIsLoadingTests] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [createdTestingId, setCreatedTestingId] = useState<number | null>(null);

  const [campaignName, setCampaignName] = useState('');
  // const [speciality, setSpeciality] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(() => getAccessDateInputValue());
  const [endDate, setEndDate] = useState(() => getAccessDateInputValue(30));
  const [afterMessage, setAfterMessage] = useState('Спасибо за прохождение! Ждём на стажировке.');

  const [selectedTest, setSelectedTest] = useState<number | null>(null);
  const [additionalTests, setAdditionalTests] = useState<AdditionalTest[]>([]);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [modalState, setModalState] = useState({
    editingId: null as number | null, selectedTestId: null as number | null,
    threshold: '50', hasDeadline: true, days: 3, message: DEFAULT_MESSAGE
  });

  const [isActiveByLink, setIsActiveByLink] = useState(true);
  const [isDateRestricted, setIsDateRestricted] = useState(true);
  const [publicationStatus, setPublicationStatus] = useState<'draft' | 'published' | 'archived'>('published');

  const testLink = `${window.location.origin}/aB3xK9`;
  const resultsLink = `${window.location.origin}/aB3xK9`;

  useEffect(() => {
    let isMounted = true;

    getTests()
      .then((tests) => {
        if (!isMounted) return;
        const availableTests = tests.map((test) => ({
          ...test,
          subtitle: test.description ?? '',
        }));
        setLibraryData(availableTests);
        setSelectedTest(availableTests[0]?.id ?? null);
        setModalState((current) => ({
          ...current,
          selectedTestId: availableTests[1]?.id ?? availableTests[0]?.id ?? null,
        }));
      })
      .catch((requestError: unknown) => {
        if (!isMounted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить список тестов. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted) setIsLoadingTests(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const specialties = [...new Set(
    libraryData
      .map((test) => test.specialty)
      .filter((specialty): specialty is string => Boolean(specialty)),
  )];

  const copyLink = async (link: string) => {
    try { await navigator.clipboard.writeText(link); } catch {}
  };

  const filteredTests = useMemo(() => {
    const value = search.toLowerCase().trim();
    return libraryData.filter((test) => {
      const matchesSearch =
        test.title.toLowerCase().includes(value) ||
        (test.description ?? '').toLowerCase().includes(value);
      const matchesSpecialty = !specialtyFilter || test.specialty === specialtyFilter;
      return matchesSearch && matchesSpecialty;
    });
  }, [libraryData, search, specialtyFilter]);
  const primaryTestDetails = libraryData.find((test) => test.id === selectedTest);

  const getDefaultAdditionalTestId = () =>
    libraryData.find(
      (test) =>
        test.id !== selectedTest &&
        !additionalTests.some((additionalTest) => additionalTest.id === test.id),
    )?.id ?? null;

  const openAddModal = () => {
    setModalState({ editingId: null, selectedTestId: getDefaultAdditionalTestId(), threshold: '50', hasDeadline: true, days: 3, message: DEFAULT_MESSAGE });
    setModalMode('add');
  };

  const openEditModal = (test: AdditionalTest) => {
    setModalState({ editingId: test.id, selectedTestId: test.id, threshold: test.threshold, hasDeadline: test.hasDeadline, days: test.days, message: test.message });
    setModalMode('edit');
  };

  const closeModal = () => { setModalMode(null); setModalState(prev => ({ ...prev, editingId: null })); };

  const addAdditionalTest = () => {
    if (modalState.selectedTestId === null || additionalTests.some(t => t.id === modalState.selectedTestId) || modalState.selectedTestId === selectedTest) return;
    setAdditionalTests(prev => [...prev, { id: modalState.selectedTestId!, threshold: modalState.threshold, hasDeadline: modalState.hasDeadline, days: modalState.days, message: modalState.message }]);
    closeModal();
  };

  const saveAdditionalTest = () => {
    if (modalState.editingId === null) return;
    setAdditionalTests(prev => prev.map(t => t.id === modalState.editingId ? { ...t, threshold: modalState.threshold, hasDeadline: modalState.hasDeadline, days: modalState.days, message: modalState.message } : t));
    closeModal();
  };

  const deleteAdditionalTest = (id: number) => {
    setAdditionalTests(prev => prev.filter(t => t.id !== id));
    closeModal();
  };

  const handleSaveTesting = async (targetStatus: 'draft' | 'published' | 'archived') => {
    if (createdTestingId !== null) {
      navigate(`/testing/${createdTestingId}`);
      return;
    }

    if (selectedTest === null) {
      setError('Сначала выберите основной тест.');
      return;
    }

    if (
      isDateRestricted &&
      (!startDate || !endDate || endDate < startDate)
    ) {
      setError('Укажите корректный период доступа к тестированию.');
      return;
    }

    if (additionalTests.length > 1) {
      setError('API поддерживает непересекающиеся диапазоны переходов. Оставьте один дополнительный тест для сохранения этой формы.');
      return;
    }

    const additionalTest = additionalTests[0];
    const threshold = additionalTest
      ? Number(additionalTest.threshold.trim() || '70')
      : null;
    if (threshold !== null && (!Number.isFinite(threshold) || threshold <= 0)) {
      setError('Укажите для дополнительного теста корректный порог больше нуля.');
      return;
    }

    setError('');
    setIsSaving(true);
    let createdId: number | null = null;
    try {
      const created = await createTesting({
        name: campaignName.trim(),
        description: description.trim() || null,
        start_date: isDateRestricted ? startDate : null,
        end_date: isDateRestricted ? endDate : null,
        tests: [
          {
            test_id: selectedTest,
            is_entry: true,
            order_index: 1,
            time_limit_test: 0,
            passing_score: 0,
          },
          ...(additionalTest
            ? [{
                test_id: additionalTest.id,
                is_entry: false,
                order_index: 2,
                time_limit_test: 0,
                passing_score: 0,
              }]
            : []),
        ],
        transitions: additionalTest && threshold !== null
          ? [{ from_index: 0, to_index: 1, min_score: 0, max_score: threshold }]
          : [],
      });
      createdId = created.id;
      setCreatedTestingId(created.id);

      if (targetStatus === 'published') {
        await publishTesting(created.id);
      } else if (targetStatus === 'archived') {
        await archiveTesting(created.id);
      }

      navigate(`/testing/${created.id}`);
    } catch (requestError) {
      const detail =
        requestError instanceof ApiError
          ? requestError.message
          : 'Проверьте соединение и попробуйте ещё раз.';
      setError(
        createdId === null
          ? `Не удалось создать тестирование. ${detail}`
          : `Тестирование #${createdId} создано как черновик, но не удалось изменить его статус. ${detail}`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  const saveDraft = () => void handleSaveTesting('draft');
  const finishTesting = () => void handleSaveTesting(publicationStatus);

  const stepsList = [{ n: 1, l: 'Основное' }, { n: 2, l: 'Основной тест' }, { n: 3, l: 'Доп. тесты' }, { n: 4, l: 'Публикация' }];

  return (
    <div className="flex h-full min-h-0 flex-col bg-dark-bg">
      {/*хлебные крошки (исправлено, невидимые символы удалены)*/}
      <div className="flex h-15 shrink-0 items-center border-b border-dark-hover px-6 md:px-8">
        <div className="flex items-center gap-2.5 text-2xl">
          <span className="text-[#6E7681]">testcore</span>
          <span className="text-[#484F58]">›</span>

          <button
            type="button"
            onClick={() => navigate('/testing')}
            className="text-[#6E7681] hover:text-text-main"
          >
            Тестирования
          </button>

          <span className="text-[#484F58]">›</span>
          <span className="text-text-main">Новое тестирование</span>
        </div>
      </div>

      {/*шаги*/}
      <div className="flex h-12.5 shrink-0 items-center border-b border-dark-border bg-dark-panel px-5 md:px-8">
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-4">
          {stepsList.map((s) => (
            <div key={s.n} className={`flex items-center gap-2.5 px-3 ${s.n !== 4 ? 'border-r border-dark-border' : ''}`}>
              <div className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${step === s.n ? 'bg-accent font-semibold text-dark-bg' : step > s.n ? 'border border-[#238636] bg-[#123D25] text-[#3FB950]' : 'border border-dark-border bg-[#1C2128] text-[#6E7681]'}`}>
                {step > s.n ? '✓' : s.n}
              </div>
              <span className={`text-xs ${step === s.n ? 'font-semibold text-text-main' : 'text-text-muted'}`}>{s.l}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-5 pb-5 pt-4 md:px-8">
        <div className="mx-auto max-w-278.75">
          
          {/*шаг 1. основное*/}
          {step === 1 && (
            <div className="pt-1">
              <div className="mb-5">
                <h1 className="text-xl font-semibold text-text-main">
                  Основное
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Заполните основную информацию о тестировании
                </p>
              </div>

              <Section title="Основное" className="mb-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input wrapperClass="md:col-span-2" label="Название кампании" required value={campaignName} onChange={(e: ChangeEvent<HTMLInputElement>) => setCampaignName(e.target.value)} placeholder="Введите название кампании" />
                  <div>
                    <Label>Статус</Label>
                    <select
                      value={publicationStatus}
                      onChange={(event) => {
                        const selected = publicationStatusOptions.find(
                          (option) => option.value === event.target.value,
                        );
                        if (selected) setPublicationStatus(selected.value);
                      }}
                      className="h-9 w-full cursor-pointer rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent"
                    >
                      {publicationStatusOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  {/*
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-text-muted">Специальность</label>
                    <select value={speciality} onChange={(e: ChangeEvent<HTMLSelectElement>) => setSpeciality(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent">
                    <option value="">Не выбрана</option>
                    {mockSpecialities.map(item => <option key={item.id} value={item.value}>{item.title}</option>)}
                    </select>
                  </div>
                  */}
                  <Textarea wrapperClass="md:col-span-2" label="Описание" value={description} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)} placeholder="Описание тестирования" rows={3} />
                </div>
              </Section>
              
              <Section title="Период доступа">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input label="Дата начала" type="date" value={startDate} onChange={(e: ChangeEvent<HTMLInputElement>) => setStartDate(e.target.value)} max={endDate} required={isDateRestricted} />
                  <Input label="Дата окончания" type="date" value={endDate} onChange={(e: ChangeEvent<HTMLInputElement>) => setEndDate(e.target.value)} min={startDate} required={isDateRestricted} />
                  <Textarea wrapperClass="md:col-span-2" label="Сообщение после прохождения" value={afterMessage} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setAfterMessage(e.target.value)} rows={2} />
                </div>
                {!isDateRestricted && (
                  <p className="mt-3 text-xs text-text-muted">
                    Ограничение по датам выключено на шаге «Публикация».
                  </p>
                )}
              </Section>
              
              <NavButtons
                onBack={() => navigate('/testing')}
                onDraft={saveDraft}
                onNext={() => setStep(2)}
                disableNext={!campaignName.trim()}
                disableDraft={isLoadingTests || selectedTest === null}
                isBusy={isSaving}
              />
            </div>
          )}

          {/*шаг 2. основной тест*/}
          {step === 2 && (
            <>
              <div className="mb-4">
                <h1 className="text-xl font-semibold text-text-main">
                  Выберите основной тест
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Проходит каждый студент
                </p>
              </div>
              
              <div className="mb-4 flex flex-wrap gap-2.5">
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск теста..." className="h-8.5 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent sm:w-85.75" />
                <select
                  value={specialtyFilter}
                  onChange={(event) => setSpecialtyFilter(event.target.value)}
                  className="h-8.5 w-43 cursor-pointer rounded-lg border border-dark-border bg-input-bg px-3 text-xs text-text-muted outline-none focus:border-accent"
                >
                  <option value="">Спец.</option>
                  {specialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                </select>
              </div>
              
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {isLoadingTests && <p className="text-xs text-text-muted">Загружаем тесты...</p>}
                {!isLoadingTests && libraryData.length === 0 && (
                  <p className="text-xs text-text-muted">Нет доступных тестов.</p>
                )}
                {filteredTests.map(test => (
                  <button key={test.id} type="button" onClick={() => setSelectedTest(test.id)} className={`min-h-14.5 rounded-lg border px-3.5 py-2 text-left transition-colors ${selectedTest === test.id ? 'border-accent bg-dark-panel' : 'border-dark-border bg-dark-panel hover:border-[#484F58]'}`}>
                    <div className="flex items-center gap-2">
                      <div className={`flex h-4.25 w-4.25 shrink-0 items-center justify-center rounded-full border ${selectedTest === test.id ? 'border-accent' : 'border-[#6E7681]'}`}>
                        {selectedTest === test.id && <div className="h-2.5 w-2.5 rounded-full bg-accent" />}
                      </div>
                      <span className="text-sm font-semibold text-text-main">{test.title}</span>
                    </div>
                    <p className="ml-6.25 mt-1 text-xs text-text-muted">{test.questionsCount ?? '—'} вопр. · {test.subtitle || test.description || 'Описание не указано'}</p>
                  </button>
                ))}
                
                <button type="button" onClick={() => navigate('/tests/new?returnTo=%2Ftesting%2Fnew')} className="flex min-h-14.5 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-dark-border bg-dark-panel transition-colors hover:border-accent">
                  <span className="text-sm font-medium text-accent">+ Создать новый тест</span>
                  <span className="text-xs text-[#6E7681]">Откроется страница создания теста</span>
                </button>
              </div>
              
              <NavButtons
                onBack={() => setStep(1)}
                onDraft={saveDraft}
                onNext={() => setStep(3)}
                disableNext={selectedTest === null}
                disableDraft={isLoadingTests || selectedTest === null}
                isBusy={isSaving}
              />
            </>
          )}

          {/*шаг 3. доп. тесты*/}
          {step === 3 && (
            <>
              <div className="mb-5">
                <h1 className="text-xl font-semibold text-text-main">
                  Дополнительные тесты
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Настройка дополнительных тестов
                </p>
              </div>

              <div className="mt-5">
                <Section className="mb-0">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                      <h2 className="text-xs font-semibold tracking-wide text-text-main">ОСНОВНОЙ • 1</h2>
                    </div>
                    <button type="button" onClick={() => setSelectedTest(null)} className="text-xs font-medium text-[#F85149] transition-colors hover:text-[#FF7B72]">Удалить</button>
                  </div>

                  {selectedTest !== null ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dark-border bg-input-bg p-4">
                      <div>
                        <h3 className="text-sm font-semibold text-text-main">{primaryTestDetails?.title ?? 'Основной тест'}</h3>
                        <p className="mt-1.5 text-xs text-text-muted">20 вопросов • 50 мин • 100 б</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => navigate(`/tests/${selectedTest}`)} className="h-8 rounded-lg border border-dark-border px-3 text-xs text-text-main transition-colors hover:bg-dark-hover">Открыть</button>
                        <button type="button" onClick={() => setStep(2)} className="h-8 rounded-lg border border-dark-border px-3 text-xs text-text-main transition-colors hover:bg-dark-hover">Заменить</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setStep(2)} className="w-full rounded-lg border border-dashed border-dark-border p-4 text-sm text-accent hover:border-accent">+ Выбрать основной тест</button>
                  )}
                  {selectedTest !== null && <p className="mt-3 text-xs text-text-muted">Порог прохождения <span className="font-semibold text-text-main">70 баллов</span></p>}
                </Section>
                
                <div className="flex flex-col items-center py-5">
                  <span className="text-sm font-medium text-accent">↓ при баллах &lt; порога ↓</span>
                </div>

                <Section>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base text-[#A371F7]">◆</span>
                      <h2 className="text-xs font-semibold tracking-wide text-text-main">ДОПОЛНИТЕЛЬНЫЕ • {additionalTests.length}</h2>
                    </div>
                    <button type="button" onClick={openAddModal} className="text-xs font-medium text-accent transition-colors hover:text-[#79C0FF]">+ Добавить доп. тест</button>
                  </div>
                  
                  <div className="flex flex-col gap-3">
                    {additionalTests.map(at => {
                      const lib = libraryData.find(t => t.id === at.id);
                      if (!lib) return null;
                      return (
                        <div key={at.id} className="rounded-lg border border-dark-border bg-input-bg p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="text-sm font-semibold text-text-main">{lib.title}</h3>
                              <p className="mt-1.5 text-xs text-text-muted">{lib.questionsCount ?? '—'} вопросов • порог {at.threshold || '70'} б</p>
                              <div className="mt-3 inline-flex rounded-md border border-[#9E6A03]/40 bg-[#3D2B0B]/40 px-2.5 py-1">
                                <span className="text-xs text-[#D29922]">если баллы &lt; {at.threshold || '70'} {at.hasDeadline && `• срок ${at.days} дня`}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button type="button" onClick={() => openEditModal(at)} className="h-8 rounded-lg border border-dark-border px-3 text-xs text-text-main transition-colors hover:bg-dark-hover">Настроить</button>
                              <button type="button" onClick={() => deleteAdditionalTest(at.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-lg text-[#F85149] transition-colors hover:bg-[#F85149]/10" aria-label="Удалить дополнительный тест">×</button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  <button type="button" onClick={openAddModal} className="mt-3 flex min-h-18 w-full flex-col items-center justify-center rounded-lg border border-dashed border-dark-border px-4 py-3 transition-colors hover:border-accent">
                    <span className="text-sm font-medium text-accent">+ Добавить ещё один доп. тест</span>
                    <span className="mt-1 text-xs text-[#6E7681]">для второй попытки или другой ветки</span>
                  </button>
                </Section>
              </div>
              
              <NavButtons onBack={() => setStep(2)} onNext={() => setStep(4)} />
            </>
          )}

          {/*шаг 4. публикация*/}
          {step === 4 && (
            <>
              <div className="mb-5">
                <h1 className="text-xl font-semibold text-text-main">
                  Публикация
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Настройте ссылки, доступ и статус тестирования
                </p>
              </div>

              <Section title="Ссылки" className="mb-4">
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-text-muted">Тест</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-dark-border bg-input-bg px-3">
                        <a href={testLink} target="_blank" rel="noreferrer" className="truncate text-sm text-accent hover:underline">{testLink}</a>
                      </div>
                      <button type="button" disabled className="flex h-9 items-center gap-2 rounded-lg border border-dark-border bg-[#1C2128] px-3 text-xs text-[#6E7681] opacity-60">QR</button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-text-muted">Итоги</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-dark-border bg-input-bg px-3">
                        <a href={resultsLink} target="_blank" rel="noreferrer" className="truncate text-sm text-accent hover:underline">{resultsLink}</a>
                      </div>
                      <button type="button" onClick={() => copyLink(resultsLink)} className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg border border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main" title="Копировать ссылку" aria-label="Копировать ссылку на итоги"><Copy size={15} /></button>
                    </div>
                  </div>
                </div>
              </Section>

              <Section title="Доступ" className="mb-4">
                <div className="flex flex-col gap-4">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input type="checkbox" checked={isActiveByLink} onChange={(e) => setIsActiveByLink(e.target.checked)} className="h-4 w-4 accent-accent" />
                    <span className="text-sm text-text-main">Активен по ссылке</span>
                  </label>
                  <div>
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input type="checkbox" checked={isDateRestricted} onChange={(e) => setIsDateRestricted(e.target.checked)} className="h-4 w-4 accent-accent" />
                      <span className="text-sm text-text-main">Ограничить по датам</span>
                    </label>
                    {isDateRestricted && (
                      <div className="mt-3 grid grid-cols-1 gap-3 pl-6.5 sm:grid-cols-2">
                        <Input label="Дата начала" type="date" value={startDate} onChange={(e: ChangeEvent<HTMLInputElement>) => setStartDate(e.target.value)} max={endDate} required />
                        <Input label="Дата окончания" type="date" value={endDate} onChange={(e: ChangeEvent<HTMLInputElement>) => setEndDate(e.target.value)} min={startDate} required />
                      </div>
                    )}
                  </div>
                </div>
              </Section>

              <Section title="Статус">
                <div className="flex flex-col gap-3">
                  {publicationStatusOptions.map(item => (
                    <label key={item.value} className="flex cursor-pointer items-center gap-2.5">
                      <input type="radio" name="publicationStatus" value={item.value} checked={publicationStatus === item.value} onChange={() => setPublicationStatus(item.value)} className="h-4 w-4 accent-accent" />
                      <span className={`text-sm ${publicationStatus === item.value ? 'font-medium text-text-main' : 'text-text-muted'}`}>{item.label}</span>
                    </label>
                  ))}
                </div>
              </Section>

              <p className="mt-4 text-xs leading-5 text-text-muted">
                API сохранит название, описание, выбранные тесты, условие перехода и период доступа.
                Сроки дополнительных тестов, сообщения и ссылки останутся только в этой форме.
              </p>
              
              <NavButtons
                onBack={() => setStep(3)}
                onNext={finishTesting}
                disableNext={selectedTest === null}
                isBusy={isSaving}
                nextLabel={createdTestingId === null ? 'Завершить' : 'Открыть тестирование'}
              />
            </>
          )}

        </div>
      </div>

      {error && (
        <p role="alert" className="fixed bottom-5 left-1/2 z-40 w-[min(90%,40rem)] -translate-x-1/2 rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72] shadow-lg">
          {error}
        </p>
      )}

      <AdditionalTestModal
        mode={modalMode} onClose={closeModal} onDelete={deleteAdditionalTest} libraryData={libraryData} primaryTestId={selectedTest}
        addedTests={additionalTests} modalState={modalState} setModalState={setModalState}
        onSave={modalMode === 'add' ? addAdditionalTest : saveAdditionalTest}
      />
    </div>
  );
};