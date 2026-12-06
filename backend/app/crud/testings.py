from collections import defaultdict
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.models.enums import TestingStatus
from app.schemas.testings import (
    TestingCreate,
    TestingTestAdd,
    TestingTestsOrderUpdate,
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


def add_test_to_testing(db: Session, testing_id: int, data: TestingTestAdd):
    db_testing = get_testing_by_id(db, testing_id)

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя изменять удалённое тестирование",
        )

    if not db.get(models.Test, data.test_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Тест с id {data.test_id} не найден",
        )

    existing_steps = db_testing.test_links

    if data.is_entry and any(step.is_entry for step in existing_steps):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании уже есть стартовый тест (is_entry=true)",
        )

    # Проверяем, что все упомянутые в переходах шаги принадлежат этому тестированию
    step_index = {step.id: idx for idx, step in enumerate(existing_steps)}
    new_step_idx = len(existing_steps)

    referenced_ids = {tr.from_testing_test_id for tr in data.incoming_transitions} | {
        tr.to_testing_test_id for tr in data.outgoing_transitions
    }
    missing_step_ids = referenced_ids - set(step_index.keys())
    if missing_step_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Шаги с id {sorted(missing_step_ids)} не найдены в этом тестировании",
        )

    # Валидируем весь граф целиком (старые + новые переходы): диапазоны и отсутствие циклов
    all_transitions = [
        TestingTransitionCreate(
            from_index=step_index[tr.from_testing_test_id],
            to_index=step_index[tr.to_testing_test_id],
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in db_testing.transitions
    ]
    all_transitions.extend(
        TestingTransitionCreate(
            from_index=step_index[tr.from_testing_test_id],
            to_index=new_step_idx,
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in data.incoming_transitions
    )
    all_transitions.extend(
        TestingTransitionCreate(
            from_index=new_step_idx,
            to_index=step_index[tr.to_testing_test_id],
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in data.outgoing_transitions
    )
    _validate_transitions(len(existing_steps) + 1, all_transitions)

    if data.order_index is not None:
        order_index = data.order_index
    else:
        max_order = max((step.order_index for step in existing_steps), default=0)
        order_index = max_order + 1

    db_step = models.TestingTest(
        testing_id=testing_id,
        test_id=data.test_id,
        is_entry=data.is_entry,
        order_index=order_index,
        time_limit_test=data.time_limit_test,
        passing_score=data.passing_score,
    )
    db.add(db_step)

    new_transitions = [
        models.TestingTransition(
            testing_id=testing_id,
            from_testing_test_id=tr.from_testing_test_id,
            to_step=db_step,
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in data.incoming_transitions
    ] + [
        models.TestingTransition(
            testing_id=testing_id,
            from_step=db_step,
            to_testing_test_id=tr.to_testing_test_id,
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in data.outgoing_transitions
    ]
    db.add_all(new_transitions)

    db.commit()
    db.refresh(db_testing)
    return db_testing


def remove_test_from_testing(db: Session, testing_id: int, test_or_step_id: int):
    db_testing = get_testing_by_id(db, testing_id)

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя изменять удалённое тестирование",
        )

    step = next((s for s in db_testing.test_links if s.id == test_or_step_id), None)
    if not step:
        by_test = [s for s in db_testing.test_links if s.test_id == test_or_step_id]
        if len(by_test) == 1:
            step = by_test[0]
        elif len(by_test) > 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Тест с test_id={test_or_step_id} добавлен в тестирование несколько раз. "
                    f"Передайте id конкретного шага из {[s.id for s in by_test]}"
                ),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тест в этом тестировании не найден",
            )

    db.query(models.TestingTransition).filter(
        (models.TestingTransition.from_testing_test_id == step.id)
        | (models.TestingTransition.to_testing_test_id == step.id)
    ).delete(synchronize_session=False)

    step_id = step.id
    test_id = step.test_id
    db.delete(step)
    db.commit()
    return {"detail": f"Шаг {step_id} (test_id={test_id}) убран из тестирования {testing_id}"}


def reorder_testing_tests(
    db: Session,
    testing_id: int,
    data: TestingTestsOrderUpdate,
):
    db_testing = get_testing_by_id(db, testing_id)

    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя изменять удалённое тестирование",
        )

    if not data.items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Список шагов для сортировки не может быть пустым",
        )

    req_ids = [item.testing_test_id for item in data.items]
    if len(req_ids) != len(set(req_ids)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Обнаружены повторяющиеся testing_test_id в списке",
        )

    steps_by_id = {step.id: step for step in db_testing.test_links}
    missing_ids = set(req_ids) - set(steps_by_id.keys())
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Шаги с id {sorted(missing_ids)} не найдены в этом тестировании",
        )

    omitted_ids = set(steps_by_id.keys()) - set(req_ids)
    if omitted_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нужно передать порядок для всех шагов тестирования. Не указаны testing_test_id: {sorted(omitted_ids)}",
        )

    # Ровно один стартовый тест, и он должен быть единственным на 1-м уровне
    entry_items = [item for item in data.items if item.is_entry]
    if len(entry_items) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании должен быть ровно один стартовый тест (is_entry=true)",
        )
    if entry_items[0].order_index != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="У стартового теста (is_entry=true) order_index должен быть равен 1",
        )
    level_one_items = [item for item in data.items if item.order_index == 1]
    if len(level_one_items) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="На первом уровне (order_index=1) может быть только один стартовый тест",
        )

    # Уровни должны идти подряд 1..K без пропусков (на уровнях >= 2 тесты могут иметь одинаковый order_index)
    unique_levels = sorted({item.order_index for item in data.items})
    expected_levels = list(range(1, len(unique_levels) + 1))
    if unique_levels != expected_levels:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Уровни order_index должны идти подряд от 1 до {len(unique_levels)} без пропусков",
        )

    new_order_by_id = {item.testing_test_id: item.order_index for item in data.items}
    step_index = {step_id: idx for idx, step_id in enumerate(req_ids)}

    # Определяем переходы для проверки (новые из запроса или текущие из БД)
    if data.transitions is not None:
        ref_ids = {tr.from_testing_test_id for tr in data.transitions} | {
            tr.to_testing_test_id for tr in data.transitions
        }
        bad_ids = ref_ids - set(steps_by_id.keys())
        if bad_ids:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Шаги с id {sorted(bad_ids)} в transitions не найдены в этом тестировании",
            )
        transitions_to_check = data.transitions
    else:
        transitions_to_check = db_testing.transitions

    # Проверяем, что каждый переход идёт строго на более высокий уровень
    for tr in transitions_to_check:
        from_level = new_order_by_id[tr.from_testing_test_id]
        to_level = new_order_by_id[tr.to_testing_test_id]
        if from_level >= to_level:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Переход {tr.from_testing_test_id} (уровень {from_level}) -> "
                    f"{tr.to_testing_test_id} (уровень {to_level}) должен вести на более высокий уровень"
                ),
            )

    tr_schemas = [
        TestingTransitionCreate(
            from_index=step_index[tr.from_testing_test_id],
            to_index=step_index[tr.to_testing_test_id],
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in transitions_to_check
    ]
    _validate_transitions(len(req_ids), tr_schemas)

    for item in data.items:
        step = steps_by_id[item.testing_test_id]
        step.order_index = item.order_index
        step.is_entry = item.is_entry

    if data.transitions is not None:
        db_testing.transitions.clear()
        db.flush()
        db_testing.transitions = [
            models.TestingTransition(
                from_testing_test_id=tr.from_testing_test_id,
                to_testing_test_id=tr.to_testing_test_id,
                min_score=tr.min_score,
                max_score=tr.max_score,
            )
            for tr in data.transitions
        ]

    db.commit()
    db.refresh(db_testing)
    return db_testing
