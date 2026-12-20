from decimal import Decimal
from pydantic import BaseModel, Field

from app.models.enums import GradingMode, QuestionType, TestingStatus


# --- Схемы предпросмотра шага (GET /testings/{testingId}/admin-preview) ---

class PreviewOptionItem(BaseModel):
    id: int
    value: str


class PreviewQuestionItem(BaseModel):
    question_id: int
    text: str | None
    type: QuestionType
    is_required: bool
    mode: GradingMode
    max_score: Decimal
    penalty_per_error: Decimal
    order_questions: int
    options: list[PreviewOptionItem] = Field(default_factory=list)
    left_items: list[PreviewOptionItem] = Field(default_factory=list)
    right_items: list[PreviewOptionItem] = Field(default_factory=list)
    ordering_items: list[PreviewOptionItem] = Field(default_factory=list)
    rendered_template: str | None = None
    generated_parameters: dict[str, int] | None = None


class AdminPreviewStepResponse(BaseModel):
    testing_id: int
    testing_name: str
    testing_status: TestingStatus
    testing_test_id: int
    test_id: int
    test_title: str
    description: str | None
    instruction: str | None
    order_index: int
    is_entry: bool
    time_limit_test: int
    passing_score: int
    questions: list[PreviewQuestionItem]


# --- Схемы отправки ответов (POST /testings/{testingId}/admin-preview/submit) ---

class OrderingAnswerInput(BaseModel):
    item_id: int
    position: int


class MatchingAnswerInput(BaseModel):
    left_item_id: int
    right_item_id: int


class QuestionAnswerInput(BaseModel):
    question_id: int
    selected_option_ids: list[int] | None = None
    text: str | None = None
    ordering: list[OrderingAnswerInput] | None = None
    matching: list[MatchingAnswerInput] | None = None
    numeric_answer: Decimal | None = None
    generated_parameters: dict[str, int | float] | None = None


class AdminPreviewSubmitRequest(BaseModel):
    testing_test_id: int
    answers: list[QuestionAnswerInput]


class QuestionResultItem(BaseModel):
    question_id: int
    score: Decimal
    max_score: Decimal
    is_correct: bool


class AdminPreviewSubmitResponse(BaseModel):
    testing_id: int
    testing_test_id: int
    test_id: int
    total_score: Decimal
    max_score: Decimal
    percent: Decimal
    passing_score: int
    passed: bool
    question_results: list[QuestionResultItem]
    next_testing_test_id: int | None
    next_test_id: int | None
    testing_finished: bool
