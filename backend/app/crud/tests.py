from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.crud.questions.create_questions import create_question
from app.schemas.tests import (
    TestCreate,
    TestQuestionAdd,
    TestQuestionsOrderUpdate,
    TestQuestionUpdate,
)

def create_test(db: Session, test_questions: TestCreate):
    if not test_questions.title:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Введите название теста"
        )

    if db.query(models.Test).filter(models.Test.title == test_questions.title).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Тест с таким названием уже существует",
        )

    question_ids = {item.question_id for item in test_questions.question_in_test}

    existing_ids = {
        row[0]
        for row in db.query(models.Question.id)
        .filter(models.Question.id.in_(question_ids))
        .all()
    }

    missing_ids = question_ids - existing_ids
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Вопросы с id {sorted(missing_ids)} не найдены",
        )

    db_test = models.Test(
        title = test_questions.title,
        description = test_questions.description,
        instruction = test_questions.instruction,
        specialty = test_questions.specialty,
        question_links = [
         models.TestQuestion(
             question_id = item.question_id,
             mode = item.mode,	
             is_required = item.is_required,	
             max_score_question	= item.max_score,
             penalty_per_error = item.penalty_per_error,
             order_questions = item.order_questions
         )
         for item in test_questions.question_in_test   
        ]
    )

    db.add(db_test)
    db.commit()
    db.refresh(db_test)
    return db_test


def get_all_tests(
    db: Session,
    search: str | None = None,
    specialty: str | None = None,
):
    query = db.query(models.Test)

    if search:
        query = query.filter(models.Test.title.ilike(f"%{search.strip()}%"))

    if specialty:
        query = query.filter(models.Test.specialty.ilike(f"%{specialty.strip()}%"))

    return query.order_by(models.Test.id.desc()).all()


def get_test(db: Session, id_test: int):
    test_db = db.get(models.Test, id_test)
    if not test_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тест не найден",
        )
    return test_db


def delete_test_by_id(db: Session, test_id: int):
    db_test = db.get(models.Test, test_id)
    if not db_test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тест не найден",
        )

    if db_test.testing_links or db_test.assignments or db_test.results:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить тест, так как он используется в тестированиях, назначениях или результатах",
        )

    db.delete(db_test)
    db.commit()
    return {"detail": f"Тест с id {test_id} удалён"}


def add_question_to_test(db: Session, test_id: int, data: TestQuestionAdd):
    db_test = db.get(models.Test, test_id)
    if not db_test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тест не найден",
        )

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
    db_link = db.get(models.TestQuestion, (test_id, question_id))
    if not db_link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос в этом тесте не найден",
        )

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
    db_link = db.get(models.TestQuestion, (test_id, question_id))
    if not db_link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вопрос в этом тесте не найден",
        )

    db.delete(db_link)
    db.commit()
    return {"detail": f"Вопрос с id {question_id} убран из теста {test_id}"}


def reorder_test_questions(
    db: Session,
    test_id: int,
    data: TestQuestionsOrderUpdate,
):
    db_test = db.get(models.Test, test_id)
    if not db_test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тест не найден",
        )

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
