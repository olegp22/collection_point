from typing import Annotated
from pydantic import BaseModel, EmailStr, Field, SecretStr
import uuid

from app.models.enums import UserRole

class UserCreate(BaseModel):
    name: Annotated[str, Field(pattern="^[A-Za-zА-Яа-яЁё]+$")]
    surname: Annotated[str, Field(pattern="^[A-Za-zА-Яа-яЁё]+$")]
    patronymic: Annotated[str, Field(pattern="^[A-Za-zА-Яа-яЁё]+$")]
    email: EmailStr
    password: Annotated[SecretStr, Field(min_length=8)]
    employee_code: str | None


class UserEntrance(BaseModel):
    email: EmailStr
    password: SecretStr


class UserLog(BaseModel):
    access_token: str
    token_type: str
    name: str
    surname: str
    patronymic: str


class UserResponse(BaseModel):
    id: uuid.UUID
    email: EmailStr
    role: UserRole
    name: str
    surname: str
    patronymic: str | None = None
    access_token: str
    token_type: str

    class Config:
        from_attributes = True


class UserToChange(BaseModel):
    id: uuid.UUID
    email: EmailStr
    role: UserRole
    name: str
    surname: str
    patronymic: str | None = None

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    role: UserRole


class UserUpdate(BaseModel):
    email: EmailStr
    name: str
    surname: str
    patronymic: str | None = None