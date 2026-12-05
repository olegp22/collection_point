from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import MatchingSide
from app.schemas.questions import (
    AnswerCreate,
    AnswerOptionUpdate,
    MatchingPairAnswerCreate,
    OptionCreate,
)

ANSWER_OPTION_QUESTION_TYPES = {"single_choice", "multiple_choice", "text_input"}




def create_answer(db: Session, question_id: int, answer: AnswerCreate):
    question = db.get(models.Question, question_id)
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос не найден",
        )

    if question.type == "matching":
        if not isinstance(answer, MatchingPairAnswerCreate):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Для вопроса типа 'matching' передайте left_value и right_value",
            )

        left_item = models.MatchingItem(
            id_questions=question_id,
            value=answer.left_value,
            side=MatchingSide.left,
        )
        right_item = models.MatchingItem(
            id_questions=question_id,
            value=answer.right_value,
            side=MatchingSide.right,
        )
        pair = models.MatchingPair(left_item=left_item, right_item=right_item)
        db.add_all([left_item, right_item, pair])
        db.commit()
        db.refresh(pair)
        return pair

    if question.type not in ANSWER_OPTION_QUESTION_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нельзя добавить вариант ответа к вопросу типа '{question.type}'",
        )

    if not isinstance(answer, OptionCreate):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Для вопроса типа '{question.type}' передайте value и is_correct",
        )

    is_correct = True if question.type == "text_input" else answer.is_correct

    if question.type == "single_choice" and is_correct:
        has_correct = any(opt.is_correct for opt in question.answer_options)
        if has_correct:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="У вопроса с одиночным выбором может быть только один правильный ответ",
            )

    db_answer = models.AnswerOption(
        id_questions=question_id,
        value=answer.value,
        is_correct=is_correct,
    )
    db.add(db_answer)
    db.commit()
    db.refresh(db_answer)
    return db_answer


def update_answer(db: Session, answer_id: int, answer_data: AnswerOptionUpdate):
    db_answer = db.get(models.AnswerOption, answer_id)
    if not db_answer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вариант ответа не найден",
        )

    question = db_answer.question

    if answer_data.value is not None:
        db_answer.value = answer_data.value

    if answer_data.is_correct is not None and answer_data.is_correct != db_answer.is_correct:
        if question.type == "text_input" and not answer_data.is_correct:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Для вопроса с текстовым вводом все варианты должны быть правильными",
            )

        if question.type == "single_choice":
            if answer_data.is_correct:
                other_correct = any(
                    opt.is_correct and opt.id != db_answer.id
                    for opt in question.answer_options
                )
                if other_correct:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail="У вопроса с одиночным выбором может быть только один правильный ответ",
                    )
            else:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="У вопроса с одиночным выбором должен оставаться один правильный ответ",
                )

        if question.type == "multiple_choice" and not answer_data.is_correct:
            other_correct = any(
                opt.is_correct and opt.id != db_answer.id
                for opt in question.answer_options
            )
            if not other_correct:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Должен оставаться хотя бы один правильный ответ",
                )

        db_answer.is_correct = answer_data.is_correct

    db.commit()
    db.refresh(db_answer)
    return db_answer


def delete_answer(db: Session, answer_id: int):
    db_answer = db.get(models.AnswerOption, answer_id)
    if not db_answer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вариант ответа не найден",
        )

    if db_answer.selected_by:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить вариант ответа, так как его уже выбирали пользователи",
        )

    question = db_answer.question
    if db_answer.is_correct:
        other_correct = any(
            opt.is_correct and opt.id != db_answer.id
            for opt in question.answer_options
        )
        if not other_correct:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Нельзя удалить единственный правильный вариант ответа",
            )

    db.delete(db_answer)
    db.commit()
    return {"detail": f"Вариант ответа с id {answer_id} удалён"}
