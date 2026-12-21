import { useState, type FormEvent } from 'react';

import { ApiError } from '../api/client';
import { createQuestion, type QuestionDetails, type QuestionType } from '../api/questions';
import type { QuestionCreatePayload } from '../api/tests';

type QuestionDraft = {
  type: QuestionType;
  text: string;
  options: { value: string; is_correct: boolean }[];
  correctAnswers: string;
  leftItems: string[];
  rightItems: string[];
  orderingItems: string[];
  template: string;
  answerFormula: string;
  parameters: { name: string; minValue: string; maxValue: string }[];
};


const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'single_choice', label: 'Один ответ' },
  { value: 'multiple_choice', label: 'Несколько ответов' },
  { value: 'text_input', label: 'Текстовый ответ' },
  { value: 'matching', label: 'Соотнесение' },
  { value: 'ordering', label: 'Последовательность' },
  { value: 'parameterized_task', label: 'Параметризованная задача' },
];

const fieldClass =
  'w-full rounded-lg border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent';

const makeEmptyDraft = (): QuestionDraft => ({
  type: 'single_choice',
  text: '',
  options: [
    { value: '', is_correct: true },
    { value: '', is_correct: false },
  ],
  correctAnswers: '',
  leftItems: [''],
  rightItems: [''],
  orderingItems: ['', ''],
  template: '',
  answerFormula: '',
  parameters: [],
});

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;


export const QuestionCreateForm = ({
  onCreated,
  onCancel,
}: {
  onCreated: (question: QuestionDetails) => void;
  onCancel: () => void;
}) => {
  const [draft, setDraft] = useState<QuestionDraft>(makeEmptyDraft);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const updateDraft = <K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.text.trim();
    if (!text) return;

    let payload: QuestionCreatePayload;

    switch (draft.type) {
      case 'single_choice':
      case 'multiple_choice':
        payload = {
          type: draft.type,
          text,
          options: draft.options.map((option) => ({
            value: option.value.trim(),
            is_correct: option.is_correct,
          })),
        };
        break;
      case 'text_input':
        payload = {
          type: 'text_input',
          text,
          correct_answers: draft.correctAnswers
            .split(/\r?\n/)
            .map((answer) => answer.trim())
            .filter(Boolean),
        };
        break;
      case 'matching':
        payload = {
          type: 'matching',
          text,
          left_items: draft.leftItems.map((value) => ({ value: value.trim() })),
          right_items: draft.rightItems.map((value) => ({ value: value.trim() })),
        };
        break;
      case 'ordering':
        payload = {
          type: 'ordering',
          text,
          items: draft.orderingItems.map((value, index) => ({
            value: value.trim(),
            correct_position: index + 1,
          })),
        };
        break;
      case 'parameterized_task':
        payload = {
          type: 'parameterized_task',
          text,
          template: draft.template,
          answer_formula: draft.answerFormula,
          parameters: draft.parameters.map((parameter) => ({
            name: parameter.name.trim(),
            min_value: Number(parameter.minValue),
            max_value: Number(parameter.maxValue),
          })),
        };
        break;
    }

    setFormError('');
    setIsSaving(true);
    try {
      const created = await createQuestion(payload);
      setDraft(makeEmptyDraft());
      onCreated(created);
    } catch (requestError) {
      setFormError(
        errorMessage(
          requestError,
          'Не удалось создать вопрос. Проверьте данные и попробуйте ещё раз.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
          <form onSubmit={handleSubmit} className="rounded-lg border border-dark-border bg-dark-panel p-5">
              {formError && (
                <p role="alert" className="mb-4 rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72]">
                  {formError}
                </p>
              )}
              <div className="mb-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm text-text-muted">
                  Тип вопроса
                  <select
                    value={draft.type}
                    onChange={(event) => updateDraft('type', event.target.value as QuestionType)}
                    className={`${fieldClass} mt-1`}
                  >
                    {questionTypes.map((type) => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-text-muted">
                  Текст вопроса *
                  <input
                    required
                    value={draft.text}
                    onChange={(event) => updateDraft('text', event.target.value)}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
              </div>
  
              {(draft.type === 'single_choice' || draft.type === 'multiple_choice') && (
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-medium">Варианты ответа</h2>
                    <button
                      type="button"
                      onClick={() => updateDraft('options', [...draft.options, { value: '', is_correct: false }])}
                      className="text-sm text-accent"
                    >
                      + Добавить вариант
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {draft.options.map((option, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          type={draft.type === 'single_choice' ? 'radio' : 'checkbox'}
                          name="new-question-correct-answer"
                          checked={option.is_correct}
                          onChange={(event) =>
                            updateDraft(
                              'options',
                              draft.options.map((item, itemIndex) => ({
                                ...item,
                                is_correct:
                                  draft.type === 'single_choice'
                                    ? itemIndex === index
                                    : itemIndex === index
                                      ? event.target.checked
                                      : item.is_correct,
                              })),
                            )
                          }
                          aria-label={`Правильный вариант ${index + 1}`}
                          className="h-4 w-4 accent-accent"
                        />
                        <input
                          required
                          value={option.value}
                          onChange={(event) =>
                            updateDraft(
                              'options',
                              draft.options.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, value: event.target.value } : item,
                              ),
                            )
                          }
                          placeholder={`Вариант ${index + 1}`}
                          className={fieldClass}
                        />
                        {draft.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => updateDraft('options', draft.options.filter((_, itemIndex) => itemIndex !== index))}
                            aria-label={`Удалить вариант ${index + 1}`}
                            className="px-2 text-lg text-[#FF7B72]"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
  
              {draft.type === 'text_input' && (
                <label className="mb-4 block text-sm text-text-muted">
                  Допустимые ответы (каждый с новой строки)
                  <textarea
                    rows={4}
                    value={draft.correctAnswers}
                    onChange={(event) => updateDraft('correctAnswers', event.target.value)}
                    className={`${fieldClass} mt-1`}
                  />
                </label>
              )}
  
              {draft.type === 'matching' && (
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-medium">Пары</h2>
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft('leftItems', [...draft.leftItems, '']);
                        updateDraft('rightItems', [...draft.rightItems, '']);
                      }}
                      className="text-sm text-accent"
                    >
                      + Добавить пару
                    </button>
                  </div>
                  {draft.leftItems.map((left, index) => (
                    <div key={index} className="mb-2 grid grid-cols-2 gap-2">
                      <input
                        required
                        value={left}
                        onChange={(event) =>
                          updateDraft('leftItems', draft.leftItems.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
                        }
                        placeholder="Левая сторона"
                        className={fieldClass}
                      />
                      <input
                        required
                        value={draft.rightItems[index] ?? ''}
                        onChange={(event) =>
                          updateDraft('rightItems', draft.rightItems.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
                        }
                        placeholder="Правая сторона"
                        className={fieldClass}
                      />
                    </div>
                  ))}
                </div>
              )}
  
              {draft.type === 'ordering' && (
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-medium">Элементы в правильном порядке</h2>
                    <button
                      type="button"
                      onClick={() => updateDraft('orderingItems', [...draft.orderingItems, ''])}
                      className="text-sm text-accent"
                    >
                      + Добавить элемент
                    </button>
                  </div>
                  {draft.orderingItems.map((value, index) => (
                    <input
                      key={index}
                      required
                      value={value}
                      onChange={(event) =>
                        updateDraft('orderingItems', draft.orderingItems.map((item, itemIndex) => itemIndex === index ? event.target.value : item))
                      }
                      placeholder={`Элемент ${index + 1}`}
                      className={`${fieldClass} mb-2`}
                    />
                  ))}
                </div>
              )}
  
              {draft.type === 'parameterized_task' && (
                <div className="mb-4 grid gap-3 md:grid-cols-2">
                  <label className="text-sm text-text-muted">
                    Шаблон задачи
                    <textarea
                      required
                      rows={3}
                      value={draft.template}
                      onChange={(event) => updateDraft('template', event.target.value)}
                      className={`${fieldClass} mt-1`}
                    />
                  </label>
                  <label className="text-sm text-text-muted">
                    Формула ответа
                    <textarea
                      required
                      rows={3}
                      value={draft.answerFormula}
                      onChange={(event) => updateDraft('answerFormula', event.target.value)}
                      className={`${fieldClass} mt-1`}
                    />
                  </label>
                  <div className="md:col-span-2">
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-sm font-medium">Параметры</h2>
                      <button
                        type="button"
                        onClick={() => updateDraft('parameters', [...draft.parameters, { name: '', minValue: '0', maxValue: '1' }])}
                        className="text-sm text-accent"
                      >
                        + Добавить параметр
                      </button>
                    </div>
                    {draft.parameters.map((parameter, index) => (
                      <div key={index} className="mb-2 grid grid-cols-[2fr_1fr_1fr_auto] gap-2">
                        <input
                          value={parameter.name}
                          onChange={(event) =>
                            updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))
                          }
                          placeholder="Имя"
                          className={fieldClass}
                        />
                        <input
                          type="number"
                          value={parameter.minValue}
                          onChange={(event) =>
                            updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, minValue: event.target.value } : item))
                          }
                          aria-label={`Минимум для ${parameter.name || `параметра ${index + 1}`}`}
                          className={fieldClass}
                        />
                        <input
                          type="number"
                          value={parameter.maxValue}
                          onChange={(event) =>
                            updateDraft('parameters', draft.parameters.map((item, itemIndex) => itemIndex === index ? { ...item, maxValue: event.target.value } : item))
                          }
                          aria-label={`Максимум для ${parameter.name || `параметра ${index + 1}`}`}
                          className={fieldClass}
                        />
                        <button
                          type="button"
                          onClick={() => updateDraft('parameters', draft.parameters.filter((_, itemIndex) => itemIndex !== index))}
                          aria-label={`Удалить параметр ${index + 1}`}
                          className="px-2 text-lg text-[#FF7B72]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
  
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:opacity-50"
                >
                  {isSaving ? 'Создаём...' : 'Создать вопрос'}
                </button>
              </div>
            </form>
  );
};
