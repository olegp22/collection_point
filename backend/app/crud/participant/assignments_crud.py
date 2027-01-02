from sqlalchemy.orm import Session

from app import models
from app.models.enums import TestingAttemptStatus
from app.schemas.participant import MyAssignmentItem


def get_my_assignments(db: Session, user: models.User) -> list[MyAssignmentItem]:
    assignments = (
        db.query(models.TestAssignment)
        .filter(models.TestAssignment.user_id == user.id)
        .order_by(models.TestAssignment.create_at.desc())
        .all()
    )

    active_attempts = (
        db.query(models.TestingAttempt)
        .filter(
            models.TestingAttempt.user_id == user.id,
            models.TestingAttempt.status == TestingAttemptStatus.in_progress,
        )
        .all()
    )
    active_by_testing_id = {att.testing_id: att.id for att in active_attempts}

    result: list[MyAssignmentItem] = []
    for item in assignments:
        # A student sees only the entry test of a testing, never the
        # additional steps configured by the organizer.
        entry_step = None
        if item.testing:
            entry_step = next(
                (step for step in item.testing.test_links if step.is_entry),
                None,
            )
        if entry_step:
            main_test = entry_step.test
        elif item.testing is None:
            main_test = item.test
        else:
            main_test = None

        result.append(
            MyAssignmentItem(
                assignment_id=item.id,
                testing_id=item.testing_id,
                testing_name=item.testing.name if item.testing else None,
                testing_description=(
                    item.testing.description if item.testing else None
                ),
                testing_status=item.testing.status if item.testing else None,
                start_date=item.testing.start_date if item.testing else None,
                end_date=item.testing.end_date if item.testing else None,
                testing_test_id=entry_step.id if entry_step else None,
                test_id=main_test.id if main_test else None,
                test_title=main_test.title if main_test else None,
                test_description=main_test.description if main_test else None,
                test_instruction=main_test.instruction if main_test else None,
                source=item.source,
                status=item.status,
                created_at=item.create_at,
                active_attempt_id=(
                    active_by_testing_id.get(item.testing_id)
                    if item.testing_id is not None
                    else None
                ),
            )
        )
    return result
