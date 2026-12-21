import uuid
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from app.models.users import User, Employes_code
from app.schemas.user import UserCreate, UserUpdate
from app.models.enums import UserRole

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def get_user_by_email(db: Session, email: str):
    return db.query(User).filter(User.email == email).first()


def create_user(db: Session, user: UserCreate):
    hashed_password = pwd_context.hash(user.password.get_secret_value())
    employes_code = db.query(Employes_code).filter(Employes_code.code == user.employee_code).first()
    if employes_code:
        db_user = User(
            email=user.email,
            password=hashed_password,
            name=user.name,
            surname=user.surname,
            patronymic=user.patronymic,
            role = employes_code.role
        )
    else:
        db_user = User(
                    email=user.email,
                    password=hashed_password,
                    name=user.name,
                    surname=user.surname,
                    patronymic=user.patronymic,
                    role = UserRole.student
                )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def get_user_by_id(db: Session, user_id):
    # id приходит из JWT строкой, а колонка UUID — приводим к uuid.UUID
    if not isinstance(user_id, uuid.UUID):
        try:
            user_id = uuid.UUID(str(user_id))
        except ValueError:
            return None
    return db.query(User).filter(User.id == user_id).first()

def update_user(db: Session, user_id: int, user_data: UserUpdate):
    db_user = db.query(User).filter(User.id == user_id).first()
    if db_user:
        db_user.email = user_data.email
        db_user.name = user_data.name
        db_user.surname = user_data.surname
        db_user.patronymic = user_data.patronymic
        db.commit()
        db.refresh(db_user)
    return db_user

def verify_password(plain_password: str, hashed_password: str):
    return pwd_context.verify(plain_password, hashed_password)