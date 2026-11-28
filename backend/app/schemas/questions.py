from app.models.enums import QuestionType

from typing import Annotated, Literal, Union
from pydantic import BaseModel, Field


class OptionCreate(BaseModel):
    value: str
    is_correct: bool = False


class SingleChoiceCreate(BaseModel):
    text: str
    type: Literal["single_choice"]
    options: list[OptionCreate]


class MultipleChoiceCreate(BaseModel):
    text: str
    type: Literal["multiple_choice"]
    options: list[OptionCreate]


class TextInputCreate(BaseModel):
    text: str
    type: Literal["text_input"]
    correct_answers: list[str]


class MatchingItemCreate(BaseModel):
    value: str


class MatchingCreate(BaseModel):
    text: str
    type: Literal["matching"]
    left_items: list[MatchingItemCreate]
    right_items: list[MatchingItemCreate]


class OrderingItemCreate(BaseModel):
    value: str
    correct_position: int


class OrderingCreate(BaseModel):
    text: str
    type: Literal["ordering"]
    items: list[OrderingItemCreate]


class TaskParameterCreate(BaseModel):
    name: str
    min_value: float
    max_value: float


class ParameterizedTaskCreate(BaseModel):
    text: str
    type: Literal["parameterized_task"]
    template: str
    answer_formula: str
    parameters: list[TaskParameterCreate]


QuestionCreate = Annotated[
    Union[
        SingleChoiceCreate,
        MultipleChoiceCreate,
        TextInputCreate,
        MatchingCreate,
        OrderingCreate,
        ParameterizedTaskCreate
    ],
    Field(discriminator="type")
]

class ResponseQuestions(BaseModel):
    id: int
    question: QuestionCreate