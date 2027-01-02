import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import GradingMode, QuestionType, TestingAttemptStatus


class ResultUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    surname: str
    patronymic: str | None
    email: str


class ResultStep(BaseModel):
    id: int
    test_id: int
    test_title: str
    order_index: int
    is_entry: bool


class TestResultSummary(BaseModel):
    attempt_id: uuid.UUID
    testing_test_id: int | None
    test_id: int
    test_title: str
    attempt_number: int
    status: Literal["in_progress", "completed"]
    total_score: Decimal | None
    max_score: Decimal
    passing_score: Decimal | None
    is_entry: bool | None
    order_index: int | None
    percent: Decimal | None
    passed: bool | None
    started_at: datetime | None
    completed_at: datetime | None


class TestingResultSummary(BaseModel):
    attempt_id: uuid.UUID
    testing_id: int
    testing_name: str
    user: ResultUser
    status: TestingAttemptStatus
    current_step: ResultStep | None
    last_attempted_step: ResultStep | None
    completed_steps: int
    started_at: datetime | None
    finished_at: datetime | None
    total_score: Decimal
    max_score: Decimal
    test_results: list[TestResultSummary] = Field(default_factory=list)


class TestingResultDetail(TestingResultSummary):
    pass


class AnswerItem(BaseModel):
    id: int | None
    value: str | None


class OrderingResultItem(BaseModel):
    item: AnswerItem
    position: int | None


class MatchingResultItem(BaseModel):
    left_item: AnswerItem
    right_item: AnswerItem


class ParticipantAnswer(BaseModel):
    selected_options: list[AnswerItem] = Field(default_factory=list)
    text: str | None = None
    ordering: list[OrderingResultItem] = Field(default_factory=list)
    matching: list[MatchingResultItem] = Field(default_factory=list)
    generated_parameters: dict | None = None
    numeric_answer: Decimal | None = None


class QuestionAnswerResult(BaseModel):
    question_id: int
    text: str | None
    type: QuestionType
    correct_answers: list[str] = Field(default_factory=list)
    score: Decimal | None
    is_correct: bool | None
    max_score: Decimal | None
    grading_mode: GradingMode | None
    penalty_per_error: Decimal | None
    grading_description: str
    answer: ParticipantAnswer | None


class TestAnswersDetail(TestResultSummary):
    testing_attempt_id: uuid.UUID | None
    testing_id: int
    testing_name: str
    user: ResultUser
    questions: list[QuestionAnswerResult]
