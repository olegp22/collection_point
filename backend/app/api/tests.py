from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.schemas.tests import TestCreate, TestCreateResponse, AllTestsResponse
from app.core.auth import get_current_user
from app.db.session import get_db
from app.crud.tests import create_test, get_test
from app.models.tests import Test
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
        current_user = Depends(get_current_user),
        db: Session = Depends(get_db)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас нет прав на просмотр тестов"
        )

    return db.query(Test).all()

@tests_routers.get("/get_test", response_model=TestCreateResponse)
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
      