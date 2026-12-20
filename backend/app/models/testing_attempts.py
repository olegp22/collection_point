import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from .enums import TestingAttemptStatus
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .users import User
    from .testings import Testing, TestingTest
    from .results import ResultTest


class TestingAttempt(Base):
    __tablename__ = "TestingAttempts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    testing_id: Mapped[int] = mapped_column(ForeignKey("Testings.id"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("Users.id"), nullable=False)
    current_testing_test_id: Mapped[int | None] = mapped_column(ForeignKey("TestingTest.id"), nullable=True)
    status: Mapped[TestingAttemptStatus] = mapped_column(
        SAEnum(
            TestingAttemptStatus,
            name="testing_attempt_status",
            values_callable=lambda enum: [e.value for e in enum],
        ),
        default=TestingAttemptStatus.in_progress,
        server_default="in_progress",
        nullable=False,
    )
    started_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.current_timestamp())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    testing: Mapped["Testing"] = relationship()
    user: Mapped["User"] = relationship()
    current_step: Mapped["TestingTest | None"] = relationship(foreign_keys=[current_testing_test_id])
    test_results: Mapped[list["ResultTest"]] = relationship(back_populates="testing_attempt")
