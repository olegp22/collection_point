import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { QuestionBank } from './QuestionBank';
import {
  getQuestionBank,
  saveQuestionBank,
  type QuestionBankEntry,
} from '../data/questionBank';

//банк вопросов как на дизайн-ветке: тот же компонент, но открывается по маршруту /questions
export const QuestionBankPage = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<QuestionBankEntry[]>(getQuestionBank);

  const persist = (nextEntries: QuestionBankEntry[]) => {
    saveQuestionBank(nextEntries);
    setEntries(nextEntries);
  };

  const handleArchive = (ids: string[], archived: boolean) => {
    const selected = new Set(ids);
    persist(
      entries.map((entry) =>
        selected.has(entry.id)
          ? { ...entry, archived, updatedAt: new Date().toISOString() }
          : entry,
      ),
    );
  };

  const handleDelete = (ids: string[]) => {
    if (!window.confirm(`Удалить выбранные вопросы (${ids.length})?`)) return;

    const selected = new Set(ids);
    persist(entries.filter((entry) => !selected.has(entry.id)));
  };

  return (
    <QuestionBank
      entries={entries}
      onClose={() => navigate('/tests')}
      onNewQuestion={() => navigate('/tests/new')}
      onAddToTest={() => navigate('/tests')}
      onArchive={handleArchive}
      onDelete={handleDelete}
    />
  );
};
