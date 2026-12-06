from collections import defaultdict
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import TestingStatus
from app.schemas.testings import (
    TestingCreate,
    TestingTransitionCreate,
    TestingUpdate,
)


def _validate_transitions(
    num_steps: int,
    transitions: list[TestingTransitionCreate],
):
    by_source: dict[int, list[TestingTransitionCreate]] = defaultdict(list)
    adjacency: dict[int, set[int]] = defaultdict(set)

    for tr in transitions:
        if tr.from_index >= num_steps or tr.to_index >= num_steps:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Индексы переходов должны быть от 0 до {num_steps - 1}",
            )

        

        if tr.from_index == tr.to_index:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Шаг с индексом {tr.from_index} не может переходить сам в себя",
            )

        if tr.max_score is not None and tr.max_score <= tr.min_score:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"В переходе {tr.from_index} -> {tr.to_index} max_score должен быть больше min_score",
            )

        by_source[tr.from_index].append(tr)
        adjacency[tr.from_index].add(tr.to_index)

    # Проверяем, что диапазоны баллов [min_score, max_score) из одного шага не пересекаются
    for from_idx, rules in by_source.items():
        sorted_rules = sorted(
            rules,
            key=lambda r: (r.min_score, Decimal("Infinity") if r.max_score is None else r.max_score),
        )
        for prev, curr in zip(sorted_rules, sorted_rules[1:]):
            if prev.max_score is None or curr.min_score < prev.max_score:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"Диапазоны баллов для переходов из шага {from_idx} пересекаются",
                )

    # Проверяем граф переходов на отсутствие циклов (DFS)
    state: dict[int, int] = {}

    def has_cycle(node: int) -> bool:
        state[node] = 1
        for nxt in adjacency.get(node, ()):
            if state.get(nxt, 0) == 1:
                return True
            if state.get(nxt, 0) == 0 and has_cycle(nxt):
                return True
        state[node] = 2
        return False

    for idx in range(num_steps):
        if state.get(idx, 0) == 0 and has_cycle(idx):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="В логике переходов между тестами обнаружен цикл",
            )


def create_testing(db: Session, testing: TestingCreate):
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

    entry_tests = [item for item in testing.tests if item.is_entry]
    if len(entry_tests) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании должен быть ровно один стартовый (первый) тест (is_entry=true)",
        )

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

    _validate_transitions(len(testing.tests), testing.transitions)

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
        test_links=new_steps,
        transitions=new_transitions,
    )
    db.add(db_copy)
    db.commit()
    db.refresh(db_copy)
    return db_copy


def update_testing(db: Session, testing_id: int, data: TestingUpdate):
    db_testing = get_testing_by_id(db, testing_id)

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя редактировать удалённое тестирование",
        )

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

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя архивировать удалённое тестирование",
        )

    db_testing.status = TestingStatus.archived
    db.commit()
    db.refresh(db_testing)
    return db_testing


def publish_testing(db: Session, testing_id: int):
    db_testing = get_testing_by_id(db, testing_id)

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя опубликовать удалённое тестирование",
        )

    steps = db_testing.test_links
    if not steps:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Нельзя опубликовать тестирование без тестов",
        )

    entry_steps = [step for step in steps if step.is_entry]
    if len(entry_steps) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании должен быть ровно один стартовый тест (is_entry=true)",
        )

    empty_test_ids = sorted({step.test_id for step in steps if not step.test.question_links})
    if empty_test_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нельзя опубликовать тестирование: в тестах {empty_test_ids} нет вопросов",
        )

    # Проверяем переходы и достижимость всех шагов из стартового
    step_index = {step.id: idx for idx, step in enumerate(steps)}
    tr_schemas = [
        TestingTransitionCreate(
            from_index=step_index[tr.from_testing_test_id],
            to_index=step_index[tr.to_testing_test_id],
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in db_testing.transitions
    ]
    _validate_transitions(len(steps), tr_schemas)

    adjacency: dict[int, set[int]] = defaultdict(set)
    for tr in db_testing.transitions:
        adjacency[tr.from_testing_test_id].add(tr.to_testing_test_id)

    visited: set[int] = set()
    stack = [entry_steps[0].id]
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

    db_testing.status = TestingStatus.published
    db.commit()
    db.refresh(db_testing)
    return db_testing
