import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Search,
  ChevronDown,
  MoreVertical,
} from 'lucide-react';

import { mockTestsData } from '../data/tests';
import { EmptyState } from '../components/EmptyState';

const StatusBadge = ({
  type,
  label,
}: {
  type: 'active' | 'draft' | 'archive';
  label: string;
}) => {
  const styles = {
    active: 'bg-[#12271F] text-[#3FB950]',
    draft: 'bg-dark-hover text-text-muted',
    archive: 'bg-dark-hover text-text-muted',
  };

  return (
    <div className={`flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium min-w-31.25 ${styles[type]}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${type === 'active' ? 'bg-[#3FB950]' : 'bg-text-muted'}`} />
      {label}
    </div>
  );
};

//вынесенный компонент для фильтров (убирает дублирование)
const FilterSelect = ({ value, onChange, placeholder, options, className = '' }: any) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`appearance-none h-9 bg-input-bg border border-dark-border rounded-lg pl-3 pr-8 text-sm text-text-main outline-none focus:border-accent cursor-pointer ${className}`}
    >
      <option value="">{placeholder}</option>
      {options.map((opt: any) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
    <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
  </div>
);

//данные для фильтров
const statusOptions = [
  { value: 'active', label: 'Активно' },
  { value: 'draft', label: 'Черновик' },
  { value: 'archive', label: 'Архив' },
];
const specialityOptions = [
  { value: 'Аналитик', label: 'Аналитик' },
  { value: 'Программист', label: 'Программист' },
  { value: 'QA', label: 'QA' },
  { value: 'Тимлид', label: 'Тимлид' },
];
const periodOptions = [
  { value: 'week', label: 'Последняя неделя' },
  { value: 'month', label: 'Последний месяц' },
  { value: 'year', label: 'Последний год' },
];

//данные для шапки таблицы
const tableHeaders = [
  { label: '', className: 'w-11.25' },
  { label: 'Название кампании', className: '' },
  { label: 'Состав', className: 'w-40' },
  { label: 'Статус', className: 'w-37.5' },
  { label: 'Прошли', className: 'w-25' },
  { label: 'Дедлайн', className: 'w-35' },
  { label: '', className: 'w-11.25' },
];

export const Home = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [specialityFilter, setSpecialityFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  //фильтрация кампаний
  const filteredTests = useMemo(() => {
    return mockTestsData.filter((test) => {
      const searchValue = search.toLowerCase().trim();
      const matchesSearch = test.title.toLowerCase().includes(searchValue) || test.subtitle.toLowerCase().includes(searchValue);
      const matchesStatus = !statusFilter || test.statusType === statusFilter;
      const matchesSpeciality = !specialityFilter || test.subtitle.includes(specialityFilter);

      return matchesSearch && matchesStatus && matchesSpeciality;
    });
  }, [search, statusFilter, specialityFilter]);

  //сброс фильтров
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setSpecialityFilter('');
    setPeriodFilter('');
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 md:p-6">
      <div className="max-w-[1600px] w-full mx-auto flex-1 min-h-0 flex flex-col">

        {/*заголовок*/}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 shrink-0">
          <div>
            <h1 className="text-2xl font-semibold text-text-main mb-1">Тестирования</h1>
            <p className="text-sm text-text-muted">Кампании: основной тест + дополнительные по условию</p>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="border border-dark-border bg-dark-panel hover:bg-dark-hover text-text-main px-3 py-2 rounded-lg text-sm transition-colors">
              Отчёт
            </button>
            <button type="button" onClick={() => navigate('/testing/new')} className="bg-accent hover:bg-[#388BFD] text-dark-bg font-semibold px-3 py-2 rounded-lg text-sm transition-colors">
              + Новое тестирование
            </button>
          </div>
        </div>

        {/*поиск и фильтры*/}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {/*поиск*/}
            <div className="relative w-full sm:w-75">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E7681]" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Поиск кампании..."
                className="w-full h-9 bg-input-bg border border-dark-border rounded-lg pl-9 pr-3 text-sm text-text-main placeholder:text-[#6E7681] outline-none focus:border-accent"
              />
            </div>

            {/*фильтры (используют FilterSelect)*/}
            <FilterSelect value={statusFilter} onChange={setStatusFilter} placeholder="Статус" options={statusOptions} className="w-27" />
            <FilterSelect value={specialityFilter} onChange={setSpecialityFilter} placeholder="Спец." options={specialityOptions} className="w-24.5" />
            <FilterSelect value={periodFilter} onChange={setPeriodFilter} placeholder="Период" options={periodOptions} className="w-28.5" />
          </div>

          <div className="text-xs text-text-muted whitespace-nowrap">
            Показано {filteredTests.length} из {mockTestsData.length}
          </div>
        </div>

        {/*таблица и пустые состояния*/}
        <div className="flex-1 min-h-0 w-full overflow-auto">
          
          {mockTestsData.length === 0 ? (
            <EmptyState
              icon="📋"
              title="Пока нет тестирований"
              description="Создайте первую кампанию: выберите основной тест и добавьте дополнительные по условию."
              actions={<button type="button" onClick={() => navigate('/testing/new')} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]">+ Новое тестирование</button>}
              hint="⌘N"
            />
          ) : filteredTests.length === 0 ? (
            <EmptyState
              icon="🔎"
              title="Ничего не найдено"
              description="По заданным фильтрам нет результатов. Попробуйте изменить условия поиска."
              actions={<button type="button" onClick={resetFilters} className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover">Сбросить фильтры</button>}
              hint="Активных фильтров: 3"
            />
          ) : (
            /*таблица кампаний*/
            <table className="w-full min-w-237.5 text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="border-b border-dark-border text-xs text-text-muted uppercase tracking-wider">
                  {tableHeaders.map((header, idx) => (
                    <th key={idx} className={`py-2.5 px-3 bg-dark-panel ${header.label ? 'font-semibold' : ''} ${header.className}`}>
                      {header.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-dark-hover">
                {filteredTests.map((test) => (
                  <tr
                    key={test.id}
                    onClick={() => navigate(`/testing/${test.id}`)}
                    onKeyDown={(event) => { if (event.key === 'Enter') navigate(`/testing/${test.id}`); }}
                    tabIndex={0}
                    role="button"
                    className="group hover:bg-dark-panel transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3">
                      <input type="checkbox" aria-label={`Выбрать ${test.title}`} onClick={(event) => event.stopPropagation()} className="w-4 h-4 accent-accent cursor-pointer" />
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text-main">{test.title}</span>
                        <span className="text-xs text-text-muted">{test.subtitle}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-sm text-text-main whitespace-nowrap">{test.composition}</td>

                    <td className="py-2.5 px-3">
                      <StatusBadge type={test.statusType} label={test.status} />
                    </td>

                    <td className="py-2.5 px-3 text-sm text-text-main">{test.passed}</td>

                    <td className="py-2.5 px-3 text-sm text-text-muted whitespace-nowrap">{test.endDate}</td>

                    <td className="py-2.5 px-3 text-right">
                      <button type="button" aria-label={`Действия: ${test.title}`} onClick={(event) => event.stopPropagation()} className="text-text-muted hover:text-white transition-colors">
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};