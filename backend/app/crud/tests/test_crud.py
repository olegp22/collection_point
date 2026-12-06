from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.schemas.tests import TestCreate


def create_test(db: Session, test_questions: TestCreate):
    if not test_questions.title:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Введите название теста",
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
        title=test_questions.title,
        description=test_questions.description,
        instruction=test_questions.instruction,
        specialty=test_questions.specialty,
        question_links=[
            models.TestQuestion(
                question_id=item.question_id,
                mode=item.mode,
                is_required=item.is_required,
                max_score_question=item.max_score,
                penalty_per_error=item.penalty_per_error,
                order_questions=item.order_questions,
            )
            for item in test_questions.question_in_test
        ],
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
    db_test = get_test(db, test_id)

    if db_test.testing_links or db_test.assignments or db_test.results:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить тест, так как он используется в тестированиях, назначениях или результатах",
        )

    db.delete(db_test)
    db.commit()
    return {"detail": f"Тест с id {test_id} удалён"}
