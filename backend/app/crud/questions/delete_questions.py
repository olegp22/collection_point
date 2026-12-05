from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models


def delete_question_by_id(db: Session, id_question: int):
    db_question = db.get(models.Question, id_question)
    if not db_question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос не найден",
        )



    if db_question.test_links:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Нельзя удалить вопрос, так как он используется в тестах {sorted(q.test_id for q in db_question.test_links)}",
        )

    if db_question.user_answers:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить вопрос, так как на него уже есть ответы пользователей",
        )

    if db_question.matching_items:
        item_ids = [item.id for item in db_question.matching_items]
        db.query(models.MatchingPair).filter(
            (models.MatchingPair.left_item_id.in_(item_ids))
            | (models.MatchingPair.right_item_id.in_(item_ids))
        ).delete(synchronize_session=False)

    db.delete(db_question)
    db.commit()
    return {"detail": f"Вопрос с id {id_question} удалён"}