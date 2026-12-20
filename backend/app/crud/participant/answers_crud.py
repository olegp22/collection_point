import uuid
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.core.grading import find_next_step, grade_question
from app.models.enums import AssignmentStatus, MatchingSide, TestingAttemptStatus
from app.schemas.participant import FinishTestAttemptResponse, SaveAnswerResponse
from app.schemas.preview import (
    MatchingAnswerInput,
    OrderingAnswerInput,
    QuestionAnswerInput,
    QuestionResultItem,
)
from .test_attempts_crud import _calc_remaining_seconds


def _user_answer_to_input(ua: models.UserAnswer, question_type: str) -> QuestionAnswerInput:
    match question_type:
        case "single_choice" | "multiple_choice":
            return QuestionAnswerInput(
                question_id=ua.question_id,
                selected_option_ids=[
                    opt.answer_option_id
                    for opt in ua.selected_options
                    if opt.answer_option_id is not None
                ],
            )
        case "text_input":
            return QuestionAnswerInput(
                question_id=ua.question_id,
                text=ua.text_answer.content if ua.text_answer else None,
            )
        case "ordering":
            return QuestionAnswerInput(
                question_id=ua.question_id,
                ordering=[
                    OrderingAnswerInput(item_id=item.id_item, position=item.position)
                    for item in ua.ordering_answers
                    if item.position is not None
                ],
            )
        case "matching":
            return QuestionAnswerInput(
                question_id=ua.question_id,
                matching=[
                    MatchingAnswerInput(
                        left_item_id=pair.left_item_id,
                        right_item_id=pair.right_item_id,
                    )
                    for pair in ua.matching_answers
                ],
            )
        case "parameterized_task":
            pa = ua.parameterized_answer
            return QuestionAnswerInput(
                question_id=ua.question_id,
                numeric_answer=pa.answer if pa else None,
                generated_parameters=pa.generated_parameters if pa else None,
            )
    return QuestionAnswerInput(question_id=ua.question_id)


def save_attempt_answer(
    db: Session,
    attempt_id: uuid.UUID,
    data: QuestionAnswerInput,
    user: models.User,
) -> SaveAnswerResponse:
    attempt = db.get(models.ResultTest, attempt_id)
    if not attempt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Попытка теста не найдена",
        )

    if attempt.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Нет доступа к этой попытке теста",
        )

    if attempt.completed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Попытка уже завершена, изменение ответов невозможно",
        )

    time_limit = attempt.testing_step.time_limit_test if attempt.testing_step else 0
    remaining = _calc_remaining_seconds(attempt.started_at, attempt.completed_at, time_limit)
    if remaining == 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Время на прохождение теста истекло",
        )

    link = next((l for l in attempt.test.question_links if l.question_id == data.question_id), None)
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Вопрос с id {data.question_id} не относится к этому тесту",
        )

    question = link.question
    ua = next((a for a in attempt.answers if a.question_id == data.question_id), None)
    if not ua:
        ua = models.UserAnswer(
            result_test_id=attempt.id,
            question_id=data.question_id,
            score=Decimal("0"),
            is_correct=False,
        )
        db.add(ua)
        db.flush()

    match question.type:
        case "single_choice" | "multiple_choice":
            selected = list(dict.fromkeys(data.selected_option_ids or []))
            if question.type == "single_choice" and len(selected) > 1:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Для вопроса с одиночным выбором можно выбрать только один вариант",
                )
            valid_ids = {opt.id for opt in question.answer_options}
            invalid_ids = set(selected) - valid_ids
            if invalid_ids:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"Варианты ответа {sorted(invalid_ids)} не принадлежат этому вопросу",
                )
            ua.selected_options.clear()
            db.flush()
            ua.selected_options = [
                models.StudentSelectedOption(answer_option_id=opt_id)
                for opt_id in selected
            ]

        case "text_input":
            if ua.text_answer is None:
                ua.text_answer = models.StudentTextAnswer(content=data.text)
            else:
                ua.text_answer.content = data.text

        case "ordering":
            valid_ids = {item.id for item in question.ordering_items}
            provided = data.ordering or []
            invalid_ids = {item.item_id for item in provided} - valid_ids
            if invalid_ids:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"Элементы {sorted(invalid_ids)} не принадлежат этому вопросу",
                )
            ua.ordering_answers.clear()
            db.flush()
            ua.ordering_answers = [
                models.StudentOrderingAnswer(id_item=item.item_id, position=item.position)
                for item in provided
            ]

        case "matching":
            valid_left = {m.id for m in question.matching_items if m.side == MatchingSide.left}
            valid_right = {m.id for m in question.matching_items if m.side == MatchingSide.right}
            provided = data.matching or []
            for pair in provided:
                if pair.left_item_id not in valid_left or pair.right_item_id not in valid_right:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail="Указаны некорректные left_item_id или right_item_id для этого вопроса",
                    )
            ua.matching_answers.clear()
            db.flush()
            ua.matching_answers = [
                models.StudentMatchingAnswer(
                    left_item_id=pair.left_item_id,
                    right_item_id=pair.right_item_id,
                )
                for pair in provided
            ]

        case "parameterized_task":
            if ua.parameterized_answer is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail="Для этой задачи не сгенерированы параметры",
                )
            ua.parameterized_answer.answer = data.numeric_answer

    db.commit()
    return SaveAnswerResponse(attempt_id=attempt.id, question_id=data.question_id, saved=True)


def evaluate_and_close_attempt(
    db: Session,
    attempt: models.ResultTest,
) -> tuple[Decimal, Decimal, Decimal, bool, list[QuestionResultItem]]:
    """Оценивает сохранённые ответы попытки и проставляет итоги в ResultTest."""
    answers_by_qid = {ua.question_id: ua for ua in attempt.answers}
    question_results: list[QuestionResultItem] = []
    total_score = Decimal("0")
    max_score = Decimal("0")

    for link in attempt.test.question_links:
        q_max = Decimal(link.max_score_question)
        max_score += q_max
        ua = answers_by_qid.get(link.question_id)

        if ua is not None:
            ans_input = _user_answer_to_input(ua, link.question.type)
            score, is_correct = grade_question(link, ans_input)
            ua.score = score
            ua.is_correct = is_correct
        else:
            score, is_correct = Decimal("0"), False
            ua = models.UserAnswer(
                result_test_id=attempt.id,
                question_id=link.question_id,
                score=score,
                is_correct=is_correct,
            )
            db.add(ua)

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
    passing_score = attempt.testing_step.passing_score if attempt.testing_step else 0
    passed = total_score >= Decimal(passing_score)

    attempt.total_score = total_score
    attempt.max_score = max_score
    attempt.percent = percent
    attempt.passed = passed
    attempt.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)

    return total_score, max_score, percent, passed, question_results


def finish_test_attempt(
    db: Session,
    attempt_id: uuid.UUID,
    user: models.User,
) -> FinishTestAttemptResponse:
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

    if attempt.completed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Эта попытка уже завершена",
        )

    total_score, max_score, percent, passed, question_results = evaluate_and_close_attempt(db, attempt)
    step = attempt.testing_step
    passing_score = step.passing_score if step else 0

    next_step = None
    can_retry = False
    testing_finished = True

    testing_attempt = attempt.testing_attempt
    if testing_attempt and testing_attempt.status == TestingAttemptStatus.in_progress and step:
        next_step = find_next_step(testing_attempt.testing, step.id, total_score)
        if next_step is not None:
            testing_attempt.current_testing_test_id = next_step.id
            testing_finished = False
        else:
            has_outgoing = any(
                tr.from_testing_test_id == step.id
                for tr in testing_attempt.testing.transitions
            )
            has_attempts_left = step.attempts_limit == 0 or attempt.attempt_number < step.attempts_limit
            if has_outgoing and has_attempts_left:
                can_retry = True
                testing_finished = False
            else:
                testing_attempt.status = TestingAttemptStatus.completed
                testing_attempt.current_testing_test_id = None
                testing_attempt.finished_at = attempt.completed_at
                testing_finished = True

                assignment = (
                    db.query(models.TestAssignment)
                    .filter(
                        models.TestAssignment.testing_id == testing_attempt.testing_id,
                        models.TestAssignment.user_id == testing_attempt.user_id,
                        models.TestAssignment.status == AssignmentStatus.started,
                    )
                    .order_by(models.TestAssignment.id.desc())
                    .first()
                )
                if assignment:
                    assignment.status = AssignmentStatus.completed

    db.commit()
    return FinishTestAttemptResponse(
        attempt_id=attempt.id,
        testing_attempt_id=attempt.testing_attempt_id,
        testing_id=attempt.testing_id,
        test_id=attempt.test_id,
        total_score=total_score,
        max_score=max_score,
        percent=percent,
        passing_score=passing_score,
        passed=passed,
        question_results=question_results,
        next_testing_test_id=next_step.id if next_step else None,
        next_test_id=next_step.test_id if next_step else None,
        can_retry=can_retry,
        testing_finished=testing_finished,
    )
