from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import MatchingSide
from app.schemas.questions import QuestionCreate
from app.crud.questions.get_questions import get_question_by_id


def update_question_by_id(db: Session, id_question: int, question: QuestionCreate):
    db_question = db.get(models.Question, id_question)
    if not db_question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос не найден",
        )

    _validate_question(question)

    db_question.text = question.text
    db_question.type = question.type
    _clear_question_children(db, db_question)
    _apply_question_data(db, db_question, question)

    db.commit()
    return get_question_by_id(db, id_question)


def _clear_question_children(db: Session, db_question: models.Question):
    if db_question.matching_items:
        item_ids = [item.id for item in db_question.matching_items]
        db.query(models.MatchingPair).filter(
            (models.MatchingPair.left_item_id.in_(item_ids))
            | (models.MatchingPair.right_item_id.in_(item_ids))
        ).delete(synchronize_session=False)

    db_question.answer_options.clear()
    db_question.matching_items.clear()
    db_question.ordering_items.clear()
    db_question.parameterized_task = None
    db.flush()


def _validate_question(question: QuestionCreate):
    match question.type:
        case "single_choice":
            if sum(1 for opt in question.options if opt.is_correct) != 1:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Может быть только один правильный ответ",
                )
        case "multiple_choice":
            if sum(1 for opt in question.options if opt.is_correct) == 0:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Должен быть хотя бы один правильный ответ",
                )
        case "matching":
            if not question.left_items or len(question.left_items) != len(question.right_items):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Количество левых и правых элементов должно совпадать и быть больше 0",
                )
        case "ordering":
            if len(question.items) < 2:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Вариантов ответа должно быть больше 1",
                )
        case "parameterized_task":
            names = [p.name for p in question.parameters]
            if len(names) != len(set(names)):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Имена параметров не должны повторяться",
                )
            for p in question.parameters:
                if p.min_value > p.max_value:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail=f"У параметра '{p.name}' min_value не может быть больше max_value",
                    )


def _apply_question_data(db: Session, db_question: models.Question, question: QuestionCreate):
    match question.type:
        case "single_choice" | "multiple_choice":
            _set_choice(db_question, question)
        case "text_input":
            _set_text_input(db_question, question)
        case "ordering":
            _set_ordering(db_question, question)
        case "matching":
            _set_matching(db, db_question, question)
        case "parameterized_task":
            _set_parameterized_task(db_question, question)


def _set_choice(db_question: models.Question, question: QuestionCreate):
    db_question.answer_options = [
        models.AnswerOption(value=opt.value, is_correct=opt.is_correct)
        for opt in question.options
    ]


def _set_text_input(db_question: models.Question, question: QuestionCreate):
    db_question.answer_options = [
        models.AnswerOption(value=answer, is_correct=True)
        for answer in question.correct_answers
    ]


def _set_ordering(db_question: models.Question, question: QuestionCreate):
    db_question.ordering_items = [
        models.OrderingItem(value=item.value, correct_position=item.correct_position)
        for item in question.items
    ]


def _set_matching(db: Session, db_question: models.Question, question: QuestionCreate):
    left_items = [
        models.MatchingItem(value=item.value, side=MatchingSide.left)
        for item in question.left_items
    ]
    right_items = [
        models.MatchingItem(value=item.value, side=MatchingSide.right)
        for item in question.right_items
    ]
    db_question.matching_items = left_items + right_items
    db.add_all([
        models.MatchingPair(left_item=left, right_item=right)
        for left, right in zip(left_items, right_items)
    ])


def _set_parameterized_task(db_question: models.Question, question: QuestionCreate):
    db_question.parameterized_task = models.ParameterizedTask(
        template=question.template,
        answer_formula=question.answer_formula,
        parameters=[
            models.TaskParameter(
                name=p.name,
                min_value=p.min_value,
                max_value=p.max_value,
            )
            for p in question.parameters
        ],
    )