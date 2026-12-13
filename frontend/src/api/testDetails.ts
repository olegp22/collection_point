import { getQuestion } from './questions';
import { getTest, type QuestionCreatePayload, type TestQuestionLink } from './tests';
import type { TestQuestion } from '../data/testsLibrary';

export const getTestQuestion = async (
  link: TestQuestionLink,
): Promise<TestQuestion> => {
  const question = await getQuestion(link.question_id);
  const common = {
    id: question.id,
    text: question.text ?? '',
    points: Number(link.max_score),
    isRequired: link.is_required,
    mode: link.mode,
    penaltyPerError: Number(link.penalty_per_error),
  };

  switch (question.type) {
    case 'single_choice':
      return {
        ...common,
        type: 'single',
        isEditable: true,
        options: question.answer_options.map((option) => ({
          id: String(option.id),
          text: option.value,
          isCorrect: option.is_correct,
        })),
      };
    case 'multiple_choice':
      return {
        ...common,
        type: 'multiple',
        isEditable: true,
        options: question.answer_options.map((option) => ({
          id: String(option.id),
          text: option.value,
          isCorrect: option.is_correct,
        })),
      };
    case 'text_input':
      return {
        ...common,
        type: 'text_input',
        isEditable: true,
        options: [],
        correctAnswers: question.answer_options
          .filter((option) => option.is_correct)
          .map((option) => option.value),
      };
    case 'matching':
      return {
        ...common,
        type: 'matching',
        isEditable: true,
        options: [],
        pairs: question.left_items.map((left) => {
          const pair = question.pairs.find((item) => item.left_item_id === left.id);
          const right = question.right_items.find((item) => item.id === pair?.right_item_id);
          return {
            id: String(pair?.id ?? left.id),
            left: left.value,
            right: right?.value ?? '',
          };
        }),
      };
    case 'ordering':
      return {
        ...common,
        type: 'sequence',
        isEditable: true,
        options: [],
        sequenceItems: [...question.ordering_items]
          .sort((left, right) => left.correct_position - right.correct_position)
          .map((item) => ({ id: String(item.id), text: item.value })),
      };
    case 'parameterized_task':
      return {
        ...common,
        type: 'parameterized_task',
        isEditable: true,
        options: [],
        parameterizedTask: question.parameterized_task
          ? {
              template: question.parameterized_task.template,
              answerFormula: question.parameterized_task.answer_formula,
              parameters: question.parameterized_task.parameters.map((parameter) => ({
                name: parameter.name,
                minValue: parameter.min_value ?? 0,
                maxValue: parameter.max_value ?? 0,
              })),
            }
          : null,
      };
  }
};

export const toQuestionCreatePayload = (
  question: TestQuestion,
): QuestionCreatePayload | null => {
  if (question.isEditable === false) return null;

  switch (question.type) {
    case 'single':
      return {
        type: 'single_choice',
        text: question.text,
        options: question.options.map((option) => ({
          value: option.text,
          is_correct: option.isCorrect,
        })),
      };
    case 'multiple':
      return {
        type: 'multiple_choice',
        text: question.text,
        options: question.options.map((option) => ({
          value: option.text,
          is_correct: option.isCorrect,
        })),
      };
    case 'matching':
      return {
        type: 'matching',
        text: question.text,
        left_items: (question.pairs ?? []).map((pair) => ({ value: pair.left })),
        right_items: (question.pairs ?? []).map((pair) => ({ value: pair.right })),
      };
    case 'sequence':
      return {
        type: 'ordering',
        text: question.text,
        items: (question.sequenceItems ?? []).map((item, index) => ({
          value: item.text,
          correct_position: index + 1,
        })),
      };
    case 'text_input':
      return {
        type: 'text_input',
        text: question.text,
        correct_answers: (question.correctAnswers ?? [])
          .map((answer) => answer.trim())
          .filter(Boolean),
      };
    case 'parameterized_task':
      return {
        type: 'parameterized_task',
        text: question.text,
        template: question.parameterizedTask?.template ?? '',
        answer_formula: question.parameterizedTask?.answerFormula ?? '',
        parameters: (question.parameterizedTask?.parameters ?? []).map((parameter) => ({
          name: parameter.name,
          min_value: parameter.minValue,
          max_value: parameter.maxValue,
        })),
      };
  }
};

export const getTestDetails = async (testId: number) => {
  const test = await getTest(testId);
  const questions = await Promise.all(
    [...test.question_in_test]
      .sort((left, right) => left.order_questions - right.order_questions)
      .map((link) => getTestQuestion(link)),
  );

  return { test, questions };
};
