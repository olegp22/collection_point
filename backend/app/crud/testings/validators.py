from collections import defaultdict
from decimal import Decimal
from fastapi import HTTPException, status

from app import models
from app.models.enums import TestingStatus
from app.schemas.testings import TestingTransitionCreate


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
