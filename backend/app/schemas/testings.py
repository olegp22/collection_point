from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import TestingStatus


class TestingTestCreate(BaseModel):
    test_id: int
    is_entry: bool = False
    order_index: int = Field(default=1, gt=0)
    time_limit_test: int = Field(default=0, ge=0)
    passing_score: int = Field(default=0, ge=0)


class TestingTransitionCreate(BaseModel):
    from_index: int = Field(ge=0)
    to_index: int = Field(ge=0)
    min_score: Decimal = Field(ge=0)
    max_score: Decimal | None = Field(default=None, ge=0)


class TestingCreate(BaseModel):
    name: str
    description: str | None = None
    tests: list[TestingTestCreate]
    transitions: list[TestingTransitionCreate] = Field(default_factory=list)


class TestingUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class TestingTestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    test_id: int
    is_entry: bool
    order_index: int
    time_limit_test: int
    passing_score: int


class TestingTransitionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    from_testing_test_id: int
    to_testing_test_id: int
    min_score: Decimal
    max_score: Decimal | None


class TestingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    status: TestingStatus


class TestingDetailResponse(TestingResponse):
    tests: list[TestingTestResponse] = Field(validation_alias="test_links")
    transitions: list[TestingTransitionResponse]
