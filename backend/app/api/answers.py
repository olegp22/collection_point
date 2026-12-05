from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.crud.answers import delete_answer, update_answer
from app.db.session import get_db
from app.schemas.questions import AnswerOptionResponse, AnswerOptionUpdate

answers_router = APIRouter(prefix="/answers", tags=["Answers"])


@answers_router.patch("/{answerId}", response_model=AnswerOptionResponse)
async def update_answer_api(
    answerId: int,
    answer_data: AnswerOptionUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на изменение вариантов ответа",
        )

    return update_answer(db, answerId, answer_data)


@answers_router.delete("/{answerId}")
async def delete_answer_api(
    answerId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на удаление вариантов ответа",
        )

    return delete_answer(db, answerId)
