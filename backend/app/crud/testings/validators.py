from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from zoneinfo import ZoneInfo

from app import models
from app.models.enums import TestingStatus
from app.schemas.testings import TestingTransitionCreate

ACCESS_TIMEZONE = ZoneInfo("Europe/Moscow")


def validate_access_window(start_date: date | None, end_date: date | None) -> None:
    if start_date and end_date and end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Дата окончания не может быть раньше даты начала",
        )


def ensure_access_window_open(
    testing: models.Testing,
    current_date: date | None = None,
) -> None:
    today = current_date or datetime.now(ACCESS_TIMEZONE).date()
    if testing.start_date and today < testing.start_date:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Тестирование станет доступно {testing.start_date:%d.%m.%Y}",
        )
    if testing.end_date and today > testing.end_date:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Срок доступа к тестированию завершился {testing.end_date:%d.%m.%Y}",
        )


def get_test_max_scores(db: Session, test_ids: set[int]) -> dict[int, Decimal]:
    """Возвращает максимальный балл (сумму max_score_question) для каждого test_id."""
    if not test_ids:
        return {}
    rows = (
        db.query(
            models.TestQuestion.test_id,
            func.coalesce(func.sum(models.TestQuestion.max_score_question), 0),
        )
        .filter(models.TestQuestion.test_id.in_(test_ids))
        .group_by(models.TestQuestion.test_id)
        .all()
    )
    scores = {tid: Decimal("0") for tid in test_ids}
    for tid, total in rows:
        scores[tid] = Decimal(total)
    return scores


def validate_passing_scores(steps, max_scores_by_test_id: dict[int, Decimal]):
    for step in steps:
        test_max = max_scores_by_test_id.get(step.test_id, Decimal("0"))
        if Decimal(step.passing_score) > test_max:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"У теста {step.test_id} проходной балл ({step.passing_score}) "
                    f"превышает максимальный балл теста ({test_max})"
                ),
            )


def ensure_not_deleted(db_testing: models.Testing, detail: str):
    if db_testing.status == TestingStatus.deleted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=detail,
        )


def validate_single_entry(items) -> object:
    entry_items = [item for item in items if item.is_entry]
    if len(entry_items) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании должен быть ровно один стартовый тест (is_entry=true)",
        )
    return entry_items[0]


def ensure_steps_exist(
    referenced_ids: set[int],
    existing_step_ids: set[int],
    detail_template: str = "Шаги с id {ids} не найдены в этом тестировании",
):
    missing_ids = referenced_ids - existing_step_ids
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=detail_template.format(ids=sorted(missing_ids)),
        )


def build_transition_schemas(transitions, step_index: dict[int, int]) -> list[TestingTransitionCreate]:
    return [
        TestingTransitionCreate(
            from_index=step_index[tr.from_testing_test_id],
            to_index=step_index[tr.to_testing_test_id],
            min_score=tr.min_score,
            max_score=tr.max_score,
        )
        for tr in transitions
    ]


def validate_transitions(
    num_steps: int,
    transitions: list[TestingTransitionCreate],
    step_max_scores: list[Decimal] | None = None,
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

        if step_max_scores is not None:
            test_max = step_max_scores[tr.from_index]
            if tr.min_score > test_max:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=(
                        f"В переходе {tr.from_index} -> {tr.to_index} min_score ({tr.min_score}) "
                        f"превышает максимальный балл теста ({test_max})"
                    ),
                )
            if tr.max_score is not None and tr.max_score > test_max:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=(
                        f"В переходе {tr.from_index} -> {tr.to_index} max_score ({tr.max_score}) "
                        f"превышает максимальный балл теста ({test_max})"
                    ),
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
