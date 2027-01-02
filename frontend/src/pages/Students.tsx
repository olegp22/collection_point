import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';

import { ApiError } from '../api/client';
import {
  getTestingResults,
  type TestingResultSummary,
} from '../api/results';

interface StudentRow {
  id: string;
  name: string;
  email: string;
}

const getStudentRow = (result: TestingResultSummary): StudentRow => {
  const name = [
    result.user.surname,
    result.user.name,
    result.user.patronymic,
  ].filter(Boolean).join(' ');

  return {
    id: result.user.id,
    name,
    email: result.user.email,
  };
};

export const Students = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadStudents = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const results: TestingResultSummary[] = [];
        const pageSize = 500;
        let offset = 0;

        while (true) {
          const page = await getTestingResults({
            offset,
            limit: pageSize,
            signal: controller.signal,
          });
          results.push(...page);
          if (page.length < pageSize) break;
          offset += pageSize;
        }

        const latestByStudent = new Map<string, TestingResultSummary>();
        for (const result of results) {
          if (!latestByStudent.has(result.user.id)) {
            latestByStudent.set(result.user.id, result);
          }
        }

        if (!controller.signal.aborted) {
          setStudents(Array.from(latestByStudent.values()).map(getStudentRow));
        }
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof ApiError
            ? loadError.message
            : 'Не удалось загрузить список участников тестирований',
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadStudents();
    return () => controller.abort();
  }, []);

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(q) || student.email.toLowerCase().includes(q),
    );
  }, [students, search]);

  return (
    <div className="flex h-full min-h-0 flex-col p-4 md:p-5 lg:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-400 flex-1 flex-col">

        {/*заголовок*/}
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-text-main">Студенты</h1>
            <p className="mt-1 text-xs text-text-muted">Участники, начавшие прохождение тестирований</p>
          </div>
          <button
            type="button"
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-dark-border bg-dark-panel px-3 text-xs text-text-main transition-colors hover:bg-dark-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Импорт
          </button>
        </div>

        {/*поиск*/}
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск имени или email..."
            className="h-9 w-full rounded-lg border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent sm:w-75"
          />
          <div className="ml-auto whitespace-nowrap text-xs text-text-muted">
            Показано {filteredStudents.length} из {students.length}
          </div>
        </div>

        {/*таблица*/}
        <div className="min-h-0 w-full flex-1 overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-dark-panel">
              <tr className="h-9 border-b border-dark-border text-xs uppercase tracking-wider text-text-muted">
                <th className="bg-dark-panel px-3 font-semibold">Студент</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-hover">
              {filteredStudents.map((student) => {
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
                    <td className="px-3 py-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text-main">{student.name}</span>
                        <span className="text-xs text-text-muted">{student.email}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {error && (
                <tr>
                  <td className="py-12 text-center text-sm text-text-muted">
                    {error}
                  </td>
                </tr>
              )}
              {!error && isLoading && (
                <tr>
                  <td className="py-12 text-center text-sm text-text-muted">
                    Загружаем участников тестирований…
                  </td>
                </tr>
              )}
              {!error && !isLoading && filteredStudents.length === 0 && (
                <tr>
                  <td className="py-12 text-center text-sm text-text-muted">
                    {students.length === 0 ? 'Пока никто не начал тестирование' : 'Студенты не найдены'}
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