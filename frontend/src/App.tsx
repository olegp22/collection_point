import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { DashboardLayout } from './components/DashboardLayout';

import { Login } from './pages/Login';
import { Registration } from './pages/Registration';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { Tests } from './pages/Tests';
import { CreateTesting } from './pages/CreateTesting';
import { TestingDetails } from './pages/TestingDetails';
import { CreateTest } from './pages/CreateTest';
import { TestDetails } from './pages/TestDetails';
import { Settings } from './pages/Settings';
import { QuestionBank } from './pages/QuestionBank';

import { Results } from './pages/Results';
import { ResultDetails } from './pages/ResultDetails';

import { Students } from './pages/Students';
import { StudentDetails } from './pages/StudentDetails';

function App() {
  return (
    <Routes>

      {/*авторизация*/}

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/registration"
        element={<Registration />}
      />

      {/*основное приложение*/}

      <Route element={<DashboardLayout />}>

        {/*обзор*/}

        <Route
          path="/"
          element={<About />}
        />

        {/*тестирования*/}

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

        {/*библиотека тестов*/}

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

        <Route
          path="/questions"
          element={<QuestionBank />}
        />

        {/*результаты*/}

        <Route
          path="/results"
          element={<Results />}
        />

        <Route
          path="/results/:id"
          element={<ResultDetails />}
        />

        {/*студенты*/}

        <Route
          path="/students"
          element={<Students />}
        />

        <Route
          path="/students/:id"
          element={<StudentDetails />}
        />

        {/*настройки*/}

        <Route
          path="/settings"
          element={<Settings />}
        />

        {/*неизвестный адрес*/}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Route>

    </Routes>
  );
}

export default App;