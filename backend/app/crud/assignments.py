import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app import models
from app.models.enums import AssignmentSource, AssignmentStatus, TestingStatus, UserRole
from app.schemas.assignments import (
    AssignmentCreate,
    AssignmentDeleteResponse,
    AssignmentResponse,
)


def _to_response(assignment: models.TestAssignment) -> AssignmentResponse:
    return AssignmentResponse(
        id=assignment.id,
        user_id=assignment.user_id,
        user=assignment.user,
        test_id=assignment.test_id,
        test_title=assignment.test.title if assignment.test else None,
        testing_id=assignment.testing_id,
        testing_name=assignment.testing.name if assignment.testing else None,
        source=assignment.source,
        status=assignment.status,
        created_at=assignment.create_at,
    )


def create_assignment(db: Session, data: AssignmentCreate) -> AssignmentResponse:
    user = db.get(models.User, data.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Участник не найден",
        )

    if user.role != UserRole.student:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Назначать тесты и тестирования можно только студентам",
        )

    if data.test_id is not None:
        if not db.get(models.Test, data.test_id):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Тест с id {data.test_id} не найден",
            )
    else:
        testing = db.get(models.Testing, data.testing_id)
        if not testing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Тестирование с id {data.testing_id} не найдено",
            )
        if testing.status == TestingStatus.deleted:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Нельзя назначить удалённое тестирование",
            )

    assignment = models.TestAssignment(
        user_id=data.user_id,
        test_id=data.test_id,
        testing_id=data.testing_id,
        source=AssignmentSource.manually,
        status=AssignmentStatus.assigned,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)

    assignment = (
        db.query(models.TestAssignment)
        .options(
            joinedload(models.TestAssignment.user),
            joinedload(models.TestAssignment.test),
            joinedload(models.TestAssignment.testing),
        )
        .filter(models.TestAssignment.id == assignment.id)
        .first()
    )
    return _to_response(assignment)


def get_assignments(
    db: Session,
    user_id: uuid.UUID | None = None,
    test_id: int | None = None,
    testing_id: int | None = None,
    assignment_status: list[AssignmentStatus] | None = None,
    offset: int = 0,
    limit: int = 100,
):
    query = db.query(models.TestAssignment).options(
        joinedload(models.TestAssignment.user),
        joinedload(models.TestAssignment.test),
        joinedload(models.TestAssignment.testing),
    )

    if user_id is not None:
        query = query.filter(models.TestAssignment.user_id == user_id)
    if test_id is not None:
        query = query.filter(models.TestAssignment.test_id == test_id)
    if testing_id is not None:
        query = query.filter(models.TestAssignment.testing_id == testing_id)
    if assignment_status:
        query = query.filter(models.TestAssignment.status.in_(assignment_status))

    assignments = query.order_by(
        models.TestAssignment.create_at.desc(),
        models.TestAssignment.id.desc(),
    ).offset(offset).limit(limit).all()
    return [_to_response(assignment) for assignment in assignments]


def delete_assignment(db: Session, assignment_id: int) -> AssignmentDeleteResponse:
    assignment = db.get(models.TestAssignment, assignment_id)
    if not assignment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Назначение не найдено",
        )

    if assignment.status == AssignmentStatus.started:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя отменить назначение, прохождение которого уже начато",
        )

    db.delete(assignment)
    db.commit()
    return AssignmentDeleteResponse(
        detail=f"Назначение с id {assignment_id} отменено",
    )
