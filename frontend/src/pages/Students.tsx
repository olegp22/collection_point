import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Upload } from 'lucide-react';

import { mockStudentsData } from '../data/students';

type StatusFilter = 'all' | 'passed' | 'waiting' | 'failed';
type StatusType = 'passed' | 'waiting' | 'failed';

const BADGE_STYLES: Record<StatusType, string> = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
};

const STATUS_OPTIONS = [
  { value: 'passed', label: 'Прошёл' },
  { value: 'waiting', label: 'Ожидание' },
  { value: 'failed', label: 'Не прошёл' },
];

const STATS = [
  { label: 'Всего', value: 0, sub: 'нет данных', color: 'text-text-main' },
  { label: 'Прошли', value: 0, sub: 'нет данных', color: 'text-[#3FB950]' },
  { label: 'Ждут доп.', value: 0, sub: 'нет данных', color: 'text-[#BC8CFF]' },
  { label: 'Не прошли', value: 0, sub: 'нет данных', color: 'text-[#F85149]' },
];

const mainStatus = (s: string) =>
  s === 'passed'
    ? { type: 'passed' as const, label: 'прошёл' }
    : { type: 'failed' as const, label: 'не прошёл' };

const additionalStatus = (s: string, score?: number) => {
  if (s === 'passed') return { type: 'passed' as const, label: `пройден · ${score ?? 0}` };
  if (s === 'assigned') return { type: 'waiting' as const, label: 'назначен' };
  if (s === 'failed') return { type: 'failed' as const, label: `не пройден · ${score ?? 0}` };
  return null;
};

const totalStatus = (s: string) =>
  s === 'passed'
    ? { type: 'passed' as const, label: 'Прошёл' }
    : s === 'waiting'
      ? { type: 'waiting' as const, label: 'Ожидание' }
      : { type: 'failed' as const, label: 'Не прошёл' };

const StatusBadge = ({ status, label }: { status: StatusType; label: string }) => (
  <span className={`inline-flex min-w-27.5 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${BADGE_STYLES[status]}`}>
    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
    {label}
  </span>
);

//compact=true → pr-8 / right-2.5 (для статуса), иначе pr-9 / right-3 (для кампании)
const Select = ({
  value,
  onChange,
  placeholder,
  options,
  compact = false,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: readonly { value: string; label: string }[];
  compact?: boolean;
  className?: string;
}) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 ${className} appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 ${compact ? 'pr-8' : 'pr-9'} text-sm text-text-main outline-none focus:border-accent`}
    >
      <option value="all">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
    <ChevronDown className={`pointer-events-none absolute ${compact ? 'right-2.5' : 'right-3'} top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted`} />
  </div>
);

export const Students = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const campaignOptions = useMemo(
    () => Array.from(new Set(mockStudentsData.map((s) => s.campaign))).map((c) => ({ value: c, label: c })),
    []
  );

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    return mockStudentsData.filter(
      (s) =>
        (s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) &&
        (campaignFilter === 'all' || s.campaign === campaignFilter) &&
        (statusFilter === 'all' || s.resultStatus === statusFilter)
    );
  }, [search, campaignFilter, statusFilter]);

  return (
    <div className="flex h-full min-h-0 flex-col p-4 md:p-5 lg:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-400 flex-1 flex-col">

        {/*заголовок*/}
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-text-main">Студенты</h1>
            <p className="mt-1 text-xs text-text-muted">Все, кто проходил или назначен на тестирования</p>
          </div>
          <button
            type="button"
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-dark-border bg-dark-panel px-3 text-xs text-text-main transition-colors hover:bg-dark-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Импорт
          </button>
        </div>

        {/*статистика*/}
        <section className="mb-4 grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="flex min-h-25 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">{s.label}</p>
              <p className={`text-2xl font-semibold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-text-muted">{s.sub}</p>
            </div>
          ))}
        </section>

        {/*поиск и фильтры*/}
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск имени или email..."
            className="h-9 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent sm:w-75"
          />
          <Select
            value={campaignFilter}
            onChange={setCampaignFilter}
            placeholder="Кампания"
            options={campaignOptions}
            className="w-36"
          />
          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as StatusFilter)}
            placeholder="Статус"
            options={STATUS_OPTIONS}
            compact
            className="w-28"
          />
          <div className="ml-auto whitespace-nowrap text-xs text-text-muted">
            Показано {filteredStudents.length} из {mockStudentsData.length}
          </div>
        </div>

        {/*таблица*/}
        <div className="min-h-0 w-full flex-1 overflow-auto">
          <table className="w-full min-w-225 border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-dark-panel">
              <tr className="h-9 border-b border-dark-border text-xs uppercase tracking-wider text-text-muted">
                <th className="w-10 bg-dark-panel px-3" />
                {['Студент', 'Кампания', 'Результат осн.', 'Доп. тест', 'Итог'].map((h) => (
                  <th key={h} className="bg-dark-panel px-3 font-semibold">{h}</th>
                ))}
                <th className="w-10 bg-dark-panel px-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-hover">
              {filteredStudents.map((student) => {
                const main = mainStatus(student.mainStatus);
                const extra = additionalStatus(student.additionalStatus, student.additionalScore);
                const total = totalStatus(student.resultStatus);
                const totalLabel =
                  student.resultStatus === 'passed' && student.additionalStatus === 'passed'
                    ? 'Прошёл (доп.)'
                    : total.label;

                return (
                  <tr
                    key={student.id}
                    onClick={() => navigate(`/students/${student.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/students/${student.id}`);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    className="h-14 cursor-pointer border-b border-dark-hover transition-colors hover:bg-dark-panel focus-visible:outline-none focus-visible:bg-dark-panel"
                  >
                    <td className="px-3">
                      <input
                        type="checkbox"
                        aria-label={`Выбрать ${student.name}`}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 cursor-pointer accent-accent"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text-main">{student.name}</span>
                        <span className="text-xs text-text-muted">{student.email}</span>
                      </div>
                    </td>
                    <td className="px-3 text-xs text-text-main">{student.campaign}</td>
                    <td className="px-3">
                      <StatusBadge status={main.type} label={`${student.mainScore} б · ${main.label}`} />
                    </td>
                    <td className="px-3">
                      {extra ? (
                        <StatusBadge status={extra.type} label={extra.label} />
                      ) : (
                        <span className="text-sm text-text-muted">—</span>
                      )}
                    </td>
                    <td className="px-3">
                      <StatusBadge status={total.type} label={totalLabel} />
                    </td>
                    <td className="px-3 text-center">
                      <span className="text-lg text-text-muted transition-colors group-hover:text-accent">›</span>
                    </td>
                  </tr>
                );
              })}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-text-muted">
                    {mockStudentsData.length === 0 ? 'Пока нет студентов' : 'Студенты не найдены'}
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