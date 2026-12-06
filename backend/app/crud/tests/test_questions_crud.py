from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.crud.questions.create_questions import create_question
from app.schemas.tests import (
    TestQuestionAdd,
    TestQuestionsOrderUpdate,
    TestQuestionUpdate,
)
from .test_crud import get_test


def _get_test_question_link(db: Session, test_id: int, question_id: int):
    db_link = db.get(models.TestQuestion, (test_id, question_id))
    if not db_link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос в этом тесте не найден",
        )
    return db_link


def add_question_to_test(db: Session, test_id: int, data: TestQuestionAdd):
    db_test = get_test(db, test_id)

    has_id = data.question_id is not None
    has_inline = data.question is not None
    if has_id == has_inline:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Передайте либо question_id из банка, либо объект question для создания инлайн",
        )

    if has_id:
        question = db.get(models.Question, data.question_id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Вопрос с id {data.question_id} не найден",
            )
        question_id = question.id

        if db.get(models.TestQuestion, (test_id, question_id)):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Этот вопрос уже добавлен в тест",
            )
    else:
        created = create_question(db, data.question)
        question_id = created["id"] if isinstance(created, dict) else created.id

    if data.order_questions is not None:
        order_questions = data.order_questions
    else:
        max_order = max((link.order_questions for link in db_test.question_links), default=0)
        order_questions = max_order + 1

    db_link = models.TestQuestion(
        test_id=test_id,
        question_id=question_id,
        is_required=data.is_required,
        mode=data.mode,
        max_score_question=data.max_score,
        penalty_per_error=data.penalty_per_error,
        order_questions=order_questions,
    )
    db.add(db_link)
    db.commit()
    db.refresh(db_link)
    return db_link


def update_test_question(
    db: Session,
    test_id: int,
    question_id: int,
    data: TestQuestionUpdate,
):
    db_link = _get_test_question_link(db, test_id, question_id)

    if data.is_required is not None:
        db_link.is_required = data.is_required
    if data.mode is not None:
        db_link.mode = data.mode
    if data.max_score is not None:
        db_link.max_score_question = data.max_score
    if data.penalty_per_error is not None:
        db_link.penalty_per_error = data.penalty_per_error
    if data.order_questions is not None:
        db_link.order_questions = data.order_questions

    db.commit()
    db.refresh(db_link)
    return db_link


def remove_question_from_test(db: Session, test_id: int, question_id: int):
    db_link = _get_test_question_link(db, test_id, question_id)
    db.delete(db_link)
    db.commit()
    return {"detail": f"Вопрос с id {question_id} убран из теста {test_id}"}


def reorder_test_questions(
    db: Session,
    test_id: int,
    data: TestQuestionsOrderUpdate,
):
    db_test = get_test(db, test_id)

    if not data.items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Список вопросов для сортировки не может быть пустым",
        )

    req_ids = [item.question_id for item in data.items]
    if len(req_ids) != len(set(req_ids)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Обнаружены повторяющиеся question_id в списке",
        )

    links_by_qid = {link.question_id: link for link in db_test.question_links}
    missing_ids = set(req_ids) - set(links_by_qid.keys())
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Вопросы с id {sorted(missing_ids)} не найдены в этом тесте",
        )

    omitted_ids = set(links_by_qid.keys()) - set(req_ids)
    if omitted_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нужно передать порядок для всех вопросов теста. Не указаны question_id: {sorted(omitted_ids)}",
        )

    orders = [item.order_questions for item in data.items]
    expected_orders = list(range(1, len(data.items) + 1))
    if sorted(orders) != expected_orders:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Порядок вопросов должен быть последовательным от 1 до {len(data.items)} без повторов и пропусков",
        )

    for item in data.items:
        links_by_qid[item.question_id].order_questions = item.order_questions

    db.commit()
    db.refresh(db_test)
    return db_test.question_links
