import uuid
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.core.grading import generate_task_parameters
from app.models.enums import MatchingSide, TestingAttemptStatus
from app.schemas.participant import TestAttemptStateResponse
from app.schemas.preview import PreviewOptionItem, PreviewQuestionItem


def _build_attempt_question(
    link: models.TestQuestion,
    saved_params: dict | None = None,
) -> PreviewQuestionItem:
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
            task = q.parameterized_task
            if task and saved_params is not None:
                item.generated_parameters = saved_params
                try:
                    item.rendered_template = task.template.format(**saved_params)
                except (KeyError, ValueError):
                    item.rendered_template = task.template

    return item


def _calc_remaining_seconds(
    started_at: datetime | None,
    completed_at: datetime | None,
    time_limit_minutes: int,
) -> int | None:
    if time_limit_minutes <= 0:
        return None
    if completed_at is not None or started_at is None:
        return 0

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    elapsed = int((now - started_at).total_seconds())
    remaining = (time_limit_minutes * 60) - elapsed
    return max(0, remaining)


def _to_test_attempt_response(attempt: models.ResultTest) -> TestAttemptStateResponse:
    test = attempt.test
    step = attempt.testing_step
    time_limit = step.time_limit_test if step else 0
    attempts_limit = step.attempts_limit if step else 1

    saved_params_by_qid: dict[int, dict] = {}
    for ua in attempt.answers:
        if ua.parameterized_answer is not None:
            saved_params_by_qid[ua.question_id] = ua.parameterized_answer.generated_parameters

    questions = [
        _build_attempt_question(link, saved_params_by_qid.get(link.question_id))
        for link in test.question_links
    ]

    return TestAttemptStateResponse(
        attempt_id=attempt.id,
        testing_attempt_id=attempt.testing_attempt_id,
        testing_id=attempt.testing_id,
        testing_test_id=attempt.testing_test_id,
        test_id=test.id,
        test_title=test.title,
        description=test.description,
        instruction=test.instruction,
        attempt_number=attempt.attempt_number,
        attempts_limit=attempts_limit,
        max_score=attempt.max_score,
        started_at=attempt.started_at,
        completed_at=attempt.completed_at,
        time_limit_minutes=time_limit,
        remaining_seconds=_calc_remaining_seconds(
            attempt.started_at,
            attempt.completed_at,
            time_limit,
        ),
        is_finished=attempt.completed_at is not None,
        questions=questions,
    )


def start_test_attempt(
    db: Session,
    test_id: int,
    testing_attempt_id: uuid.UUID,
    user: models.User,
) -> TestAttemptStateResponse:
    
    testing_attempt = db.get(models.TestingAttempt, testing_attempt_id)
    if not testing_attempt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Попытка тестирования не найдена",
        )

    if testing_attempt.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нет доступа к этой попытке тестирования",
        )

    if testing_attempt.status != TestingAttemptStatus.in_progress:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Прохождение тестирования уже завершено",
        )

    step = testing_attempt.current_step
    if not step or step.test_id != test_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Этот тест сейчас недоступен на текущем этапе тестирования",
        )

    # Если уже есть незавершённая попытка на этом шаге — возвращаем её
    active_attempt = (
        db.query(models.ResultTest)
        .filter(
            models.ResultTest.testing_attempt_id == testing_attempt.id,
            models.ResultTest.testing_test_id == step.id,
            models.ResultTest.user_id == user.id,
            models.ResultTest.completed_at.is_(None),
        )
        .first()
    )
    if active_attempt:
        return _to_test_attempt_response(active_attempt)

    used_attempts = (
        db.query(models.ResultTest.id)
        .filter(
            models.ResultTest.testing_attempt_id == testing_attempt.id,
            models.ResultTest.testing_test_id == step.id,
            models.ResultTest.user_id == user.id,
        )
        .count()
    )
    if step.attempts_limit > 0 and used_attempts >= step.attempts_limit:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Превышен лимит попыток ({step.attempts_limit}) для этого теста",
        )

    test = step.test
    max_score = sum(
        (Decimal(link.max_score_question) for link in test.question_links),
        Decimal("0"),
    )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    db_attempt = models.ResultTest(
        testing_attempt_id=testing_attempt.id,
        testing_test_id=step.id,
        testing_id=testing_attempt.testing_id,
        test_id=test.id,
        user_id=user.id,
        max_score=max_score,
        passed=None,
        started_at=now,
        completed_at=None,
        attempt_number=used_attempts + 1,
    )
    db.add(db_attempt)
    db.flush()

    # Фиксируем сгенерированные параметры для parameterized_task сразу при старте попытки
    for link in test.question_links:
        if link.question.type == "parameterized_task" and link.question.parameterized_task:
            params, _ = generate_task_parameters(link.question.parameterized_task)
            ua = models.UserAnswer(
                result_test_id=db_attempt.id,
                question_id=link.question_id,
                score=Decimal("0"),
                is_correct=False,
                parameterized_answer=models.StudentParameterizedAnswer(
                    generated_parameters=params,
                    answer=None,
                ),
            )
            db.add(ua)

    db.commit()
    db.refresh(db_attempt)
    return _to_test_attempt_response(db_attempt)


def get_test_attempt_state(
    db: Session,
    attempt_id: uuid.UUID,
    user: models.User,
) -> TestAttemptStateResponse:
    attempt = db.get(models.ResultTest, attempt_id)
    if not attempt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Попытка теста не найдена",
        )

    if attempt.user_id != user.id and user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нет доступа к этой попытке теста",
        )

    return _to_test_attempt_response(attempt)
