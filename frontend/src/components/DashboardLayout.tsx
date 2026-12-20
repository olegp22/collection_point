import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';

export const DashboardLayout = () => {
  return (
    <div className="h-screen w-full flex flex-col bg-dark-bg text-text-main overflow-hidden">

      {/* Шапка */}
      <Header />

      {/* Основная область */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Боковая панель */}
        <Sidebar />

        {/* Контент */}
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-dark-bg">
          <Outlet />
        </main>

      </div>

      {/* Футер */}
      <Footer />

    </div>
  );
};