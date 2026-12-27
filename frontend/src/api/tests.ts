import { apiRequest } from './client';
import type { Question } from '../data/questionBank';
import { validateParameterizedFormula } from '../data/questionBank';

export interface TestSummary {
  id: number;
  title: string;
  description: string | null;
  instruction: string | null;
  specialty: string | null;
}

export interface TestQuestionLink {
  question_id: number;
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
  order_questions: number;
}

export interface TestDetails extends TestSummary {
  question_in_test: TestQuestionLink[];
}

export interface TestCreatePayload {
  title: string;
  description: string;
  instruction: string;
  specialty: string;
  question_in_test: {
    question_id: number;
    is_required: boolean;
    mode: 'all_or_nothing' | 'partial_credit';
    max_score: number;
    penalty_per_error: number;
    order_questions: number;
  }[];
}

export interface TestQuestionAddPayload {
  question_id?: number;
  question?: QuestionCreatePayload;
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
  order_questions?: number;
}

export type QuestionCreatePayload =
  | {
      type: 'single_choice';
      text: string;
      options: { value: string; is_correct: boolean }[];
    }
  | {
      type: 'multiple_choice';
      text: string;
      options: { value: string; is_correct: boolean }[];
    }
  | {
      type: 'matching';
      text: string;
      left_items: { value: string }[];
      right_items: { value: string }[];
    }
  | {
      type: 'ordering';
      text: string;
      items: { value: string; correct_position: number }[];
    }
  | {
      type: 'text_input';
      text: string;
      correct_answers: string[];
    }
  | {
      type: 'parameterized_task';
      text: string;
      template: string;
      answer_formula: string;
      parameters: { name: string; min_value: number; max_value: number }[];
    };

export interface TestQuestionUpdatePayload {
  is_required?: boolean;
  mode?: 'all_or_nothing' | 'partial_credit';
  max_score?: number;
  penalty_per_error?: number;
  order_questions?: number;
}

export interface TestQuestionsOrderPayload {
  items: { question_id: number; order_questions: number }[];
}

export const getTests = (options: {
  search?: string;
  specialty?: string;
  signal?: AbortSignal;
} = {}) => {
  const params = new URLSearchParams();
  if (options.search?.trim()) params.set('search', options.search.trim());
  if (options.specialty?.trim()) params.set('specialty', options.specialty.trim());
  const query = params.toString();
  return apiRequest<TestSummary[]>(
    `/tests/get_all_tests${query ? `?${query}` : ''}`,
    { signal: options.signal },
  );
};

export const getTest = (testId: number) =>
  apiRequest<TestDetails>(`/tests/get_test/${testId}`);

export const createTest = (test: TestCreatePayload) =>
  apiRequest<TestSummary & { question_in_test: TestCreatePayload['question_in_test'] }>(
    '/tests/create_test',
    {
      method: 'POST',
      body: JSON.stringify(test),
    },
  );

export const addQuestionToTest = (
  testId: number,
  question: TestQuestionAddPayload,
) =>
  apiRequest<TestQuestionLink>(`/tests/${testId}/questions`, {
    method: 'POST',
    body: JSON.stringify(question),
  });

export const updateTestQuestion = (
  testId: number,
  questionId: number,
  update: TestQuestionUpdatePayload,
) =>
  apiRequest<TestQuestionLink>(`/tests/${testId}/questions/${questionId}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  });

export const reorderTestQuestions = (
  testId: number,
  order: TestQuestionsOrderPayload,
) =>
  apiRequest<TestQuestionLink[]>(`/tests/${testId}/questions/order`, {
    method: 'PUT',
    body: JSON.stringify(order),
  });

export const removeQuestionFromTest = (testId: number, questionId: number) =>
  apiRequest<{ detail: string }>(
    `/tests/${testId}/questions/${questionId}`,
    { method: 'DELETE' },
  );

export const deleteTest = (testId: number) =>
  apiRequest<{ detail: string }>(`/tests/delete_test/${testId}`, {
    method: 'DELETE',
  });


export type CreateTestInput = Omit<TestCreatePayload, 'question_in_test'>;
export type CreatedTest = Awaited<ReturnType<typeof createTest>>;

/**
 * The form uses its own question model. This adapter keeps that model intact
 * and translates it to the contracts exposed by the current backend.
 */
export const questionToApiPayload = (
  question: Question,
): QuestionCreatePayload => {
  switch (question.type) {
    case 'single':
      return {
        type: 'single_choice',
        text: question.text,
        options: question.answers.map((answer) => ({
          value: answer.text,
          is_correct: answer.correct,
        })),
      };
    case 'multiple':
      return {
        type: 'multiple_choice',
        text: question.text,
        options: question.answers.map((answer) => ({
          value: answer.text,
          is_correct: answer.correct,
        })),
      };
    case 'text': {
      // TextAnswerQuestionEditor edits the first answer as the single
      // expected answer, regardless of the flag inherited from another type.
      const expectedAnswer = question.answers[0];
      return {
        type: 'text_input',
        text: question.text,
        correct_answers: expectedAnswer ? [expectedAnswer.text] : [],
      };
    }
    case 'matching':
      return {
        type: 'matching',
        text: question.text,
        left_items: question.pairs.map((pair) => ({ value: pair.left })),
        right_items: question.pairs.map((pair) => ({ value: pair.right })),
      };
    case 'sequence':
      return {
        type: 'ordering',
        text: question.text,
        items: question.sequenceItems.map((item, index) => ({
          value: item.text,
          correct_position: index + 1,
        })),
      };
    case 'parameterized':
      return {
        type: 'parameterized_task',
        text: question.text,
        template: question.text,
        answer_formula: question.parameterizedTask?.answerFormula ?? '',
        parameters: (question.parameterizedTask?.parameters ?? []).map(
          (parameter) => ({
            name: parameter.name,
            min_value: parameter.minimum,
            max_value: parameter.maximum,
          }),
        ),
      };
  }
};

/**
 * Validate the rules enforced by the backend before creating the test. This
 * avoids leaving an empty test behind for the most common form mistakes.
 */
export const validateQuestionForCreation = (
  question: Question,
  index: number,
): string | null => {
  const label = `Вопрос ${index + 1}`;

  if (!question.text.trim()) {
    return `${label}: заполните текст.`;
  }

  switch (question.type) {
    case 'single':
    case 'multiple': {
      if (question.answers.length < 2) {
        return `${label}: добавьте не менее двух вариантов ответа.`;
      }
      if (question.answers.some((answer) => !answer.text.trim())) {
        return `${label}: заполните все варианты ответа.`;
      }

      const correctAnswers = question.answers.filter(
        (answer) => answer.correct,
      ).length;
      if (question.type === 'single' && correctAnswers !== 1) {
        return `${label}: выберите ровно один правильный ответ.`;
      }
      if (question.type === 'multiple' && correctAnswers === 0) {
        return `${label}: выберите хотя бы один правильный ответ.`;
      }
      return null;
    }
    case 'text':
      return question.answers[0]?.text.trim()
        ? null
        : `${label}: укажите правильный ответ.`;
    case 'matching':
      if (question.pairs.length === 0) {
        return `${label}: добавьте хотя бы одну пару.`;
      }
      return question.pairs.some(
        (pair) => !pair.left.trim() || !pair.right.trim(),
      )
        ? `${label}: заполните обе части каждой пары.`
        : null;
    case 'sequence':
      if (question.sequenceItems.length < 2) {
        return `${label}: добавьте не менее двух элементов.`;
      }
      return question.sequenceItems.some((item) => !item.text.trim())
        ? `${label}: заполните все элементы последовательности.`
        : null;
    case 'parameterized': {
      const task = question.parameterizedTask;
      if (!task) return `${label}: настройте параметризованную задачу.`;
      if (!task.answerFormula.trim()) {
        return `${label}: укажите формулу правильного ответа.`;
      }

      const names = task.parameters.map((parameter) => parameter.name.trim());
      if (names.some((name) => !name)) {
        return `${label}: укажите имя каждого параметра.`;
      }
      if (new Set(names).size !== names.length) {
        return `${label}: имена параметров не должны повторяться.`;
      }
      if (
        task.parameters.some(
          (parameter) => parameter.minimum > parameter.maximum,
        )
      ) {
        return `${label}: минимальное значение не может быть больше максимального.`;
      }

      const formulaValidation = validateParameterizedFormula(
        task.answerFormula,
        task.parameters,
      );
      if (formulaValidation.missingParameters.length > 0) {
        return `${label}: формула содержит неизвестные параметры.`;
      }
      if (formulaValidation.hasInvalidSyntax) {
        return `${label}: формула содержит синтаксическую ошибку.`;
      }
      return null;
    }
  }

  return null;
};

export class TestCreationError extends Error {
  readonly testId: number;
  readonly addedQuestions: number;

  constructor(message: string, testId: number, addedQuestions: number) {
    super(message);
    this.name = 'TestCreationError';
    this.testId = testId;
    this.addedQuestions = addedQuestions;
  }
}

/**
 * The current create-test endpoint accepts existing question ids, while the
 * add-question endpoint also accepts an inline question. Use those two
 * existing endpoints instead of changing the backend contract.
 */
export const createTestWithQuestions = async (
  test: CreateTestInput,
  questions: Question[],
): Promise<CreatedTest> => {
  if (questions.length === 0) {
    throw new Error('Добавьте хотя бы один вопрос.');
  }

  for (let index = 0; index < questions.length; index += 1) {
    const validationError = validateQuestionForCreation(questions[index], index);
    if (validationError) throw new Error(validationError);
  }

  // Build every payload before the first request so a mapping error cannot
  // leave a partially created test behind.
  const questionPayloads = questions.map(questionToApiPayload);
  const createdTest = await createTest({
    ...test,
    question_in_test: [],
  });

  let addedQuestions = 0;
  const addedLinks: TestQuestionLink[] = [];
  try {
    for (let index = 0; index < questions.length; index += 1) {
      const question = questions[index];
      const link = await addQuestionToTest(createdTest.id, {
        question: questionPayloads[index],
        is_required: question.required,
        mode: 'all_or_nothing',
        max_score: question.points,
        penalty_per_error: 0,
        order_questions: index + 1,
      });
      addedLinks.push(link);
      addedQuestions += 1;
    }
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : 'Неизвестная ошибка сервера.';
    throw new TestCreationError(
      `Тест №${createdTest.id} создан, но не удалось добавить вопрос ${addedQuestions + 1}: ${detail}`,
      createdTest.id,
      addedQuestions,
    );
  }

  return { ...createdTest, question_in_test: addedLinks };
};
