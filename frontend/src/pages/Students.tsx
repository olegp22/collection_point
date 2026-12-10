
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Upload } from 'lucide-react';

type StudentStatus = 'passed' | 'waiting' | 'failed';

interface Student {
  id: number;
  name: string;
  email: string;
  campaign: string;
  mainScore: number;
  mainStatus: StudentStatus;
  additionalStatus: 'none' | 'assigned' | 'passed' | 'failed';
  additionalScore?: number;
  resultStatus: StudentStatus;
}

const studentsData: Student[] = [
  {
    id: 1,
    name: 'Петров Алексей',
    email: 'petrov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 85,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
  },
  {
    id: 2,
    name: 'Иванова Мария',
    email: 'ivanova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 55,
    mainStatus: 'failed',
    additionalStatus: 'assigned',
    resultStatus: 'waiting',
  },
  {
    id: 3,
    name: 'Сидоров Кирилл',
    email: 'sidorov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 92,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
  },
  {
    id: 4,
    name: 'Козлов Дмитрий',
    email: 'kozlov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 62,
    mainStatus: 'failed',
    additionalStatus: 'passed',
    additionalScore: 78,
    resultStatus: 'passed',
  },
  {
    id: 5,
    name: 'Морозова Лидия',
    email: 'morozova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 48,
    mainStatus: 'failed',
    additionalStatus: 'failed',
    additionalScore: 55,
    resultStatus: 'failed',
  },
  {
    id: 6,
    name: 'Орлов Игорь',
    email: 'orlov@mail.ru',
    campaign: 'QA-инженеры',
    mainScore: 88,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
  },
];

const statusLabels: Record<StudentStatus, string> = {
  passed: 'Прошёл',
  waiting: 'ожидание',
  failed: 'не прошёл',
};

const StatusBadge = ({
  status,
  children,
}: {
  status: StudentStatus | 'assigned';
  children: React.ReactNode;
}) => {
  const styles = {
    passed: 'bg-[#12271F] text-[#3FB950]',
    waiting: 'bg-[#332B19] text-[#D29922]',
    failed: 'bg-[#351D24] text-[#F85149]',
    assigned: 'bg-[#251E35] text-[#BC8CFF]',
  };

  return (
    <span
      className={`inline-flex min-w-0 w-full max-w-35 items-center gap-1.5 rounded px-2 py-1 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
};

const StatCard = ({
  title,
  value,
  description,
  color = 'text-text-main',
}: {
  title: string;
  value: string;
  description: string;
  color?: string;
}) => (
  <div className="flex min-h-24 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3.5">
    <h2 className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
      {title}
    </h2>

    <p className={`text-2xl font-semibold ${color}`}>
      {value}
    </p>

    <p className="text-xs text-text-muted">
      {description}
    </p>
  </div>
);

export const Students = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredStudents = useMemo(() => {
    return studentsData.filter((student) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        student.name.toLowerCase().includes(searchValue) ||
        student.email.toLowerCase().includes(searchValue);

      const matchesCampaign =
        campaignFilter === 'all' ||
        student.campaign === campaignFilter;

      const matchesStatus =
        statusFilter === 'all' ||
        student.resultStatus === statusFilter;

      return matchesSearch && matchesCampaign && matchesStatus;
    });
  }, [search, campaignFilter, statusFilter]);

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (file) {
      // Здесь можно подключить обработку CSV/XLSX.
      console.log('Выбран файл:', file.name);
    }

    event.target.value = '';
  };

  return (
    <div className="flex h-full min-h-0 flex-col p-4 md:p-5 lg:p-6">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-400 flex-col">

        {/* Заголовок */}
        <div className="mb-4 flex shrink-0 items-start justify-between gap-3">

          <div>
            <h1 className="text-2xl font-semibold text-text-main">
              Студенты
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              Все, кто проходил или назначен на тестирования
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-dark-border bg-dark-panel px-3 text-xs text-text-main transition-colors hover:bg-dark-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Импорт
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImport}
            className="hidden"
          />

        </div>

        {/* Статистика */}
        <section className="mb-4 grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">

          <StatCard
            title="Всего"
            value="312"
            description="в 4 кампаниях"
          />

          <StatCard
            title="Прошли"
            value="248"
            description="79.5%"
            color="text-[#3FB950]"
          />

          <StatCard
            title="Ждут доп."
            value="23"
            description="назначен, не пройден"
            color="text-[#BC8CFF]"
          />

          <StatCard
            title="Не прошли"
            value="41"
            description="всего"
            color="text-[#F85149]"
          />

        </section>

        {/* Поиск и фильтры */}
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2.5">

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск имени или email..."
            className="h-9 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent sm:w-68"
          />

          {/* Фильтр кампании */}
          <div className="relative">
            <select
              value={campaignFilter}
              onChange={(event) => setCampaignFilter(event.target.value)}
              className="h-9 w-33 appearance-none cursor-pointer rounded-lg border border-dark-border bg-input-bg pl-3 pr-8 text-sm text-text-main outline-none focus:border-accent"
            >
              <option value="all">Кампания</option>
              <option value="Набор аналитиков">Аналитики</option>
              <option value="QA-инженеры">QA-инженеры</option>
              <option value="Стажёры-разработчики">Разработчики</option>
            </select>

            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          </div>

          {/* Фильтр статуса */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-9 w-27 appearance-none cursor-pointer rounded-lg border border-dark-border bg-input-bg pl-3 pr-8 text-sm text-text-main outline-none focus:border-accent"
            >
              <option value="all">Статус</option>
              <option value="passed">Прошёл</option>
              <option value="waiting">Ожидание</option>
              <option value="failed">Не прошёл</option>
            </select>

            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          </div>

          <span className="ml-auto whitespace-nowrap text-xs text-text-muted">
            Показано {filteredStudents.length} из {studentsData.length}
          </span>

        </div>

        {/* Таблица */}
        <div className="min-h-0 w-full flex-1 overflow-auto">

          <table className="w-full min-w-225 border-collapse text-left">

            <colgroup>
              <col className="w-12" />
              <col className="w-[23%]" />
              <col className="w-[19%]" />
              <col className="w-[19%]" />
              <col className="w-[15%]" />
              <col className="w-[15%]" />
              <col className="w-10" />
            </colgroup>

            <thead className="sticky top-0 z-10 bg-dark-panel">

              <tr className="h-9 border-b border-dark-border text-[11px] font-semibold uppercase tracking-wider text-text-muted">

                <th className="bg-dark-panel px-3"></th>

                <th className="bg-dark-panel px-3">
                  Студент
                </th>

                <th className="bg-dark-panel px-3">
                  Кампания
                </th>

                <th className="bg-dark-panel px-3">
                  Результат осн.
                </th>

                <th className="bg-dark-panel px-3">
                  Доп. тест
                </th>

                <th className="bg-dark-panel px-3">
                  Итог
                </th>

                <th className="bg-dark-panel px-2"></th>

              </tr>

            </thead>

            <tbody className="divide-y divide-dark-hover">

              {filteredStudents.map((student) => (

                <tr
                  key={student.id}
                  onClick={() => navigate(`/results/${student.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      navigate(`/results/${student.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  className="h-14 cursor-pointer transition-colors hover:bg-dark-panel focus-visible:bg-dark-panel outline-none"
                >

                  {/* Выбор */}
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Выбрать ${student.name}`}
                      onClick={(event) => event.stopPropagation()}
                      className="h-4 w-4 cursor-pointer accent-accent"
                    />
                  </td>

                  {/* Студент */}
                  <td className="px-3 py-2">

                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-text-main">
                        {student.name}
                      </span>

                      <span className="text-xs text-text-muted">
                        {student.email}
                      </span>
                    </div>

                  </td>

                  {/* Кампания */}
                  <td className="px-3 py-2">
                    <span className="text-xs text-text-main">
                      {student.campaign}
                    </span>
                  </td>

                  {/* Основной тест */}
                  <td className="px-3 py-2">

                    <StatusBadge status={student.mainStatus}>
                      {student.mainScore} б. · {statusLabels[student.mainStatus]}
                    </StatusBadge>

                  </td>

                  {/* Дополнительный тест */}
                  <td className="px-3 py-2">

                    {student.additionalStatus === 'none' && (
                      <span className="text-sm text-text-muted">
                        —
                      </span>
                    )}

                    {student.additionalStatus === 'assigned' && (
                      <StatusBadge status="assigned">
                        назначен
                      </StatusBadge>
                    )}

                    {student.additionalStatus === 'passed' && (
                      <StatusBadge status="passed">
                        пройден · {student.additionalScore}
                      </StatusBadge>
                    )}

                    {student.additionalStatus === 'failed' && (
                      <StatusBadge status="failed">
                        не пройден · {student.additionalScore}
                      </StatusBadge>
                    )}

                  </td>

                  {/* Итог */}
                  <td className="px-3 py-2">

                    <StatusBadge status={student.resultStatus}>
                      {student.resultStatus === 'passed' &&
                        student.additionalStatus === 'passed'
                        ? 'Прошёл (доп.)'
                        : statusLabels[student.resultStatus]}
                    </StatusBadge>

                  </td>

                  {/* Переход */}
                  <td className="px-2 py-2 text-center">
                    <ChevronRight className="h-4 w-4 text-text-muted" />
                  </td>

                </tr>

              ))}

              {/* Пустое состояние */}
              {filteredStudents.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-16 text-center"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-3xl">🔎</span>

                      <p className="text-sm font-medium text-text-main">
                        Студенты не найдены
                      </p>

                      <p className="text-xs text-text-muted">
                        Измените условия поиска или фильтры
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setCampaignFilter('all');
                          setStatusFilter('all');
                        }}
                        className="mt-2 text-xs text-accent hover:underline"
                      >
                        Сбросить фильтры
                      </button>
                    </div>
                  </td>
                </tr>
              )}

            </tbody>

          </table>

        </div>

      </div>
    </div>
  );
};
