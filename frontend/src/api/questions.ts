import { apiRequest } from './client';
import type { QuestionCreatePayload } from './tests';

export type QuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'text_input'
  | 'matching'
  | 'ordering'
  | 'parameterized_task';

export interface QuestionSummary {
  id: number;
  text: string | null;
  type: QuestionType;
}

export interface AnswerOption {
  id: number;
  value: string;
  is_correct: boolean;
}

export interface AnswerOptionUpdate {
  value?: string;
  is_correct?: boolean;
}

export interface MatchingPairAnswerCreate {
  left_value: string;
  right_value: string;
}

export type QuestionAnswerCreate =
  | { value: string; is_correct?: boolean }
  | MatchingPairAnswerCreate;

export type CreatedQuestionAnswer =
  | AnswerOption
  | {
      id: number;
      left_item: MatchingItem;
      right_item: MatchingItem;
    };

export interface MatchingItem {
  id: number;
  value: string;
}

export interface MatchingPair {
  id: number;
  left_item_id: number;
  right_item_id: number;
}

export interface OrderingItem {
  id: number;
  value: string;
  correct_position: number;
}

export interface TaskParameter {
  id: number;
  name: string;
  min_value: number | null;
  max_value: number | null;
}

export type QuestionDetails =
  | {
      id: number;
      text: string | null;
      type: 'single_choice' | 'multiple_choice' | 'text_input';
      answer_options: AnswerOption[];
    }
  | {
      id: number;
      text: string | null;
      type: 'matching';
      left_items: MatchingItem[];
      right_items: MatchingItem[];
      pairs: MatchingPair[];
    }
  | {
      id: number;
      text: string | null;
      type: 'ordering';
      ordering_items: OrderingItem[];
    }
  | {
      id: number;
      text: string | null;
      type: 'parameterized_task';
      parameterized_task: {
        id: number;
        template: string;
        answer_formula: string;
        parameters: TaskParameter[];
      } | null;
    };

export const getAllQuestions = (options: {
  types?: QuestionType[];
  search?: string;
  signal?: AbortSignal;
} = {}) => {
  const params = new URLSearchParams();
  options.types?.forEach((type) => params.append('type', type));
  if (options.search?.trim()) params.set('search', options.search.trim());
  const query = params.toString();
  return apiRequest<QuestionSummary[]>(
    `/questions/get_all_questions${query ? `?${query}` : ''}`,
    { signal: options.signal },
  );
};

export const createQuestion = (question: QuestionCreatePayload) =>
    apiRequest<QuestionDetails>('/questions/create_questoin', {
      method: 'POST',
      body: JSON.stringify(question),
    });

export const getQuestion = (questionId: number) =>
  apiRequest<QuestionDetails>(`/questions/get_question/${questionId}`);

export const updateQuestion = (
  questionId: number,
  question: QuestionCreatePayload,
) =>
  apiRequest<QuestionDetails>(`/questions/update_question/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify(question),
  });

export const deleteQuestion = (questionId: number) =>
  apiRequest<{ detail: string }>(`/questions/delete_question/${questionId}`, {
    method: 'DELETE',
  });

export const createQuestionAnswer = (
  questionId: number,
  answer: QuestionAnswerCreate,
) =>
  apiRequest<CreatedQuestionAnswer>(`/questions/${questionId}/answers`, {
    method: 'POST',
    body: JSON.stringify(answer),
  });

export const updateAnswer = (answerId: number, update: AnswerOptionUpdate) =>
  apiRequest<AnswerOption>(`/answers/${answerId}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  });

export const deleteAnswer = (answerId: number) =>
  apiRequest<{ detail: string }>(`/answers/${answerId}`, {
    method: 'DELETE',
  });
