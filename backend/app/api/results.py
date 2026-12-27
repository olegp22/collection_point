import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.crud.results import get_test_answers, get_testing_result, get_testing_results
from app.db.session import get_db
from app.schemas.results import TestAnswersDetail, TestingResultDetail, TestingResultSummary


results_router = APIRouter(tags=["Results"])


def get_results_staff(current_user=Depends(get_current_user)):
    if current_user.role not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Нет прав на просмотр результатов участников")
    return current_user


@results_router.get("/results/testing-attempts", response_model=list[TestingResultSummary])
def list_testing_results(
    testing_name: str | None = Query(default=None),
    student: str | None = Query(default=None, description="Поиск по словам ФИО участника"),
    student_id: uuid.UUID | None = Query(default=None),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user=Depends(get_results_staff),
    db: Session = Depends(get_db),
):
    return get_testing_results(
        db, testing_name=testing_name, student=student, student_id=student_id,
        offset=offset, limit=limit,
    )


@results_router.get("/results/testing-attempts/{attemptId}", response_model=TestingResultDetail)
def testing_result_detail(
    attemptId: uuid.UUID,
    current_user=Depends(get_results_staff),
    db: Session = Depends(get_db),
):
    return get_testing_result(db, attemptId)


@results_router.get("/results/test-attempts/{attemptId}/answers", response_model=TestAnswersDetail)
def test_answers_detail(
    attemptId: uuid.UUID,
    current_user=Depends(get_results_staff),
    db: Session = Depends(get_db),
):
    return get_test_answers(db, attemptId, include_correct_answers=True)


@results_router.get("/my/results/testing-attempts", response_model=list[TestingResultSummary])
def list_my_testing_results(
    testing_name: str | None = Query(default=None),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_testing_results(
        db, owner_id=current_user.id, testing_name=testing_name, offset=offset, limit=limit,
    )


@results_router.get("/my/results/testing-attempts/{attemptId}", response_model=TestingResultDetail)
def my_testing_result_detail(
    attemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_testing_result(db, attemptId, owner_id=current_user.id)


@results_router.get("/my/results/test-attempts/{attemptId}/answers", response_model=TestAnswersDetail)
def my_test_answers_detail(
    attemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_test_answers(db, attemptId, owner_id=current_user.id)
