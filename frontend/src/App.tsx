
import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { DashboardLayout } from './components/DashboardLayout';

import { Login } from './pages/Login';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { Tests } from './pages/Tests';
import { CreateTesting } from './pages/CreateTesting';
import { TestingDetails } from './pages/TestingDetails';
import { CreateTest } from './pages/CreateTest';
import { TestDetails } from './pages/TestDetails';
import { Settings } from './pages/Settings';
import { Results } from './pages/Results';
import { Students } from './pages/Students';

function App() {
  return (
    <Routes>
      {/* Авторизация */}
      <Route
        path="/login"
        element={<Login />}
      />

      {/* Основное приложение */}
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

        {/* Результаты */}
        <Route
          path="/results"
          element={<Results />}
        />

        <Route
          path="/results/:id"
          element={<Results />}
        />

        {/* Студенты */}
        <Route
          path="/students"
          element={<Students />}
        />

        {/* Настройки */}
        <Route
          path="/settings"
          element={<Settings />}
        />

        {/* Неизвестный адрес */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Route>
    </Routes>
  );
}

export default App;
