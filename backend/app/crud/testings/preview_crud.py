from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.core.grading import (
    find_next_step,
    generate_task_parameters,
    grade_question,
)
from app.models.enums import MatchingSide
from app.schemas.preview import (
    AdminPreviewStepResponse,
    AdminPreviewSubmitRequest,
    AdminPreviewSubmitResponse,
    PreviewOptionItem,
    PreviewQuestionItem,
    QuestionResultItem,
)
from .testing_crud import get_testing_by_id
from .validators import ensure_not_deleted


def _resolve_step(
    db_testing: models.Testing,
    testing_test_id: int | None,
) -> models.TestingTest:
    if testing_test_id is not None:
        step = next((s for s in db_testing.test_links if s.id == testing_test_id), None)
        if not step:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Шаг с id {testing_test_id} не найден в этом тестировании",
            )
        return step

    entry_step = next((s for s in db_testing.test_links if s.is_entry), None)
    if not entry_step:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="В тестировании не задан стартовый тест (is_entry=true)",
        )
    return entry_step


def _build_preview_question(link: models.TestQuestion) -> PreviewQuestionItem:
    q = link.question
    item = PreviewQuestionItem(
        question_id=q.id,
        text=q.text,
        type=q.type,
        is_required=link.is_required,
        mode=link.mode,
        max_score=link.max_score_question,
        penalty_per_error=link.penalty_per_error,
        order_questions=link.order_questions,
    )

    match q.type:
        case "single_choice" | "multiple_choice":
            item.options = [
                PreviewOptionItem(id=opt.id, value=opt.value)
                for opt in q.answer_options
            ]
        case "matching":
            item.left_items = [
                PreviewOptionItem(id=m.id, value=m.value)
                for m in q.matching_items
                if m.side == MatchingSide.left
            ]
            item.right_items = [
                PreviewOptionItem(id=m.id, value=m.value)
                for m in q.matching_items
                if m.side == MatchingSide.right
            ]
        case "ordering":
            item.ordering_items = [
                PreviewOptionItem(id=o.id, value=o.value)
                for o in q.ordering_items
            ]
        case "parameterized_task":
            if q.parameterized_task:
                params, rendered = generate_task_parameters(q.parameterized_task)
                item.generated_parameters = params
                item.rendered_template = rendered

    return item


def get_admin_preview_step(
    db: Session,
    testing_id: int,
    testing_test_id: int | None = None,
) -> AdminPreviewStepResponse:
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя проходить удалённое тестирование")

    step = _resolve_step(db_testing, testing_test_id)
    test = step.test

    return AdminPreviewStepResponse(
        testing_id=db_testing.id,
        testing_name=db_testing.name,
        testing_status=db_testing.status,
        testing_test_id=step.id,
        test_id=test.id,
        test_title=test.title,
        description=test.description,
        instruction=test.instruction,
        order_index=step.order_index,
        is_entry=step.is_entry,
        time_limit_test=step.time_limit_test,
        passing_score=step.passing_score,
        questions=[_build_preview_question(link) for link in test.question_links],
    )


def submit_admin_preview_step(
    db: Session,
    testing_id: int,
    data: AdminPreviewSubmitRequest,
) -> AdminPreviewSubmitResponse:
    db_testing = get_testing_by_id(db, testing_id)
    ensure_not_deleted(db_testing, "Нельзя проходить удалённое тестирование")

    step = _resolve_step(db_testing, data.testing_test_id)
    test = step.test

    answers_by_qid = {ans.question_id: ans for ans in data.answers}
    question_results: list[QuestionResultItem] = []
    total_score = Decimal("0")
    max_score = Decimal("0")

    for link in test.question_links:
        q_max = Decimal(link.max_score_question)
        max_score += q_max
        ans = answers_by_qid.get(link.question_id)
        score, is_correct = grade_question(link, ans)
        total_score += score
        question_results.append(
            QuestionResultItem(
                question_id=link.question_id,
                score=score,
                max_score=q_max,
                is_correct=is_correct,
            )
        )

    percent = (
        (total_score / max_score * Decimal("100")).quantize(Decimal("0.01"))
        if max_score > 0
        else Decimal("0.00")
    )
    passed = total_score >= Decimal(step.passing_score)
    next_step = find_next_step(db_testing, step.id, total_score)

    return AdminPreviewSubmitResponse(
        testing_id=db_testing.id,
        testing_test_id=step.id,
        test_id=test.id,
        total_score=total_score,
        max_score=max_score,
        percent=percent,
        passing_score=step.passing_score,
        passed=passed,
        question_results=question_results,
        next_testing_test_id=next_step.id if next_step else None,
        next_test_id=next_step.test_id if next_step else None,
        testing_finished=next_step is None,
    )
