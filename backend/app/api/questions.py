from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db
from app.crud.questions.create_questions import create_question
from app.crud.questions.get_questions import (
    get_all_questions as crud_get_all_questions,
    get_question_by_id,
)
from app.crud.questions.update_questions import update_question_by_id
from app.crud.questions.delete_questions import delete_question_by_id
from app.crud.answers import create_answer
from app.models.enums import QuestionType
from app.schemas.questions import (
    AnswerCreate,
    AnswerCreatedResponse,
    QuestionAnswersResponse,
    QuestionCreate,
    QuestionResponse,
    QuestionShortResponse,
)
questions_router = APIRouter(prefix="/questions", tags=["Questions"])

@questions_router.post("/create_questoin", response_model=QuestionResponse)
async def create_question_api(question: QuestionCreate,
                          current_user = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав создавать вопросы"
        )

    return create_question(db, question)


@questions_router.get("/get_all_questions", response_model=list[QuestionShortResponse])
async def get_all_questions(
    types: list[QuestionType] | None = Query(default=None, alias="type"),
    search: str | None = Query(default=None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр вопросов",
        )

    return crud_get_all_questions(db, types=types, search=search)

@questions_router.get("/get_question/{id_question}",  response_model=QuestionResponse)
async def get_question(
    id_question: int,
    current_user = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    if current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="У вас нет прав на просмотр вопросов"
            )

    return get_question_by_id(db, id_question)


@questions_router.put("/update_question/{id_question}", response_model=QuestionResponse)
async def update_question(
    id_question: int,
    question: QuestionCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на изменение вопросов",
        )

    return update_question_by_id(db, id_question, question)

@questions_router.delete("/delete_question/{id_question}")
async def delete_question(
    id_question: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на удаление вопросов",
        )

    return delete_question_by_id(db, id_question)





@questions_router.post(
    "/{questionId}/answers",
    response_model=AnswerCreatedResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_question_answer(
    questionId: int,
    answer: AnswerCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на добавление вариантов ответа",
        )

    return create_answer(db, questionId, answer)


