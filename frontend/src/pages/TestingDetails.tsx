import { useState } from 'react';
import type { ReactNode } from 'react';
import { Copy, QrCode } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

import { mockTestsData } from '../data/tests';
import { mockTestsLibraryData } from '../data/testsLibrary';
import { mockSpecialities } from '../data/specialities';
import { mockTestingSettings } from '../data/testingSettings';

type Tab = 'Основное' | 'Состав' | 'Проверка' | 'Публикация' | 'Результаты';
type CalculationMethod = 'points' | 'percent';
type AdditionalTestConfig = {
  testId: number;
  threshold: string;
  deadlineEnabled: boolean;
  deadlineDays: string;
  message: string;
};

const tabs: Tab[] = ['Основное', 'Состав', 'Проверка', 'Публикация', 'Результаты'];

const inputClass = 'h-8.5 w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';
const labelClass = 'mb-1 block text-xs text-text-muted';
const cardClass = 'min-w-0 rounded-lg border border-dark-border bg-dark-panel p-3.5';

const PUBLICATION_STATUSES = [
  { value: 'Черновик', label: 'Черновик' },
  { value: 'Опубликован', label: 'Опубликован' },
  { value: 'Архив', label: 'Архив' },
];

//аналог math.round(x) + number.isfinite(x) ? x : 0, применённый в 3 handlers
const roundSafe = (n: number) => Math.round(Number.isFinite(n) ? n : 0);

const CardTitle = ({ children, size = 'sm' }: { children: ReactNode; size?: 'sm' | 'xs' }) => (
  <h2 className={`mb-3 ${size === 'xs' ? 'text-xs' : 'text-sm'} font-semibold uppercase tracking-wide text-text-muted`}>
    {children}
  </h2>
);

//variant='dark' → text-[#c9d1d9] + h-4.5; variant='main' → text-text-main + h-4
const Checkbox = ({
  checked,
  onChange,
  variant = 'dark',
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  variant?: 'dark' | 'main';
  children: ReactNode;
}) => (
  <label
    className={`flex cursor-pointer items-center gap-2 text-xs ${variant === 'dark' ? 'text-[#C9D1D9]' : 'text-text-main'}`}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className={`${variant === 'dark' ? 'h-4.5 w-4.5' : 'h-4 w-4'} accent-accent`}
    />
    {children}
  </label>
);

const CopyButton = ({
  onClick,
  title,
  className = '',
}: {
  onClick: () => void;
  title: string;
  className?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`flex h-8.5 items-center justify-center rounded-md border border-dark-border bg-dark-panel text-text-muted transition-colors hover:border-accent hover:text-accent ${className}`}
  >
    <Copy className="h-4 w-4" />
  </button>
);

function TestingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const testing = mockTestsData.find((item) => item.id === Number(id));

  const [activeTab, setActiveTab] = useState<Tab>('Основное');

  //основные настройки
  const [title, setTitle] = useState(testing?.title ?? '');
  const [description, setDescription] = useState(testing?.subtitle ?? '');
  const [speciality, setSpeciality] = useState(mockTestingSettings.speciality);
  const [status, setStatus] = useState(testing?.status ?? 'Активно');
  const [startDate, setStartDate] = useState(mockTestingSettings.startDate);
  const [endDate, setEndDate] = useState(testing?.endDate || '20.05.2025');
  const [afterMessage, setAfterMessage] = useState('Спасибо за прохождение! Ждём на стажировке.');

  //состав
  const [showPrimaryTest, setShowPrimaryTest] = useState(true);
  const [additionalTests, setAdditionalTests] = useState<AdditionalTestConfig[]>(() => {
    const initialTest = mockTestsLibraryData.find((item) =>
      item.title.toLowerCase().includes('sql для аналитика')
    );
    return initialTest
      ? [{
          testId: initialTest.id,
          threshold: '70',
          deadlineEnabled: true,
          deadlineDays: '3',
          message: 'Пройдите доп. тест, чтобы продолжить отбор.',
        }]
      : [];
  });

  const [isAdditionalModalOpen, setIsAdditionalModalOpen] = useState(false);
  const [editingAdditionalTestId, setEditingAdditionalTestId] = useState<number | null>(null);
  const [modalTestId, setModalTestId] = useState<number | null>(3);
  const [modalThreshold, setModalThreshold] = useState('50');
  const [modalDeadlineEnabled, setModalDeadlineEnabled] = useState(true);
  const [modalDeadlineDays, setModalDeadlineDays] = useState('3');
  const [modalMessage, setModalMessage] = useState('Пройдите доп. тест, чтобы продолжить отбор.');

  const [passingScore, setPassingScore] = useState(String(mockTestingSettings.passingScore));

  //проверка
  const [calculationMethod, setCalculationMethod] = useState<CalculationMethod>('points');
  const [passingPercent, setPassingPercent] = useState(String(mockTestingSettings.passingPercent));
  const [maxPoints, setMaxPoints] = useState(String(mockTestingSettings.maxPoints));
  const [correctPoints, setCorrectPoints] = useState(mockTestingSettings.correctPoints);
  const [incorrectPoints, setIncorrectPoints] = useState(mockTestingSettings.incorrectPoints);
  const [partialPoints, setPartialPoints] = useState(mockTestingSettings.partialPoints);

  const [syncScore, setSyncScore] = useState(true);
  const [partialScoring, setPartialScoring] = useState(true);
  const [thresholdEnabled, setThresholdEnabled] = useState(true);
  const [requiredQuestions, setRequiredQuestions] = useState(true);
  const [timeLimitEnabled, setTimeLimitEnabled] = useState(false);

  //публикация
  const [linkActive, setLinkActive] = useState(true);
  const [dateLimitEnabled, setDateLimitEnabled] = useState(true);
  const [showQr, setShowQr] = useState(false);

  const testUrl = `${window.location.origin}/test/${id}`;
  const resultsUrl = `${window.location.origin}/results/${id}`;

  const copyLink = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      //копирование доступно в защищённом контексте браузера (https/localhost).
    }
  };

  const primaryTest =
    mockTestsLibraryData.find((item) => item.title.toLowerCase().includes('основы алгоритмов')) ??
    mockTestsLibraryData[0];

  const additionalTestOptions = mockTestsLibraryData.filter(
    (item) =>
      item.id !== primaryTest?.id &&
      !additionalTests.some(
        (additional) =>
          additional.testId === item.id && additional.testId !== editingAdditionalTestId
      )
  );

  //открывает модалку в режиме добавления (edit = null) или редактирования (edit != null)
  const openAdditionalModal = (edit: AdditionalTestConfig | null = null) => {
    if (edit) {
      setEditingAdditionalTestId(edit.testId);
      setModalTestId(edit.testId);
      setModalThreshold(edit.threshold);
      setModalDeadlineEnabled(edit.deadlineEnabled);
      setModalDeadlineDays(edit.deadlineDays);
      setModalMessage(edit.message);
    } else {
      setEditingAdditionalTestId(null);
      setModalTestId(additionalTestOptions[0]?.id ?? null);
      setModalThreshold('50');
      setModalDeadlineEnabled(true);
      setModalDeadlineDays('3');
      setModalMessage('Пройдите доп. тест, чтобы продолжить отбор.');
    }
    setIsAdditionalModalOpen(true);
  };

  const addAdditionalTest = () => {
    if (modalTestId === null) return;

    const config: AdditionalTestConfig = {
      testId: modalTestId,
      threshold: modalThreshold,
      deadlineEnabled: modalDeadlineEnabled,
      deadlineDays: modalDeadlineDays,
      message: modalMessage,
    };

    if (editingAdditionalTestId !== null) {
      setAdditionalTests((current) =>
        current.map((item) => (item.testId === editingAdditionalTestId ? config : item))
      );
    } else {
      if (additionalTests.some((item) => item.testId === modalTestId)) return;
      setAdditionalTests((current) => [...current, config]);
    }

    setEditingAdditionalTestId(null);
    setIsAdditionalModalOpen(false);
  };

  if (!testing) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-dark-bg text-text-main">
        <h1 className="text-xl font-semibold">Тестирование не найдено</h1>
        <button
          type="button"
          onClick={() => navigate('/testing')}
          className="rounded-md bg-[#238636] px-4 py-2 text-sm text-white hover:bg-[#2EA043]"
        >
          Вернуться к тестированиям
        </button>
      </div>
    );
  }

  const openTestsLibrary = () => navigate('/tests');

  const handlePassingScoreChange = (value: string) => {
    setPassingScore(value);
    if (syncScore && maxPoints) {
      setPassingPercent(String(roundSafe((Number(value) / Number(maxPoints)) * 100)));
    }
  };

  const handlePassingPercentChange = (value: string) => {
    setPassingPercent(value);
    if (syncScore && maxPoints) {
      setPassingScore(String(roundSafe((Number(value) / 100) * Number(maxPoints))));
    }
  };

  const handleMaxPointsChange = (value: string) => {
    setMaxPoints(value);
    if (syncScore && value) {
      setPassingScore(String(roundSafe((Number(passingPercent) / 100) * Number(value))));
    }
  };

  const isStatusActive = status.toLowerCase().includes('актив');

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-dark-bg text-text-main">
      {/*заголовок страницы*/}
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
          <span className="truncate text-[#C9D1D9]">{testing.title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-text-main md:text-2xl">{title}</h1>
          <span
            className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${
              isStatusActive ? 'bg-[#0D2818] text-[#3FB950]' : 'bg-dark-hover text-text-muted'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${isStatusActive ? 'bg-[#3FB950]' : 'bg-text-muted'}`} />
            {status}
          </span>
        </div>

        <p className="mt-1.5 text-xs text-text-muted">
          {speciality} · ссылка активна до {endDate} · {testing.passed} прошли
        </p>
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
        <div className="mx-auto w-full max-w-375">

          {/*основное*/}
          {activeTab === 'Основное' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <section className={cardClass}>
                <CardTitle>Основное</CardTitle>

                <div className="mb-3">
                  <label className={labelClass}>Название кампании *</label>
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
                      <option>Активно</option>
                      <option>Черновик</option>
                      <option>Архив</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Описание</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="min-h-17.5 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                  />
                </div>
              </section>

              <section className={cardClass}>
                <CardTitle>Сроки</CardTitle>

                <div className="mb-3">
                  <label className={labelClass}>Период</label>
                  <div className="grid grid-cols-[minmax(0,1fr)_20px_minmax(0,1fr)] items-center gap-2">
                    <input value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} placeholder="ДД.ММ.ГГГГ" />
                    <span className="text-center text-lg text-text-muted">→</span>
                    <input value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} placeholder="ДД.ММ.ГГГГ" />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Сообщение после</label>
                  <textarea
                    value={afterMessage}
                    onChange={(e) => setAfterMessage(e.target.value)}
                    rows={3}
                    className="min-h-17.5 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
                  />
                </div>
              </section>
            </div>
          )}

          {/*состав*/}
          {activeTab === 'Состав' && (
            <div className="flex flex-col gap-3">
              <section className="rounded-lg border border-[#23466B] bg-dark-panel p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent">
                    <span className="h-2 w-2 rounded-full bg-accent" />
                    ОСНОВНОЙ · 1
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPrimaryTest(false)}
                    className="rounded-md border border-dark-border px-4 py-1.5 text-xs text-[#F85149] hover:border-[#F85149]"
                  >
                    Удалить
                  </button>
                </div>

                {showPrimaryTest && primaryTest ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-md bg-input-bg p-2.5">
                    <div className="h-9.5 w-9.5 shrink-0 rounded-lg bg-dark-hover" />
                    <div className="min-w-37.5 flex-1">
                      <p className="text-sm font-semibold">{primaryTest.title}</p>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {primaryTest.questionsCount} вопросов · 30 мин · 100 б
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={openTestsLibrary} className="rounded-md border border-dark-border bg-dark-panel px-3 py-1.5 text-xs hover:bg-dark-hover">Открыть</button>
                      <button type="button" onClick={openTestsLibrary} className="rounded-md border border-dark-border bg-dark-panel px-3 py-1.5 text-xs hover:bg-dark-hover">Заменить</button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={openTestsLibrary}
                    className="w-full rounded-md border border-dashed border-dark-border p-3 text-sm text-text-muted hover:border-accent"
                  >
                    Выбрать основной тест
                  </button>
                )}

                <div className="mt-2 text-xs text-text-muted">
                  Порог прохождения:{' '}
                  <span className="font-semibold text-text-main">{passingScore} баллов</span>
                </div>
              </section>

              <div className="flex items-center justify-center py-0.5 text-sm text-[#6E7681]">
                ↓ при баллах ниже порога ↓
              </div>

              <section className="rounded-lg border border-[#493765] bg-dark-panel p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#BC8CFF]">
                    ◆ ДОПОЛНИТЕЛЬНЫЕ · {additionalTests.length}
                  </div>
                  <button
                    type="button"
                    onClick={() => openAdditionalModal()}
                    disabled={additionalTestOptions.length === 0}
                    className="rounded-md border border-dark-border px-3 py-1.5 text-xs text-[#BC8CFF] transition-colors hover:border-[#BC8CFF] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    + Добавить доп. тест
                  </button>
                </div>

                {additionalTests.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {additionalTests.map((additional) => {
                      const test = mockTestsLibraryData.find((item) => item.id === additional.testId);
                      if (!test) return null;
                      return (
                        <div key={additional.testId} className="flex flex-wrap items-center gap-3 rounded-md bg-input-bg p-2.5">
                          <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-lg bg-dark-hover text-xl">
                            {test.icon}
                          </div>
                          <div className="min-w-37.5 flex-1">
                            <p className="text-sm font-semibold">{test.title}</p>
                            <p className="mt-0.5 text-xs text-text-muted">
                              {test.questionsCount} вопросов · {test.subtitle}
                            </p>
                            <div className="mt-1 inline-flex items-center gap-1 rounded bg-[#30230A] px-2 py-1 text-[11px] text-[#D29922]">
                              ⚠ если баллы основного теста меньше {additional.threshold || passingScore}
                              {additional.deadlineEnabled && ` · срок ${additional.deadlineDays} дн.`}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openAdditionalModal(additional)}
                            className="rounded-md border border-dark-border bg-dark-panel px-3 py-1.5 text-xs hover:bg-dark-hover"
                          >
                            Настроить
                          </button>
                          <button
                            type="button"
                            aria-label={`Удалить ${test.title}`}
                            onClick={() =>
                              setAdditionalTests((current) =>
                                current.filter((item) => item.testId !== additional.testId)
                              )
                            }
                            className="rounded-md border border-dark-border bg-dark-panel px-3 py-1.5 text-sm text-[#F85149] hover:bg-[#F85149]/10"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-md border border-dashed border-dark-border p-4 text-center text-xs text-text-muted">
                    Дополнительные тесты ещё не добавлены
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => openAdditionalModal()}
                  disabled={additionalTestOptions.length === 0}
                  className="mt-2 flex w-full items-center gap-3 rounded-md border border-dashed border-dark-border p-2.5 text-left transition-colors hover:border-[#BC8CFF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-md border border-dashed border-dark-border text-xl text-[#484F58]">
                    +
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-text-muted">Добавить ещё один доп. тест</span>
                    <span className="mt-0.5 block text-xs text-[#6E7681]">Для второй попытки или другой ветки</span>
                  </span>
                </button>
              </section>
            </div>
          )}

          {/*проверка*/}
          {activeTab === 'Проверка' && (
            <div className="flex flex-col gap-3">
              <div className="flex min-h-10.5 items-center rounded-md border border-[#23466B] bg-[#101923] px-3 py-2 text-xs text-text-muted">
                <span className="mr-1.5 text-text-muted">ⓘ</span>
                Эти настройки применяются только к этой кампании. Сам тест в библиотеке остаётся неизменным.
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <section className={cardClass}>
                  <CardTitle>Порог прохождения</CardTitle>

                  <div className="mb-3">
                    <label className={labelClass}>Проходной балл *</label>
                    <input
                      type="number"
                      min="0"
                      value={passingScore}
                      onChange={(e) => handlePassingScoreChange(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="mb-2">
                    <label className={labelClass}>Проходной %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={passingPercent}
                      onChange={(e) => handlePassingPercentChange(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <Checkbox checked={syncScore} onChange={setSyncScore}>синхронизировать балл и %</Checkbox>
                </section>

                <section className={cardClass}>
                  <CardTitle>Способ подсчёта</CardTitle>

                  <div className="mb-6 flex flex-wrap items-center gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="calculationMethod"
                        checked={calculationMethod === 'points'}
                        onChange={() => setCalculationMethod('points')}
                        className="h-4.25 w-4.25 accent-accent"
                      />
                      Сумма баллов
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="calculationMethod"
                        checked={calculationMethod === 'percent'}
                        onChange={() => setCalculationMethod('percent')}
                        className="h-4.25 w-4.25 accent-accent"
                      />
                      Процент
                    </label>
                  </div>

                  <div>
                    <label className={labelClass}>Максимум баллов за тест</label>
                    <input
                      type="number"
                      min="0"
                      value={maxPoints}
                      onChange={(e) => handleMaxPointsChange(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </section>
              </div>

              <section className={cardClass}>
                <CardTitle>Начисление и условия</CardTitle>

                <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className={labelClass}>Правильный ответ</label>
                    <input value={correctPoints} onChange={(e) => setCorrectPoints(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Неправильный ответ</label>
                    <input value={incorrectPoints} onChange={(e) => setIncorrectPoints(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Частично верный</label>
                    <input value={partialPoints} onChange={(e) => setPartialPoints(e.target.value)} className={inputClass} />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  {[
                    { checked: partialScoring, onChange: setPartialScoring, label: 'частичное начисление (не уходит в минус)' },
                    { checked: thresholdEnabled, onChange: setThresholdEnabled, label: 'набран порог баллов' },
                    { checked: requiredQuestions, onChange: setRequiredQuestions, label: 'пройдены обязательные вопросы' },
                    { checked: timeLimitEnabled, onChange: setTimeLimitEnabled, label: 'уложился во время' },
                  ].map(({ checked, onChange, label }) => (
                    <Checkbox key={label} checked={checked} onChange={onChange}>
                      {label}
                    </Checkbox>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/*публикация*/}
          {activeTab === 'Публикация' && (
            <div className="flex flex-col gap-3">
              <section className={cardClass}>
                <CardTitle size="xs">Ссылки</CardTitle>

                <div className="grid grid-cols-[64px_minmax(0,1fr)_38px_58px] items-center gap-2">
                  <label className="text-xs text-text-muted">Тест</label>
                  <input readOnly value={testUrl} className={inputClass} aria-label="Ссылка на тест" />
                  <CopyButton onClick={() => copyLink(testUrl)} title="Скопировать ссылку на тест" />
                  <button
                    type="button"
                    onClick={() => setShowQr((v) => !v)}
                    className="flex h-8.5 items-center justify-center gap-1 rounded-md border border-dark-border bg-dark-panel px-2 text-xs text-text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR
                  </button>

                  <label className="text-xs text-text-muted">Итоги</label>
                  <input readOnly value={resultsUrl} className={inputClass} aria-label="Ссылка на итоги" />
                  <CopyButton
                    onClick={() => copyLink(resultsUrl)}
                    title="Скопировать ссылку на итоги"
                    className="col-start-3"
                  />
                </div>

                {showQr && (
                  <div className="mt-3 flex flex-wrap items-center gap-4 rounded-md border border-dark-border bg-dark-bg p-3">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=144x144&data=${encodeURIComponent(testUrl)}`}
                      alt="QR-код ссылки на тест"
                      className="h-36 w-36 rounded bg-white p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-main">QR-код тестирования</p>
                      <p className="mt-1 break-all text-xs text-text-muted">
                        Отсканируйте код, чтобы открыть ссылку на тест
                      </p>
                    </div>
                  </div>
                )}
              </section>

              <section className={cardClass}>
                <CardTitle size="xs">Доступ</CardTitle>

                <div className="flex flex-col gap-3">
                  <Checkbox variant="main" checked={linkActive} onChange={setLinkActive}>
                    активен по ссылке
                  </Checkbox>

                  <div className="flex flex-wrap items-center gap-2">
                    <Checkbox variant="main" checked={dateLimitEnabled} onChange={setDateLimitEnabled}>
                      ограничить по датам
                    </Checkbox>

                    <input
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      disabled={!dateLimitEnabled}
                      aria-label="Дата начала доступа"
                      className="h-8.5 w-32 rounded-md border border-dark-border bg-input-bg px-2 text-xs text-text-main outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-40"
                    />
                    <span className="text-sm text-text-muted">→</span>
                    <input
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      disabled={!dateLimitEnabled}
                      aria-label="Дата окончания доступа"
                      className="h-8.5 w-32 rounded-md border border-dark-border bg-input-bg px-2 text-xs text-text-main outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-40"
                    />
                  </div>
                </div>
              </section>

              <section className={cardClass}>
                <CardTitle size="xs">Статус</CardTitle>

                <div className="flex flex-wrap items-center gap-5">
                  {PUBLICATION_STATUSES.map((item) => (
                    <label key={item.value} className="flex cursor-pointer items-center gap-2 text-xs text-text-main">
                      <input
                        type="radio"
                        name="publicationStatus"
                        value={item.value}
                        checked={
                          status === item.value ||
                          (item.value === 'Опубликован' && status === 'Активно')
                        }
                        onChange={() => setStatus(item.value)}
                        className="h-4 w-4 accent-accent"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>

                {!linkActive && <p className="mt-3 text-xs text-[#D29922]">Доступ по ссылке отключён.</p>}
              </section>
            </div>
          )}

          {/*результаты*/}
          {activeTab === 'Результаты' && (
            <section className={cardClass}>
              <CardTitle>Результаты тестирования</CardTitle>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { label: 'Прошли тестирование', value: testing.passed, valueClass: 'text-xl font-semibold' },
                  { label: 'Статус', value: status, valueClass: 'text-sm font-medium' },
                  { label: 'Дата окончания', value: endDate || 'Не указана', valueClass: 'text-sm font-medium' },
                ].map((item) => (
                  <div key={item.label} className="rounded-md border border-dark-border bg-dark-bg p-3">
                    <p className="text-xs text-text-muted">{item.label}</p>
                    <p className={`mt-1 ${item.valueClass}`}>{item.value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/*модальное окно дополнительного теста*/}
      {isAdditionalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsAdditionalModalOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="additional-test-title"
            className="my-auto flex max-h-[calc(100vh-32px)] w-full max-w-190 flex-col overflow-hidden rounded-xl border border-dark-border bg-[#1C2128] shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between border-b border-dark-border px-6 py-5">
              <div>
                <h2 id="additional-test-title" className="text-lg font-semibold text-text-main">
                  {editingAdditionalTestId !== null ? 'Настройка доп. теста' : 'Добавить дополнительный тест'}
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  {editingAdditionalTestId !== null
                    ? mockTestsLibraryData.find((item) => item.id === editingAdditionalTestId)?.title
                    : testing.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdditionalModalOpen(false)}
                aria-label="Закрыть окно"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-dark-border text-xl text-text-muted hover:bg-dark-hover hover:text-text-main"
              >
                ×
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {editingAdditionalTestId === null && (
                <div>
                  <label className="mb-2 block text-sm text-text-muted">Тест из библиотеки *</label>
                  <div className="max-h-44 space-y-2 overflow-y-auto rounded-lg bg-input-bg p-2.5">
                    {additionalTestOptions.length > 0 ? (
                      additionalTestOptions.map((test) => (
                        <label
                          key={test.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${
                            modalTestId === test.id
                              ? 'border-accent bg-[#071522]'
                              : 'border-transparent hover:border-dark-border hover:bg-dark-panel'
                          }`}
                        >
                          <input
                            type="radio"
                            name="additionalTestLibraryItem"
                            checked={modalTestId === test.id}
                            onChange={() => setModalTestId(test.id)}
                            className="h-5 w-5 shrink-0 accent-accent"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-text-main">{test.title}</span>
                            <span className="mt-1 block text-xs text-text-muted">
                              {test.questionsCount} вопросов ·{' '}
                              {test.usedIn === null
                                ? 'не используется'
                                : `используется в ${test.usedIn} кампаниях`}
                            </span>
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="p-3 text-sm text-text-muted">Нет доступных тестов для добавления</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm text-text-muted">Условие перехода</label>
                <div className="rounded-lg bg-input-bg p-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-text-main">
                    <span>Открыть, если баллы основного теста &lt;</span>
                    <input
                      type="number"
                      min="0"
                      max={maxPoints}
                      value={modalThreshold}
                      onChange={(e) => setModalThreshold(e.target.value)}
                      placeholder={passingScore}
                      className="h-10 w-25 rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent"
                    />
                  </div>
                  <p className="mt-2 text-xs text-text-muted">
                    {editingAdditionalTestId !== null
                      ? `Текущий проходной балл кампании: ${passingScore}`
                      : `Если оставить пустым — условие будет «меньше проходного балла» (${passingScore})`}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-text-muted">
                  {editingAdditionalTestId !== null ? 'Срок доступности' : 'Срок'}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={modalDeadlineEnabled}
                    onChange={(e) => setModalDeadlineEnabled(e.target.checked)}
                    className="h-5 w-5 accent-accent"
                  />
                  <span className="text-sm text-text-main">на</span>
                  <input
                    type="number"
                    min="1"
                    value={modalDeadlineDays}
                    onChange={(e) => setModalDeadlineDays(e.target.value)}
                    disabled={!modalDeadlineEnabled}
                    className="h-10 w-19 rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent disabled:opacity-40"
                  />
                  <span className="text-sm text-text-muted">дня</span>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-text-muted">
                  {editingAdditionalTestId !== null ? 'Сообщение студенту' : 'Сообщение'}
                </label>
                <textarea
                  rows={2}
                  value={modalMessage}
                  onChange={(e) => setModalMessage(e.target.value)}
                  className="w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-3 text-sm text-text-main outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-dark-border px-6 py-4">
              {editingAdditionalTestId !== null ? (
                <button
                  type="button"
                  onClick={() => {
                    setAdditionalTests((current) =>
                      current.filter((item) => item.testId !== editingAdditionalTestId)
                    );
                    setEditingAdditionalTestId(null);
                    setIsAdditionalModalOpen(false);
                  }}
                  className="h-10 rounded-lg border border-dark-border bg-dark-panel px-4 text-sm text-[#F85149] transition-colors hover:border-[#F85149] hover:bg-[#F85149]/10"
                >
                  Удалить
                </button>
              ) : (
                <span className="text-xs text-text-muted">Из библиотеки, не копия</span>
              )}

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdditionalModalOpen(false);
                    setEditingAdditionalTestId(null);
                  }}
                  className="h-10 rounded-lg border border-dark-border bg-dark-panel px-4 text-sm text-text-main hover:bg-dark-hover"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={addAdditionalTest}
                  disabled={
                    modalTestId === null ||
                    (editingAdditionalTestId === null && additionalTestOptions.length === 0)
                  }
                  className="h-10 rounded-lg bg-accent px-5 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {editingAdditionalTestId !== null ? 'Сохранить' : 'Добавить'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { TestingDetails };