import { apiRequest } from './client';

export type TestingStatus = 'draft' | 'published' | 'archived' | 'deleted';

export interface TestingSummary {
  id: number;
  name: string;
  description: string | null;
  status: TestingStatus;
  start_date?: string | null;
  end_date?: string | null;
  invite_code?: string | null;
  invite_url?: string | null;
}

export interface TestingTest {
  id: number;
  test_id: number;
  is_entry: boolean;
  order_index: number;
  time_limit_test: number;
  passing_score: number;
}

export interface TestingTransition {
  id: number;
  from_testing_test_id: number;
  to_testing_test_id: number;
  min_score: number;
  max_score: number | null;
}

export interface TestingDetail extends TestingSummary {
  tests: TestingTest[];
  transitions: TestingTransition[];
}

export interface TestingCreatePayload {
  name: string;
  description: string | null;
  start_date?: string | null;
  end_date?: string | null;
  tests: {
    test_id: number;
    is_entry: boolean;
    order_index: number;
    time_limit_test: number;
    passing_score: number;
  }[];
  transitions: {
    from_index: number;
    to_index: number;
    min_score: number;
    max_score: number | null;
  }[];
}

export interface TestingUpdatePayload {
  name?: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface TestingTransitionRange {
  min_score: number;
  max_score: number | null;
}

export interface TestingTestAddPayload {
  test_id: number;
  is_entry?: boolean;
  order_index?: number;
  time_limit_test?: number;
  passing_score?: number;
  incoming_transitions?: (TestingTransitionRange & { from_testing_test_id: number })[];
  outgoing_transitions?: (TestingTransitionRange & { to_testing_test_id: number })[];
}

export interface TestingTestOrderPayload {
  items: {
    testing_test_id: number;
    order_index: number;
    is_entry: boolean;
  }[];
  transitions?: (TestingTransitionRange & {
    from_testing_test_id: number;
    to_testing_test_id: number;
  })[];
}

export const getTestings = (options: {
  search?: string;
  statuses?: TestingStatus[];
  signal?: AbortSignal;
} = {}) => {
  const params = new URLSearchParams();
  if (options.search?.trim()) params.set('search', options.search.trim());
  options.statuses?.forEach((status) => params.append('status', status));
  const query = params.toString();
  return apiRequest<TestingSummary[]>(
    `/testings${query ? `?${query}` : ''}`,
    { signal: options.signal },
  );
};

export const getTesting = (testingId: number) =>
  apiRequest<TestingDetail>(`/testings/${testingId}`);

export const createTesting = (testing: TestingCreatePayload) =>
  apiRequest<TestingDetail>('/testings', {
    method: 'POST',
    body: JSON.stringify(testing),
  });

export const copyTesting = (testingId: number) =>
  apiRequest<TestingDetail>(`/testings/${testingId}`, { method: 'POST' });

export const updateTesting = (testingId: number, update: TestingUpdatePayload) =>
  apiRequest<TestingSummary>(`/testings/${testingId}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  });

export const deleteTesting = (testingId: number) =>
  apiRequest<TestingSummary>(`/testings/${testingId}`, { method: 'DELETE' });

export const regenerateInviteLink = (testingId: number) =>
  apiRequest<TestingSummary>(`/testings/${testingId}/regenerate-link`, { method: 'POST' });

export interface JoinTestingResult {
  assignment_id: number;
  testing_id: number;
  testing_name: string;
  status: string;
  already_joined: boolean;
}

export const joinTestingByInvite = (inviteCode: string) =>
  apiRequest<JoinTestingResult>(`/testings/join/${encodeURIComponent(inviteCode)}`, { method: 'POST' });

export const publishTesting = (testingId: number) =>
  apiRequest<TestingSummary>(`/testings/${testingId}/publish`, { method: 'POST' });

export const archiveTesting = (testingId: number) =>
  apiRequest<TestingSummary>(`/testings/${testingId}/archive`, { method: 'POST' });

export const addTestToTesting = (testingId: number, test: TestingTestAddPayload) =>
  apiRequest<TestingDetail>(`/testings/${testingId}/tests`, {
    method: 'POST',
    body: JSON.stringify(test),
  });

export const reorderTestingTests = (
  testingId: number,
  order: TestingTestOrderPayload,
) =>
  apiRequest<TestingDetail>(`/testings/${testingId}/tests/order`, {
    method: 'PUT',
    body: JSON.stringify(order),
  });

export const removeTestFromTesting = (testingId: number, testOrStepId: number) =>
  apiRequest<{ detail: string }>(
    `/testings/${testingId}/tests/${testOrStepId}`,
    { method: 'DELETE' },
  );
