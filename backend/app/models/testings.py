from datetime import date
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    Numeric,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.config import FRONTEND_URL
from app.db.session import Base
from .enums import TestingStatus
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .results import ResultTest
    from .assignments import TestAssignment
    from .tests import Test

class Testing(Base):
    __tablename__ = "Testings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[TestingStatus] = mapped_column(
        SAEnum(TestingStatus, name="status_testing",
               values_callable=lambda enum: [e.value for e in enum]),
        default=TestingStatus.draft,
        server_default="draft",
        nullable=False,
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    invite_code: Mapped[str | None] = mapped_column(Text, unique=True, nullable=True)

    @property
    def invite_url(self) -> str | None:
        if not self.invite_code:
            return None
        return f"{FRONTEND_URL}/join/{self.invite_code}"

    test_links: Mapped[list["TestingTest"]] = relationship(
        back_populates="testing",
        cascade="all, delete-orphan",
        order_by="TestingTest.order_index",
    )
    transitions: Mapped[list["TestingTransition"]] = relationship(
        back_populates="testing",
        cascade="all, delete-orphan",
        order_by="TestingTransition.from_testing_test_id, TestingTransition.min_score",
    )
    results: Mapped[list["ResultTest"]] = relationship(back_populates="testing")
    assignments: Mapped[list["TestAssignment"]] = relationship(back_populates="testing")


class TestingTest(Base):
    __tablename__ = "TestingTest"
    __table_args__ = (
        CheckConstraint("order_index > 0", name="ck_testing_test_order"),
        CheckConstraint("time_limit_test >= 0", name="ck_testing_test_time_limit"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    testing_id: Mapped[int] = mapped_column(ForeignKey("Testings.id"), nullable=False)
    test_id: Mapped[int] = mapped_column(ForeignKey("Tests.id"), nullable=False)
    is_entry: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=1, server_default="1") #порядок тестов в тестиование 
    time_limit_test: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    attempts_limit: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)
    passing_score: Mapped[int] = mapped_column(Integer, nullable=False)# порого прохождения теста в этом тестирование 
    time_start: Mapped[object] = mapped_column(DateTime, server_default=func.current_timestamp())

    testing: Mapped["Testing"] = relationship(back_populates="test_links")
    test: Mapped["Test"] = relationship(back_populates="testing_links")


class TestingTransition(Base):
    __tablename__ = "TestingTransitions"
    __table_args__ = (
        CheckConstraint("min_score >= 0", name="ck_transition_min_score"),
        CheckConstraint("max_score IS NULL OR max_score > min_score", name="ck_transition_score_range"),
        CheckConstraint("from_testing_test_id <> to_testing_test_id", name="ck_transition_not_self"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    testing_id: Mapped[int] = mapped_column(ForeignKey("Testings.id"), nullable=False)
    from_testing_test_id: Mapped[int] = mapped_column(ForeignKey("TestingTest.id"), nullable=False)
    to_testing_test_id: Mapped[int] = mapped_column(ForeignKey("TestingTest.id"), nullable=False)
    min_score: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    max_score: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)

    testing: Mapped["Testing"] = relationship(back_populates="transitions")
    from_step: Mapped["TestingTest"] = relationship(foreign_keys=[from_testing_test_id])
    to_step: Mapped["TestingTest"] = relationship(foreign_keys=[to_testing_test_id])
