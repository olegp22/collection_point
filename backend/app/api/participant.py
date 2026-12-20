import uuid
from fastapi import APIRouter, Body, Depends, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.crud.participant import (
    finish_test_attempt,
    finish_testing_attempt,
    get_my_assignments,
    get_test_attempt_state,
    get_testing_attempt_state,
    save_attempt_answer,
    start_test_attempt,
    start_testing_attempt,
)
from app.db.session import get_db
from app.schemas.participant import (
    FinishTestAttemptResponse,
    MyAssignmentItem,
    SaveAnswerResponse,
    StartTestAttemptRequest,
    StartTestingAttemptRequest,
    TestAttemptStateResponse,
    TestingAttemptResponse,
)
from app.schemas.preview import QuestionAnswerInput

participant_router = APIRouter(tags=["Participant"])


@participant_router.get(
    "/my/testing-assignments",
    response_model=list[MyAssignmentItem],
)
async def get_my_testing_assignments_api(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_my_assignments(db, current_user)


@participant_router.post(
    "/testings/{testingId}/attempts",
    response_model=TestingAttemptResponse,
    status_code=status.HTTP_201_CREATED,
)
async def start_testing_attempt_api(
    testingId: int,
    data: StartTestingAttemptRequest | None = Body(default=None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite_code = data.invite_code if data else None
    return start_testing_attempt(db, testingId, current_user, invite_code=invite_code)


@participant_router.get(
    "/testing-attempts/{testingAttemptId}",
    response_model=TestingAttemptResponse,
)
async def get_testing_attempt_api(
    testingAttemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_testing_attempt_state(db, testingAttemptId, current_user)


@participant_router.post(
    "/tests/{testId}/attempts",
    response_model=TestAttemptStateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def start_test_attempt_api(
    testId: int,
    data: StartTestAttemptRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return start_test_attempt(db, testId, data.testing_attempt_id, current_user)


@participant_router.get(
    "/test-attempts/{attemptId}",
    response_model=TestAttemptStateResponse,
)
async def get_test_attempt_api(
    attemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_test_attempt_state(db, attemptId, current_user)


@participant_router.post(
    "/test-attempts/{attemptId}/answers",
    response_model=SaveAnswerResponse,
)
async def save_attempt_answer_api(
    attemptId: uuid.UUID,
    data: QuestionAnswerInput,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return save_attempt_answer(db, attemptId, data, current_user)


@participant_router.post(
    "/test-attempts/{attemptId}/finish",
    response_model=FinishTestAttemptResponse,
)
async def finish_test_attempt_api(
    attemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return finish_test_attempt(db, attemptId, current_user)


@participant_router.post(
    "/testing-attempts/{testingAttemptId}/finish",
    response_model=TestingAttemptResponse,
)
async def finish_testing_attempt_api(
    testingAttemptId: uuid.UUID,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return finish_testing_attempt(db, testingAttemptId, current_user)

