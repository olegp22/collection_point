from app.models.enums import QuestionType

from typing import Annotated, Literal, Union
from pydantic import BaseModel, ConfigDict, Field

class OptionCreate(BaseModel):
    value: str
    is_correct: bool = False


class MatchingPairAnswerCreate(BaseModel):
    left_value: str
    right_value: str


AnswerCreate = Union[OptionCreate, MatchingPairAnswerCreate]


class AnswerOptionUpdate(BaseModel):
    value: str | None = None
    is_correct: bool | None = None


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




class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Вложенные элементы ---

class AnswerOptionResponse(ORMModel):
    id: int
    value: str
    is_correct: bool


class MatchingItemResponse(ORMModel):
    id: int
    value: str


class MatchingPairResponse(ORMModel):
    id: int
    left_item_id: int
    right_item_id: int


class MatchingPairCreatedResponse(ORMModel):
    id: int
    left_item: MatchingItemResponse
    right_item: MatchingItemResponse


AnswerCreatedResponse = Union[AnswerOptionResponse, MatchingPairCreatedResponse]


class OrderingItemResponse(ORMModel):
    id: int
    value: str
    correct_position: int


class TaskParameterResponse(ORMModel):
    id: int
    name: str
    min_value: float | None
    max_value: float | None


class ParameterizedTaskDataResponse(ORMModel):
    id: int
    template: str
    answer_formula: str
    parameters: list[TaskParameterResponse]


# --- Полные ответы по типам вопросов ---

class QuestionShortResponse(ORMModel):
    """Короткий ответ для списка всех вопросов (get_all_questions)."""
    id: int
    text: str | None
    type: QuestionType


class ChoiceQuestionResponse(ORMModel):
    id: int
    text: str | None
    type: Literal["single_choice", "multiple_choice", "text_input"]
    answer_options: list[AnswerOptionResponse]


class MatchingQuestionResponse(ORMModel):
    id: int
    text: str | None
    type: Literal["matching"]
    left_items: list[MatchingItemResponse]
    right_items: list[MatchingItemResponse]
    pairs: list[MatchingPairResponse]


class OrderingQuestionResponse(ORMModel):
    id: int
    text: str | None
    type: Literal["ordering"]
    ordering_items: list[OrderingItemResponse]


class ParameterizedQuestionResponse(ORMModel):
    id: int
    text: str | None
    type: Literal["parameterized_task"]
    parameterized_task: ParameterizedTaskDataResponse | None


QuestionResponse = Annotated[
    Union[
        ChoiceQuestionResponse,
        MatchingQuestionResponse,
        OrderingQuestionResponse,
        ParameterizedQuestionResponse,
    ],
    Field(discriminator="type"),
]


class ChoiceAnswersResponse(ORMModel):
    type: Literal["single_choice", "multiple_choice", "text_input"]
    answer_options: list[AnswerOptionResponse]


class MatchingAnswersResponse(ORMModel):
    type: Literal["matching"]
    left_items: list[MatchingItemResponse]
    right_items: list[MatchingItemResponse]
    pairs: list[MatchingPairResponse]


class OrderingAnswersResponse(ORMModel):
    type: Literal["ordering"]
    ordering_items: list[OrderingItemResponse]


class ParameterizedAnswersResponse(ORMModel):
    type: Literal["parameterized_task"]
    parameterized_task: ParameterizedTaskDataResponse | None


QuestionAnswersResponse = Annotated[
    Union[
        ChoiceAnswersResponse,
        MatchingAnswersResponse,
        OrderingAnswersResponse,
        ParameterizedAnswersResponse,
    ],
    Field(discriminator="type"),
]