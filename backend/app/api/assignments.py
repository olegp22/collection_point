import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.crud.assignments import create_assignment, delete_assignment, get_assignments
from app.db.session import get_db
from app.models.enums import AssignmentStatus
from app.schemas.assignments import (
    AssignmentCreate,
    AssignmentDeleteResponse,
    AssignmentResponse,
)


assignments_router = APIRouter(prefix="/assignments", tags=["Assignments"])


def get_organizer(current_user=Depends(get_current_user)):
    if current_user.role not in {"admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только администратор или организатор может управлять назначениями",
        )
    return current_user


@assignments_router.post(
    "",
    response_model=AssignmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_assignment_api(
    data: AssignmentCreate,
    current_user=Depends(get_organizer),
    db: Session = Depends(get_db),
):
    return create_assignment(db, data)


@assignments_router.get("", response_model=list[AssignmentResponse])
def get_assignments_api(
    user_id: uuid.UUID | None = Query(default=None),
    test_id: int | None = Query(default=None, ge=1),
    testing_id: int | None = Query(default=None, ge=1),
    assignment_status: list[AssignmentStatus] | None = Query(default=None, alias="status"),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user=Depends(get_organizer),
    db: Session = Depends(get_db),
):
    return get_assignments(
        db,
        user_id=user_id,
        test_id=test_id,
        testing_id=testing_id,
        assignment_status=assignment_status,
        offset=offset,
        limit=limit,
    )


@assignments_router.delete(
    "/{assignmentId}",
    response_model=AssignmentDeleteResponse,
)
def delete_assignment_api(
    assignmentId: int,
    current_user=Depends(get_organizer),
    db: Session = Depends(get_db),
):
    return delete_assignment(db, assignmentId)
