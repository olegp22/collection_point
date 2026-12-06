from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import MatchingSide, QuestionType


def get_all_questions(
    db: Session,
    types: list[QuestionType] | None = None,
    search: str | None = None,
):
    query = db.query(models.Question)

    if types:
        query = query.filter(models.Question.type.in_(types))

    if search:
        query = query.filter(models.Question.text.ilike(f"%{search.strip()}%"))

    return query.order_by(models.Question.id.desc()).all()


def get_question_by_id(db: Session, id_question: int):
    question = db.query(models.Question).filter(models.Question.id == id_question).first()
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос не найден",
        )

    match question.type:
        case "single_choice" | "multiple_choice" | "text_input":
            _ = question.answer_options
            return question

        case "ordering":
            _ = question.ordering_items
            return question

        case "parameterized_task":
            if question.parameterized_task:
                _ = question.parameterized_task.parameters
            return question

        case "matching":
            left_items = [
                item for item in question.matching_items
                if item.side == MatchingSide.left
            ]
            right_items = [
                item for item in question.matching_items
                if item.side == MatchingSide.right
            ]
            pairs = [
                pair
                for item in left_items
                for pair in item.left_pairs
            ]
            return {
                "id": question.id,
                "text": question.text,
                "type": question.type,
                "left_items": [
                    {"id": item.id, "value": item.value}
                    for item in left_items
                ],
                "right_items": [
                    {"id": item.id, "value": item.value}
                    for item in right_items
                ],
                "pairs": [
                    {
                        "id": pair.id,
                        "left_item_id": pair.left_item_id,
                        "right_item_id": pair.right_item_id,
                    }
                    for pair in pairs
                ],
            }

    return question