from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.user import users_router
from app.api.auth import auth_router
from app.api.questions import questions_router
from app.api.answers import answers_router
from app.api.tests import tests_routers
from app.api.testings import testings_router
from app.api.participant import participant_router
from app.api.results import results_router
from app.api.assignments import assignments_router

app = FastAPI()

# Список адресов, с которых можно делать запросы (пока локально)
origins = [
    "http://localhost:3000",
    "http://localhost:5174",
     "http://127.0.0.1:5500", # если использует Vite
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"], # Разрешаем все методы (GET, POST, PUT, DELETE)
    allow_headers=["*"], # Разрешаем все заголовки (включая Authorization)
)

app.include_router(users_router)
app.include_router(auth_router)
app.include_router(questions_router)
app.include_router(answers_router)
app.include_router(tests_routers)
app.include_router(testings_router)
app.include_router(participant_router)
app.include_router(results_router)
app.include_router(assignments_router)
