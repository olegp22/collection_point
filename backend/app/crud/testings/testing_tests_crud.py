from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.schemas.testings import (
    TestingTestAdd,
    TestingTestsOrderUpdate,
    TestingTransitionCreate,
)
from .testing_crud import get_testing_by_id
from .validators import (
    build_transition_schemas,
    ensure_not_deleted,
    ensure_steps_exist,
    get_test_max_scores,
    validate_passing_scores,
    validate_single_entry,
    validate_transitions,
)


def add_test_to_testing(db: Session, testing_id: int, data: TestingTestAdd):
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя изменять удалённое тестирование")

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

    step_index = {step.id: idx for idx, step in enumerate(existing_steps)}
    new_step_idx = len(existing_steps)

    referenced_ids = {tr.from_testing_test_id for tr in data.incoming_transitions} | {
        tr.to_testing_test_id for tr in data.outgoing_transitions
    }
    ensure_steps_exist(referenced_ids, set(step_index.keys()))

    all_transitions = build_transition_schemas(db_testing.transitions, step_index)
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
    all_test_ids = {step.test_id for step in existing_steps} | {data.test_id}
    max_scores = get_test_max_scores(db, all_test_ids)
    validate_passing_scores([data], max_scores)

    step_max_scores = [max_scores[step.test_id] for step in existing_steps] + [max_scores[data.test_id]]
    validate_transitions(len(existing_steps) + 1, all_transitions, step_max_scores)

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
    ensure_not_deleted(db_testing, "Нельзя изменять удалённое тестирование")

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
    ensure_not_deleted(db_testing, "Нельзя изменять удалённое тестирование")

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
    existing_ids = set(steps_by_id.keys())
    ensure_steps_exist(set(req_ids), existing_ids)

    omitted_ids = existing_ids - set(req_ids)
    if omitted_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Нужно передать порядок для всех шагов тестирования. Не указаны testing_test_id: {sorted(omitted_ids)}",
        )

    entry_item = validate_single_entry(data.items)
    if entry_item.order_index != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="У стартового теста (is_entry=true) order_index должен быть равен 1",
        )
    if sum(1 for item in data.items if item.order_index == 1) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="На первом уровне (order_index=1) может быть только один стартовый тест",
        )

    unique_levels = sorted({item.order_index for item in data.items})
    if unique_levels != list(range(1, len(unique_levels) + 1)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Уровни order_index должны идти подряд от 1 до {len(unique_levels)} без пропусков",
        )

    new_order_by_id = {item.testing_test_id: item.order_index for item in data.items}
    step_index = {step_id: idx for idx, step_id in enumerate(req_ids)}

    if data.transitions is not None:
        ref_ids = {tr.from_testing_test_id for tr in data.transitions} | {
            tr.to_testing_test_id for tr in data.transitions
        }
        ensure_steps_exist(
            ref_ids,
            existing_ids,
            "Шаги с id {ids} в transitions не найдены в этом тестировании",
        )
        transitions_to_check = data.transitions
    else:
        transitions_to_check = db_testing.transitions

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

    max_scores = get_test_max_scores(db, {steps_by_id[sid].test_id for sid in req_ids})
    step_max_scores = [max_scores[steps_by_id[sid].test_id] for sid in req_ids]
    validate_transitions(
        len(req_ids),
        build_transition_schemas(transitions_to_check, step_index),
        step_max_scores,
    )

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
