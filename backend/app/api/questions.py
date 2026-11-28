from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db
from app.schemas.questions import ResponseQuestions, QuestionCreate
from app.crud.questions import create_question

questions_router = APIRouter(prefix="/questions", tags=["Questions"])

@questions_router.post("/create_questoin")
async def create_question_фзш(question: QuestionCreate,
                          current_user = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав создавать вопросы"
        )

    return create_question(db, question)