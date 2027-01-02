import uuid
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload
from datetime import datetime

from app import models
from app.models.enums import GradingMode
from app.schemas.results import (
    AnswerItem, MatchingResultItem, OrderingResultItem, ParticipantAnswer,
    QuestionAnswerResult, ResultStep, ResultUser, TestAnswersDetail,
    TestResultSummary, TestingResultDetail, TestingResultSummary,
)


def _step_response(step):
    if step is None:
        return None
    return ResultStep(
        id=step.id, test_id=step.test_id,
        test_title=step.test.title, order_index=step.order_index,
        is_entry=step.is_entry,
    )


def _score_totals(results, current_step) -> tuple[Decimal, Decimal]:
    earned_by_step: dict[str, Decimal] = {}
    maximum_by_step: dict[str, Decimal] = {}

    for result in results:
        step_key = (
            f"step:{result.testing_test_id}"
            if result.testing_test_id is not None
            else f"attempt:{result.id}"
        )
        maximum_by_step.setdefault(step_key, result.max_score)
        if result.completed_at is not None and result.total_score is not None:
            earned_by_step[step_key] = result.total_score

    if current_step is not None:
        step_key = f"step:{current_step.id}"
        if step_key not in maximum_by_step:
            maximum_by_step[step_key] = sum(
                (link.max_score_question for link in current_step.test.question_links),
                Decimal("0"),
            )

    return (
        sum(earned_by_step.values(), Decimal("0")),
        sum(maximum_by_step.values(), Decimal("0")),
    )


def _summary(attempt):
    results = sorted(
        attempt.test_results,
        key=lambda result: (result.started_at or datetime.min, str(result.id)),
    )
    last = results[-1] if results else None
    total_score, max_score = _score_totals(results, attempt.current_step)
    return TestingResultSummary(
        attempt_id=attempt.id,
        testing_id=attempt.testing_id,
        testing_name=attempt.testing.name,
        user=ResultUser.model_validate(attempt.user),
        status=attempt.status,
        current_step=_step_response(attempt.current_step),
        last_attempted_step=_step_response(last.testing_step) if last else None,
        completed_steps=len({
            result.testing_test_id for result in results
            if result.completed_at is not None and result.testing_test_id is not None
        }),
        started_at=attempt.started_at,
        finished_at=attempt.finished_at,
        total_score=total_score,
        max_score=max_score,
        test_results=[_test_summary(result) for result in results],
    )


def _testing_query(db):
    return db.query(models.TestingAttempt).options(
        selectinload(models.TestingAttempt.user),
        selectinload(models.TestingAttempt.testing),
        selectinload(models.TestingAttempt.current_step)
        .selectinload(models.TestingTest.test)
        .selectinload(models.Test.question_links),
        selectinload(models.TestingAttempt.test_results)
        .selectinload(models.ResultTest.testing_step)
        .selectinload(models.TestingTest.test),
        selectinload(models.TestingAttempt.test_results).selectinload(models.ResultTest.test),
    )


def get_testing_results(
    db: Session, owner_id: uuid.UUID | None = None,
    testing_name: str | None = None, student: str | None = None,
    student_id: uuid.UUID | None = None, offset: int = 0, limit: int = 100,
):
    query = _testing_query(db).join(models.TestingAttempt.testing).join(models.TestingAttempt.user)
    if owner_id is not None:
        query = query.filter(models.TestingAttempt.user_id == owner_id)
    if student_id is not None:
        query = query.filter(models.TestingAttempt.user_id == student_id)
    if testing_name and testing_name.strip():
        query = query.filter(models.Testing.name.icontains(testing_name.strip(), autoescape=True))
    if student:
        full_name = (
            models.User.surname + " " + models.User.name + " "
            + func.coalesce(models.User.patronymic, "")
        )
        for word in student.split():
            query = query.filter(full_name.icontains(word, autoescape=True))
    attempts = query.order_by(
        models.TestingAttempt.started_at.desc(), models.TestingAttempt.id.desc(),
    ).offset(offset).limit(limit).all()
    return [_summary(attempt) for attempt in attempts]


def _test_summary(result):
    step = result.testing_step
    return TestResultSummary(
        attempt_id=result.id,
        testing_test_id=result.testing_test_id,
        test_id=result.test_id,
        test_title=result.test.title,
        attempt_number=result.attempt_number,
        status="completed" if result.completed_at is not None else "in_progress",
        total_score=result.total_score,
        max_score=result.max_score,
        passing_score=step.passing_score if step else None,
        is_entry=step.is_entry if step else None,
        order_index=step.order_index if step else None,
        percent=result.percent,
        passed=result.passed,
        started_at=result.started_at,
        completed_at=result.completed_at,
    )


def get_testing_result(db: Session, attempt_id: uuid.UUID, owner_id: uuid.UUID | None = None):
    query = _testing_query(db).filter(models.TestingAttempt.id == attempt_id)
    if owner_id is not None:
        query = query.filter(models.TestingAttempt.user_id == owner_id)
    attempt = query.first()
    if attempt is None:
        raise HTTPException(status_code=404, detail="Попытка тестирования не найдена")
    return TestingResultDetail(**_summary(attempt).model_dump())


def _answer_response(answer, items):
    if answer is None:
        return None
    return ParticipantAnswer(
        selected_options=[
            AnswerItem(id=option.answer_option_id,
                       value=option.answer_option.value if option.answer_option else None)
            for option in answer.selected_options
        ],
        text=answer.text_answer.content if answer.text_answer else None,
        ordering=[
            OrderingResultItem(
                item=AnswerItem(id=item.id_item, value=item.item.value if item.item else None),
                position=item.position,
            ) for item in answer.ordering_answers
        ],
        matching=[
            MatchingResultItem(
                left_item=AnswerItem(id=pair.left_item_id, value=items.get(pair.left_item_id)),
                right_item=AnswerItem(id=pair.right_item_id, value=items.get(pair.right_item_id)),
            ) for pair in answer.matching_answers
        ],
        generated_parameters=(answer.parameterized_answer.generated_parameters
                              if answer.parameterized_answer else None),
        numeric_answer=answer.parameterized_answer.answer if answer.parameterized_answer else None,
    )


def _grading_description(question_type, mode):
    descriptions = {
        "single_choice": "Полный балл только за выбор единственного правильного варианта; иначе 0.",
        "text_input": "Полный балл за совпадение с допустимым ответом без учета регистра и пробелов по краям; иначе 0.",
        "parameterized_task": "Полный балл при отклонении от вычисленного ответа не более 0.01; иначе 0.",
    }
    if question_type in descriptions:
        return descriptions[question_type]
    errors = {
        "multiple_choice": "Ошибки: лишние выбранные и пропущенные правильные варианты.",
        "ordering": "Ошибки: элементы с неверной или неуказанной позицией.",
        "matching": "Ошибки: лишние и пропущенные правильные пары.",
    }.get(question_type, "")
    if mode == GradingMode.partial_credit:
        return f"{errors} Балл = max(0, максимальный балл − штраф × число ошибок)."
    return f"{errors} Полный балл при отсутствии ошибок; иначе 0."


def _correct_answers(question):
    if question.type in {"single_choice", "multiple_choice", "text_input"}:
        return [option.value for option in question.answer_options if option.is_correct]

    if question.type == "matching":
        return [
            f"{item.value} → {pair.right_item.value}"
            for item in question.matching_items
            if item.side == "left"
            for pair in item.left_pairs
        ]

    if question.type == "ordering":
        return [
            f"{item.correct_position}. {item.value}"
            for item in sorted(question.ordering_items, key=lambda item: item.correct_position)
        ]

    if question.type == "parameterized_task" and question.parameterized_task:
        return [f"Формула: {question.parameterized_task.answer_formula}"]

    return []


def get_test_answers(
    db: Session, attempt_id: uuid.UUID, owner_id: uuid.UUID | None = None,
    include_correct_answers: bool = False,
):
    query = db.query(models.ResultTest).filter(models.ResultTest.id == attempt_id)
    if owner_id is not None:
        query = query.filter(models.ResultTest.user_id == owner_id)
    result = query.first()
    if result is None:
        raise HTTPException(status_code=404, detail="Попытка теста не найдена")

    answers = {answer.question_id: answer for answer in result.answers}
    links = {link.question_id: link for link in result.test.question_links}
    questions = {link.question_id: link.question for link in result.test.question_links}
    # Сохраняем видимость ответов на вопросы, впоследствии убранные из теста.
    questions.update({answer.question_id: answer.question for answer in result.answers})
    details = []
    for question_id, question in questions.items():
        link = links.get(question_id)
        answer = answers.get(question_id)
        graded = result.completed_at is not None and answer is not None
        details.append(QuestionAnswerResult(
            question_id=question_id, text=question.text, type=question.type,
            correct_answers=_correct_answers(question) if include_correct_answers else [],
            score=answer.score if graded else None,
            is_correct=answer.is_correct if graded else None,
            max_score=link.max_score_question if link else None,
            grading_mode=link.mode if link else None,
            penalty_per_error=link.penalty_per_error if link else None,
            grading_description=(
                _grading_description(question.type, link.mode) if link
                else "Настройки вопроса в тесте больше недоступны."
            ),
            answer=_answer_response(answer, {item.id: item.value for item in question.matching_items}),
        ))
    return TestAnswersDetail(
        **_test_summary(result).model_dump(),
        testing_attempt_id=result.testing_attempt_id,
        testing_id=result.testing_id, testing_name=result.testing.name,
        user=ResultUser.model_validate(result.user), questions=details,
    )
