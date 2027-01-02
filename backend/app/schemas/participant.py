import uuid
from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel

from app.models.enums import (
    AssignmentSource,
    AssignmentStatus,
    TestingAttemptStatus,
    TestingStatus,
)
from app.schemas.preview import (
    PreviewQuestionItem,
    QuestionAnswerInput,
    QuestionResultItem,
)


class MyAssignmentItem(BaseModel):
    assignment_id: int
    testing_id: int | None
    testing_name: str | None
    testing_description: str | None
    testing_status: TestingStatus | None
    start_date: date | None
    end_date: date | None
    testing_test_id: int | None
    test_id: int | None
    test_title: str | None
    test_description: str | None
    test_instruction: str | None
    source: AssignmentSource
    status: AssignmentStatus
    created_at: datetime | None
    active_attempt_id: uuid.UUID | None = None


class StartTestingAttemptRequest(BaseModel):
    invite_code: str | None = None


class TestingAttemptResponse(BaseModel):
    id: uuid.UUID
    testing_id: int
    testing_name: str
    status: TestingAttemptStatus
    current_testing_test_id: int | None
    current_test_id: int | None
    current_test_title: str | None
    started_at: datetime | None
    finished_at: datetime | None


class StartTestAttemptRequest(BaseModel):
    testing_attempt_id: uuid.UUID


class TestAttemptStateResponse(BaseModel):
    attempt_id: uuid.UUID
    testing_attempt_id: uuid.UUID | None
    testing_id: int
    testing_test_id: int | None
    test_id: int
    test_title: str
    description: str | None
    instruction: str | None
    attempt_number: int
    attempts_limit: int
    max_score: Decimal
    started_at: datetime | None
    completed_at: datetime | None
    time_limit_minutes: int
    remaining_seconds: int | None
    is_finished: bool
    questions: list[PreviewQuestionItem]


class SaveAnswerResponse(BaseModel):
    attempt_id: uuid.UUID
    question_id: int
    saved: bool = True


class FinishTestAttemptResponse(BaseModel):
    attempt_id: uuid.UUID
    testing_attempt_id: uuid.UUID | None
    testing_id: int
    test_id: int
    total_score: Decimal
    max_score: Decimal
    percent: Decimal
    passing_score: int
    passed: bool
    question_results: list[QuestionResultItem]
    next_testing_test_id: int | None
    next_test_id: int | None
    can_retry: bool
    testing_finished: bool
