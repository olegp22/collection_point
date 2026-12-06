from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.schemas.tests import (
    AllTestsResponse,
    QuestionInTestResponse,
    TestCreate,
    TestCreateResponse,
    TestQuestionAdd,
    TestQuestionsOrderUpdate,
    TestQuestionUpdate,
)
from app.core.auth import get_current_user
from app.db.session import get_db
from app.crud.tests import (
    add_question_to_test,
    create_test,
    delete_test_by_id,
    get_all_tests as crud_get_all_tests,
    get_test,
    remove_question_from_test,
    reorder_test_questions,
    update_test_question,
)

tests_routers = APIRouter(prefix="/tests", tags=["Tests"])

@tests_routers.post("/create_test", response_model=TestCreateResponse)
async def create_test_api(test_questions: TestCreate,
                    current_user = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    if current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="У вас нет прав создавать тесты"
            )

    return create_test(db, test_questions)

@tests_routers.get("/get_all_tests", response_model=list[AllTestsResponse])
async def get_all_tests(
    search: str | None = Query(default=None),
    specialty: str | None = Query(default=None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр тестов",
        )

    return crud_get_all_tests(db, search=search, specialty=specialty)

@tests_routers.get("/get_test/{test_id}", response_model=TestCreateResponse)
async def get_test_api(
        test_id: int,
        current_user = Depends(get_current_user),
        db: Session = Depends(get_db)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр тестов"
        )

    return get_test(db, test_id)


@tests_routers.delete("/delete_test/{test_id}")
async def delete_test(
    test_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на удаление тестов",
        )

    return delete_test_by_id(db, test_id)


@tests_routers.post(
    "/{testId}/questions",
    response_model=QuestionInTestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_question_to_test_api(
    testId: int,
    data: TestQuestionAdd,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав изменять состав теста",
        )

    return add_question_to_test(db, testId, data)


@tests_routers.put("/{testId}/questions/order", response_model=list[QuestionInTestResponse])
async def reorder_test_questions_api(
    testId: int,
    data: TestQuestionsOrderUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав изменять порядок вопросов в тесте",
        )

    return reorder_test_questions(db, testId, data)


@tests_routers.patch(
    "/{testId}/questions/{testQuestionId}",
    response_model=QuestionInTestResponse,
)
async def update_test_question_api(
    testId: int,
    testQuestionId: int,
    data: TestQuestionUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав изменять параметры вопроса в тесте",
        )

    return update_test_question(db, testId, testQuestionId, data)


@tests_routers.delete("/{testId}/questions/{testQuestionId}")
async def remove_question_from_test_api(
    testId: int,
    testQuestionId: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав убирать вопросы из теста",
        )

    return remove_question_from_test(db, testId, testQuestionId)
