from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.crud.testings import (
    add_test_to_testing,
    archive_testing,
    copy_testing,
    create_testing,
    delete_testing,
    get_admin_preview_step,
    get_testing_by_id,
    get_testings,
    join_testing_by_invite,
    publish_testing,
    regenerate_invite_code,
    remove_test_from_testing,
    reorder_testing_tests,
    submit_admin_preview_step,
    update_testing,
)
from app.db.session import get_db
from app.models.enums import TestingStatus
from app.schemas.preview import (
    AdminPreviewStepResponse,
    AdminPreviewSubmitRequest,
    AdminPreviewSubmitResponse,
)
from app.schemas.testings import (
    JoinTestingResponse,
    TestingCreate,
    TestingDetailResponse,
    TestingResponse,
    TestingTestAdd,
    TestingTestResponse,
    TestingTestsOrderUpdate,
    TestingUpdate,
)

testings_router = APIRouter(prefix="/testings", tags=["Testings"])


@testings_router.get("", response_model=list[TestingResponse])
async def get_testings_api(
    statuses: list[TestingStatus] | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр тестирований",
        )

    return get_testings(db, statuses=statuses, search=search)


@testings_router.post(
    "",
    response_model=TestingDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_testing_api(
    testing: TestingCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на создание тестирований",
        )

    return create_testing(db, testing)


@testings_router.post(
    "/{testings_id}",
    response_model=TestingDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def copy_testing_api(
    testings_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на копирование тестирований",
        )

    return copy_testing(db, testings_id)


@testings_router.get("/{testingId}", response_model=TestingDetailResponse)
async def get_testing_api(
    testingId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр тестирования",
        )

    return get_testing_by_id(db, testingId)


@testings_router.patch("/{testingId}", response_model=TestingResponse)
async def update_testing_api(
    testingId: int,
    data: TestingUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на изменение тестирования",
        )

    return update_testing(db, testingId, data)


@testings_router.delete("/{testingId}", response_model=TestingResponse)
async def delete_testing_api(
    testingId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на удаление тестирования",
        )

    return delete_testing(db, testingId)


@testings_router.post("/{testingId}/archive", response_model=TestingResponse)
async def archive_testing_api(
    testingId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на архивацию тестирования",
        )

    return archive_testing(db, testingId)


@testings_router.post("/{testingId}/publish", response_model=TestingResponse)
async def publish_testing_api(
    testingId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на публикацию тестирования",
        )

    return publish_testing(db, testingId)


@testings_router.post("/{testingId}/regenerate-link", response_model=TestingResponse)
async def regenerate_invite_link_api(
    testingId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на обновление ссылки приглашения",
        )

    return regenerate_invite_code(db, testingId)


@testings_router.post("/join/{invite_code}", response_model=JoinTestingResponse)
async def join_testing_api(
    invite_code: str,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return join_testing_by_invite(db, invite_code, current_user)


@testings_router.post(
    "/{testingId}/tests",
    response_model=TestingDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_test_to_testing_api(
    testingId: int,
    data: TestingTestAdd,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав изменять состав тестирования",
        )

    return add_test_to_testing(db, testingId, data)


@testings_router.put("/{testingId}/tests/order", response_model=TestingDetailResponse)
async def reorder_testing_tests_api(
    testingId: int,
    data: TestingTestsOrderUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав изменять порядок тестов в тестировании",
        )

    return reorder_testing_tests(db, testingId, data)


@testings_router.delete("/{testingId}/tests/{testId}")
async def remove_test_from_testing_api(
    testingId: int,
    testId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав убирать тесты из тестирования",
        )

    return remove_test_from_testing(db, testingId, testId)


@testings_router.get("/{testingId}/admin-preview", response_model=AdminPreviewStepResponse)
async def admin_preview_step_api(
    testingId: int,
    testing_test_id: int | None = Query(default=None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на предпросмотр тестирования",
        )

    return get_admin_preview_step(db, testingId, testing_test_id=testing_test_id)


@testings_router.post(
    "/{testingId}/admin-preview/submit",
    response_model=AdminPreviewSubmitResponse,
)
async def admin_preview_submit_api(
    testingId: int,
    data: AdminPreviewSubmitRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на пробное прохождение тестирования",
        )

    return submit_admin_preview_step(db, testingId, data)


