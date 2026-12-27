
import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { DashboardLayout } from './components/DashboardLayout';

// Авторизация
import { Login } from './pages/Login';
import { Registration } from './pages/Registration';

// Основные страницы
import { About } from './pages/About';
import { Home } from './pages/Home';
import { Tests } from './pages/Tests';
import { CreateTesting } from './pages/CreateTesting';
import { TestingDetails } from './pages/TestingDetails';
import { CreateTest } from './pages/CreateTest';
import { TestDetails } from './pages/TestDetails';
import { Settings } from './pages/Settings';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { JoinTesting } from './pages/JoinTesting';

// Результаты организатора
import { Results } from './pages/Results';
import { ResultDetails } from './pages/ResultDetails';

// Студенты
import { Students } from './pages/Students';
import { StudentDetails } from './pages/StudentDetails';

// Страницы студента
import { StudentStart } from './pages/StudentStart';
import { StudentTest } from './pages/StudentTest';
import { StudentResult } from './pages/StudentResult';

function App() {
  return (
    <Routes>

      {/* Авторизация */}

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/registration"
        element={<Registration />}
      />

      {/* Основное приложение организатора */}

      <Route element={<DashboardLayout />}>

        {/* Обзор */}

        <Route
          path="/"
          element={<About />}
        />

        {/* Тестирования */}

        <Route
          path="/testing"
          element={<Home />}
        />

        <Route
          path="/testing/new"
          element={<CreateTesting />}
        />

        <Route
          path="/testing/:id"
          element={<TestingDetails />}
        />

        {/* Библиотека тестов */}

        <Route
          path="/tests"
          element={<Tests />}
        />

        <Route
          path="/tests/new"
          element={<CreateTest />}
        />

        <Route
          path="/tests/:id"
          element={<TestDetails />}
        />

        {/* Банк вопросов */}

        <Route
          path="/questions"
          element={<QuestionBankPage />}
        />

        {/* Результаты */}

        <Route
          path="/results"
          element={<Results />}
        />

        <Route
          path="/results/:id"
          element={<ResultDetails />}
        />

        {/* Студенты */}

        <Route
          path="/students"
          element={<Students />}
        />

        <Route
          path="/students/:id"
          element={<StudentDetails />}
        />

        {/* Настройки */}

        <Route
          path="/settings"
          element={<Settings />}
        />

      </Route>

      {/* Студенческая часть — без DashboardLayout */}

      <Route
        path="/join/:inviteCode"
        element={<JoinTesting />}
      />

      <Route
        path="/student"
        element={<StudentStart />}
      />

      <Route
        path="/student/test/:testId"
        element={<StudentTest />}
      />

      <Route
        path="/student/result/:attemptId"
        element={<StudentResult />}
      />

      {/* Демонстрационные состояния результата */}

      <Route
        path="/student/result"
        element={<StudentResult />}
      />

      {/* Неизвестный адрес */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  );
}

export default App;
