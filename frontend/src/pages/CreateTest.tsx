import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { mockSpecialities } from '../data/specialities';

//константы с классами (убирают дублирование)
const inputClass = "h-9 w-full rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent";
const textareaClass = "w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent";
const labelClass = "mb-1.5 block text-xs text-text-muted";

//мини-компонент для обертки поля
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className={labelClass}>{label}</label>
    {children}
  </div>
);

export const CreateTest = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedReturnTo = searchParams.get('returnTo');
  const returnTo = requestedReturnTo === '/testing/new' ? '/testing/new' : '/tests';

  const [title, setTitle] = useState('');
  const [speciality, setSpeciality] = useState(mockSpecialities[0]?.value ?? '');
  const [description, setDescription] = useState('');
  const [step, setStep] = useState(1);

  const steps = ['Основное', 'Вопросы', 'Оценка', 'Публикация'];

  const handleFinish = () => {
    navigate(returnTo);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-dark-bg">
      {/*верхняя панель*/}
      <div className="flex h-15 shrink-0 items-center border-b border-dark-hover px-6 md:px-8">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="font-semibold text-text-main">testcore</span>
          <span className="text-[#484F58]">›</span>
          <button type="button" onClick={() => navigate(returnTo)} className="text-text-muted hover:text-text-main">
            Тесты
          </button>
          <span className="text-[#484F58]">›</span>
          <span className="text-text-main">Новый тест</span>
        </div>
      </div>

      {/*этапы создания*/}
      <div className="flex h-12.5 shrink-0 items-center border-b border-dark-border bg-dark-panel px-5 md:px-8">
        <div className="mx-auto grid w-full max-w-262.5 grid-cols-4">
          {steps.map((item, index) => {
            const stepNumber = index + 1;
            const isActive = step === stepNumber;
            const isCompleted = step > stepNumber;

            return (
              <div key={item} className={`flex items-center gap-2.5 px-3 ${index !== 3 ? 'border-r border-dark-border' : ''}`}>
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                  isCompleted ? 'bg-[#123D25] text-[#3FB950]' : 
                  isActive ? 'bg-accent font-semibold text-dark-bg' : 
                  'border border-dark-border bg-[#1C2128] text-[#6E7681]'
                }`}>
                  {isCompleted ? '✓' : stepNumber}
                </div>
                <span className={`text-xs ${isActive ? 'font-semibold text-text-main' : 'text-text-muted'}`}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/*основное содержимое*/}
      <div className="min-h-0 flex-1 overflow-auto px-5 pb-5 pt-6 md:px-8">
        <div className="mx-auto max-w-278.75">
          <h1 className="mb-1 text-xl font-semibold text-text-main">Основное о тесте</h1>
          <p className="mb-5 text-xs text-text-muted">Название, специальность, описание</p>

          {step === 1 ? (
            <div className="max-w-full space-y-4">
              <Field label="Название *">
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Введите название теста" className={inputClass} />
              </Field>

              <Field label="Специальность *">
                <select value={speciality} onChange={(e) => setSpeciality(e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Выберите специальность</option>
                  {mockSpecialities.map((item) => (
                    <option key={item.id} value={item.value}>{item.title}</option>
                  ))}
                </select>
              </Field>

              <Field label="Описание">
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Введите описание теста" rows={4} className={textareaClass} />
              </Field>
            </div>
          ) : (
            <div className="rounded-lg border border-dark-border bg-dark-panel p-5">
              <h2 className="text-sm font-semibold text-text-main">{steps[step - 1]}</h2>
              <p className="mt-2 text-xs text-text-muted">Следующий этап создания теста будет реализован отдельно.</p>
            </div>
          )}

          {/*кнопки*/}
          <div className="mt-7 flex items-center justify-between">
            <button
              type="button"
              onClick={() => step === 1 ? navigate(returnTo) : setStep(step - 1)}
              className="h-8.5 rounded-lg border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              {step === 1 ? 'Отмена' : '← Назад'}
            </button>

            <button
              type="button"
              disabled={step === 1 && (!title.trim() || !speciality)}
              onClick={() => step === 4 ? handleFinish() : setStep(step + 1)}
              className="h-8.5 rounded-lg bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {step === 4 ? 'Завершить' : 'Далее →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};