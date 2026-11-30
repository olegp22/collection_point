from typing import Annotated, Literal, Union
from pydantic import BaseModel, ConfigDict, Field
from decimal import Decimal

from app.models.enums import GradingMode


class QuestionInTest(BaseModel):
    question_id: int
    is_required: bool#обезательный ли ворос
    mode: GradingMode
    max_score: Decimal
    penalty_per_error: Decimal = Field(default=0)
    order_questions: int

class TestCreate(BaseModel):
    title: str
    description: str
    instruction: str
    specialty: str
    question_in_test: list[QuestionInTest]


class QuestionInTestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    question_id: int
    is_required: bool
    mode: GradingMode
    max_score: Decimal = Field(validation_alias="max_score_question")
    penalty_per_error: Decimal
    order_questions: int


class TestCreateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    instruction: str | None
    specialty: str | None
    question_in_test: list[QuestionInTestResponse] = Field(validation_alias="question_links")

class AllTestsResponse(BaseModel):
    id: int
    title: str
    description: str
    instruction: str
    specialty: str

