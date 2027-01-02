import os
import time
from sqlalchemy import inspect, text

from app.db.session import Base, SessionLocal, engine
import app.models  # noqa: F401 — регистрируем все таблицы в Base.metadata
from app.models.enums import UserRole
from app.models.users import Employes_code, User
from app.crud.user import pwd_context


def wait_for_db(retries: int = 30, delay: float = 1.0) -> None:
    for attempt in range(1, retries + 1):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except Exception as exc:
            if attempt == retries:
                raise RuntimeError("Не удалось подключиться к PostgreSQL") from exc
            time.sleep(delay)


def ensure_default_admin() -> None:
    admin_email = os.getenv("ADMIN_EMAIL", "admin@testcore.ru")
    admin_password = os.getenv("ADMIN_PASSWORD", "admin12345")

    db = SessionLocal()
    try:
        exists = db.query(User).filter(User.email == admin_email).first()
        if not exists:
            admin = User(
                email=admin_email,
                role=UserRole.admin,
                name="Администратор",
                surname="TestCore",
                patronymic=None,
                password=pwd_context.hash(admin_password),
            )
            db.add(admin)
            db.commit()
            print(f"[init_db] Создан администратор: {admin_email}")
    finally:
        db.close()


def ensure_default_employee_codes() -> None:
    default_codes = [
        ("admin", UserRole.admin),
        ("teacher", UserRole.teacher),
    ]
    db = SessionLocal()
    try:
        for code, role in default_codes:
            if not db.get(Employes_code, code):
                db.add(Employes_code(code=code, role=role))
        db.commit()
    finally:
        db.close()


def ensure_testing_date_columns() -> None:
    with engine.begin() as connection:
        columns = {
            column["name"]
            for column in inspect(connection).get_columns("Testings")
        }
        if "start_date" not in columns:
            connection.execute(text('ALTER TABLE "Testings" ADD COLUMN start_date DATE'))
        if "end_date" not in columns:
            connection.execute(text('ALTER TABLE "Testings" ADD COLUMN end_date DATE'))


if __name__ == "__main__":
    wait_for_db()
    Base.metadata.create_all(bind=engine)
    ensure_testing_date_columns()
    ensure_default_admin()
    ensure_default_employee_codes()
    print("[init_db] База данных готова.")
