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
        result.append(
            MyAssignmentItem(
                assignment_id=item.id,
                testing_id=item.testing_id,
                testing_name=item.testing.name if item.testing else None,
                testing_status=item.testing.status if item.testing else None,
                test_id=item.test_id,
                test_title=item.test.title if item.test else None,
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
