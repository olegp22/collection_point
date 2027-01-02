import uuid
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import (
    AssignmentSource,
    AssignmentStatus,
    TestingAttemptStatus,
    TestingStatus,
)
from app.schemas.participant import TestingAttemptResponse
from app.crud.testings.validators import ensure_access_window_open
from .answers_crud import evaluate_and_close_attempt


def _to_attempt_response(attempt: models.TestingAttempt) -> TestingAttemptResponse:
    step = attempt.current_step
    return TestingAttemptResponse(
        id=attempt.id,
        testing_id=attempt.testing_id,
        testing_name=attempt.testing.name,
        status=attempt.status,
        current_testing_test_id=step.id if step else None,
        current_test_id=step.test_id if step else None,
        current_test_title=step.test.title if step and step.test else None,
        started_at=attempt.started_at,
        finished_at=attempt.finished_at,
    )


def start_testing_attempt(
    db: Session,
    testing_id: int,
    user: models.User,
    invite_code: str | None = None,
) -> TestingAttemptResponse:
    db_testing = db.get(models.Testing, testing_id)
    if not db_testing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тестирование не найдено",
        )

    if db_testing.status != TestingStatus.published:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Тестирование недоступно для прохождения",
        )

    # Повторное назначение не должно расходоваться при продолжении уже
    # начатого прохождения: оно остаётся доступным для следующего запуска.
    existing_attempt = (
        db.query(models.TestingAttempt)
        .filter(
            models.TestingAttempt.testing_id == testing_id,
            models.TestingAttempt.user_id == user.id,
            models.TestingAttempt.status == TestingAttemptStatus.in_progress,
        )
        .first()
    )
    if existing_attempt:
        return _to_attempt_response(existing_attempt)

    ensure_access_window_open(db_testing)

    assignment = (
        db.query(models.TestAssignment)
        .filter(
            models.TestAssignment.testing_id == testing_id,
            models.TestAssignment.user_id == user.id,
        )
        .order_by(
            (models.TestAssignment.status == AssignmentStatus.assigned).desc(),
            models.TestAssignment.id.desc(),
        )
        .first()
    )

    if not assignment:
        if invite_code and db_testing.invite_code and invite_code == db_testing.invite_code:
            assignment = models.TestAssignment(
                testing_id=testing_id,
                user_id=user.id,
                source=AssignmentSource.manually,
                status=AssignmentStatus.started,
            )
            db.add(assignment)
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Вы не записаны на это тестирование. Перейдите по ссылке-приглашению",
            )

    entry_step = next((step for step in db_testing.test_links if step.is_entry), None)
    if not entry_step:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании не задан стартовый тест",
        )

    assignment.status = AssignmentStatus.started

    attempt = models.TestingAttempt(
        testing_id=testing_id,
        user_id=user.id,
        current_testing_test_id=entry_step.id,
        status=TestingAttemptStatus.in_progress,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _to_attempt_response(attempt)


def get_testing_attempt_state(
    db: Session,
    testing_attempt_id: uuid.UUID,
    user: models.User,
) -> TestingAttemptResponse:
    attempt = db.get(models.TestingAttempt, testing_attempt_id)
    if not attempt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Попытка тестирования не найдена",
        )

    if attempt.user_id != user.id and user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нет доступа к этой попытке тестирования",
        )

    return _to_attempt_response(attempt)


def finish_testing_attempt(
    db: Session,
    testing_attempt_id: uuid.UUID,
    user: models.User,
) -> TestingAttemptResponse:
    attempt = db.get(models.TestingAttempt, testing_attempt_id)
    if not attempt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Попытка тестирования не найдена",
        )

    if attempt.user_id != user.id and user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нет доступа к этой попытке тестирования",
        )

    if attempt.status == TestingAttemptStatus.completed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Прохождение тестирования уже завершено",
        )

    # Закрываем незавершённые попытки тестов внутри этого тестирования
    for test_result in attempt.test_results:
        if test_result.completed_at is None:
            evaluate_and_close_attempt(db, test_result)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    attempt.status = TestingAttemptStatus.completed
    attempt.current_testing_test_id = None
    attempt.finished_at = now

    assignment = (
        db.query(models.TestAssignment)
        .filter(
            models.TestAssignment.testing_id == attempt.testing_id,
            models.TestAssignment.user_id == attempt.user_id,
            models.TestAssignment.status == AssignmentStatus.started,
        )
        .order_by(models.TestAssignment.id.desc())
        .first()
    )
    if assignment:
        assignment.status = AssignmentStatus.completed

    db.commit()
    db.refresh(attempt)
    return _to_attempt_response(attempt)
