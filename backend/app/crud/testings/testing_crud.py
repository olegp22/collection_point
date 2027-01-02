from collections import defaultdict
import secrets
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import AssignmentSource, AssignmentStatus, TestingStatus
from app.schemas.testings import TestingCreate, TestingUpdate
from .validators import (
    build_transition_schemas,
    ensure_not_deleted,
    get_test_max_scores,
    ensure_access_window_open,
    validate_passing_scores,
    validate_access_window,
    validate_single_entry,
    validate_transitions,
)


def create_testing(db: Session, testing: TestingCreate):
    validate_access_window(testing.start_date, testing.end_date)

    name = testing.name.strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Введите название тестирования",
        )

    if db.query(models.Testing).filter(models.Testing.name == name).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Тестирование с таким названием уже существует",
        )

    if not testing.tests:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании должен быть хотя бы один тест",
        )

    validate_single_entry(testing.tests)

    test_ids = {item.test_id for item in testing.tests}
    existing_ids = {
        row[0]
        for row in db.query(models.Test.id)
        .filter(models.Test.id.in_(test_ids))
        .all()
    }
    missing_ids = test_ids - existing_ids
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Тесты с id {sorted(missing_ids)} не найдены",
        )

    max_scores = get_test_max_scores(db, test_ids)
    validate_passing_scores(testing.tests, max_scores)
    step_max_scores = [max_scores[item.test_id] for item in testing.tests]
    validate_transitions(len(testing.tests), testing.transitions, step_max_scores)

    step_objs = [
        models.TestingTest(
            test_id=item.test_id,
            is_entry=item.is_entry,
            order_index=item.order_index,
            time_limit_test=item.time_limit_test,
            passing_score=item.passing_score,
        )
        for item in testing.tests
    ]

    db_testing = models.Testing(
        name=name,
        description=testing.description,
        status=TestingStatus.draft,
        start_date=testing.start_date,
        end_date=testing.end_date,
        test_links=step_objs,
        transitions=[
            models.TestingTransition(
                from_step=step_objs[tr.from_index],
                to_step=step_objs[tr.to_index],
                min_score=tr.min_score,
                max_score=tr.max_score,
            )
            for tr in testing.transitions
        ],
    )
    db.add(db_testing)
    db.commit()
    db.refresh(db_testing)
    return db_testing


def get_testings(
    db: Session,
    statuses: list[TestingStatus] | None = None,
    search: str | None = None,
):
    query = db.query(models.Testing)

    if statuses:
        query = query.filter(models.Testing.status.in_(statuses))

    if search:
        query = query.filter(models.Testing.name.ilike(f"%{search.strip()}%"))

    return query.order_by(models.Testing.id.desc()).all()


def get_testing_by_id(db: Session, testing_id: int):
    db_testing = db.get(models.Testing, testing_id)
    if not db_testing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Тестирование не найдено",
        )
    return db_testing


def copy_testing(db: Session, testing_id: int):
    source = get_testing_by_id(db, testing_id)

    copy_num = 1
    while True:
        new_name = f"{source.name} (копия {copy_num})"
        exists = db.query(models.Testing.id).filter(models.Testing.name == new_name).first()
        if not exists:
            break
        copy_num += 1

    old_to_new: dict[int, models.TestingTest] = {}
    new_steps: list[models.TestingTest] = []
    for old_step in source.test_links:
        new_step = models.TestingTest(
            test_id=old_step.test_id,
            is_entry=old_step.is_entry,
            order_index=old_step.order_index,
            time_limit_test=old_step.time_limit_test,
            passing_score=old_step.passing_score,
        )
        old_to_new[old_step.id] = new_step
        new_steps.append(new_step)

    new_transitions = [
        models.TestingTransition(
            from_step=old_to_new[old_tr.from_testing_test_id],
            to_step=old_to_new[old_tr.to_testing_test_id],
            min_score=old_tr.min_score,
            max_score=old_tr.max_score,
        )
        for old_tr in source.transitions
        if old_tr.from_testing_test_id in old_to_new and old_tr.to_testing_test_id in old_to_new
    ]

    db_copy = models.Testing(
        name=new_name,
        description=source.description,
        status=TestingStatus.draft,
        start_date=source.start_date,
        end_date=source.end_date,
        test_links=new_steps,
        transitions=new_transitions,
    )
    db.add(db_copy)
    db.commit()
    db.refresh(db_copy)
    return db_copy


def update_testing(db: Session, testing_id: int, data: TestingUpdate):
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя редактировать удалённое тестирование")

    start_date = (
        data.start_date if "start_date" in data.model_fields_set else db_testing.start_date
    )
    end_date = (
        data.end_date if "end_date" in data.model_fields_set else db_testing.end_date
    )
    validate_access_window(start_date, end_date)

    if data.name is not None:
        new_name = data.name.strip()
        if not new_name:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Название тестирования не может быть пустым",
            )
        duplicate = (
            db.query(models.Testing.id)
            .filter(models.Testing.name == new_name, models.Testing.id != testing_id)
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Тестирование с таким названием уже существует",
            )
        db_testing.name = new_name

    if "description" in data.model_fields_set:
        db_testing.description = data.description

    if "start_date" in data.model_fields_set:
        db_testing.start_date = data.start_date

    if "end_date" in data.model_fields_set:
        db_testing.end_date = data.end_date

    db.commit()
    db.refresh(db_testing)
    return db_testing


def delete_testing(db: Session, testing_id: int):
    db_testing = get_testing_by_id(db, testing_id)
    db_testing.status = TestingStatus.deleted
    db.commit()
    db.refresh(db_testing)
    return db_testing


def archive_testing(db: Session, testing_id: int):
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя архивировать удалённое тестирование")

    db_testing.status = TestingStatus.archived
    db.commit()
    db.refresh(db_testing)
    return db_testing


def publish_testing(db: Session, testing_id: int):
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя опубликовать удалённое тестирование")

    steps = db_testing.test_links
    if not steps:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Нельзя опубликовать тестирование без тестов",
        )

    entry_step = validate_single_entry(steps)

    empty_test_ids = sorted({step.test_id for step in steps if not step.test.question_links})
    if empty_test_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нельзя опубликовать тестирование: в тестах {empty_test_ids} нет вопросов",
        )

    max_scores = get_test_max_scores(db, {step.test_id for step in steps})
    validate_passing_scores(steps, max_scores)

    step_index = {step.id: idx for idx, step in enumerate(steps)}
    step_max_scores = [max_scores[step.test_id] for step in steps]
    validate_transitions(
        len(steps),
        build_transition_schemas(db_testing.transitions, step_index),
        step_max_scores,
    )

    adjacency: dict[int, set[int]] = defaultdict(set)
    for tr in db_testing.transitions:
        adjacency[tr.from_testing_test_id].add(tr.to_testing_test_id)

    visited: set[int] = set()
    stack = [entry_step.id]
    while stack:
        curr = stack.pop()
        if curr in visited:
            continue
        visited.add(curr)
        stack.extend(adjacency.get(curr, ()))

    unreachable = [step.id for step in steps if step.id not in visited]
    if unreachable:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нельзя опубликовать: шаги {unreachable} недостижимы из стартового теста",
        )

    if not db_testing.invite_code:
        db_testing.invite_code = _generate_unique_invite_code(db)

    db_testing.status = TestingStatus.published
    db.commit()
    db.refresh(db_testing)
    return db_testing


def _generate_unique_invite_code(db: Session) -> str:
    while True:
        code = secrets.token_urlsafe(12)
        exists = db.query(models.Testing.id).filter(models.Testing.invite_code == code).first()
        if not exists:
            return code


def regenerate_invite_code(db: Session, testing_id: int):
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя обновить ссылку у удалённого тестирования")

    if db_testing.status == TestingStatus.draft:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Сначала опубликуйте тестирование, чтобы сформировать ссылку",
        )

    db_testing.invite_code = _generate_unique_invite_code(db)
    db.commit()
    db.refresh(db_testing)
    return db_testing


def join_testing_by_invite(db: Session, invite_code: str, user: models.User):
    db_testing = (
        db.query(models.Testing)
        .filter(models.Testing.invite_code == invite_code)
        .first()
    )
    if not db_testing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ссылка-приглашение недействительна",
        )

    if db_testing.status != TestingStatus.published:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Запись на это тестирование сейчас закрыта",
        )

    existing = (
        db.query(models.TestAssignment)
        .filter(
            models.TestAssignment.testing_id == db_testing.id,
            models.TestAssignment.user_id == user.id,
        )
        .order_by(models.TestAssignment.id.desc())
        .first()
    )
    if existing:
        return {
            "assignment_id": existing.id,
            "testing_id": db_testing.id,
            "testing_name": db_testing.name,
            "status": existing.status,
            "already_joined": True,
        }

    ensure_access_window_open(db_testing)

    assignment = models.TestAssignment(
        testing_id=db_testing.id,
        user_id=user.id,
        source=AssignmentSource.manually,
        status=AssignmentStatus.assigned,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return {
        "assignment_id": assignment.id,
        "testing_id": db_testing.id,
        "testing_name": db_testing.name,
        "status": assignment.status,
        "already_joined": False,
    }
