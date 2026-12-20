import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, model_validator

from app.models.enums import AssignmentSource, AssignmentStatus


class AssignmentCreate(BaseModel):
    user_id: uuid.UUID
    test_id: int | None = None
    testing_id: int | None = None

    @model_validator(mode="after")
    def validate_target(self):
        if (self.test_id is None) == (self.testing_id is None):
            raise ValueError("Укажите ровно одно из полей test_id или testing_id")
        return self


class AssignmentUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    surname: str
    patronymic: str | None


class AssignmentResponse(BaseModel):
    id: int
    user_id: uuid.UUID
    user: AssignmentUserResponse
    test_id: int | None
    test_title: str | None
    testing_id: int | None
    testing_name: str | None
    source: AssignmentSource
    status: AssignmentStatus
    created_at: datetime | None


class AssignmentDeleteResponse(BaseModel):
    detail: str
