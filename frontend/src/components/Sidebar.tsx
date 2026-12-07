
import { NavLink } from 'react-router-dom';

const menuItems = [
  {
    title: 'Обзор',
    path: '/',
    end: true,
  },
  {
    title: 'Тестирования',
    path: '/testing',
    count: '4',
  },
  {
    title: 'Тесты',
    path: '/tests',
    count: '12',
  },
  {
    title: 'Результаты',
    path: '/results',
  },
  {
    title: 'Студенты',
    path: '/students',
  },
  {
    title: 'Настройки',
    path: '/settings',
  },
];

export const Sidebar = () => {
  return (
    <aside className="flex h-full w-52 shrink-0 flex-col 
    border-r border-dark-border bg-dark-panel px-2.5 py-3">
      <nav className="flex flex-col gap-1">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `flex h-9 items-center justify-between rounded-md 
            border-l-2 px-2.5 text-sm transition-colors ${
                isActive
                  ? 'border-accent bg-dark-hover text-text-main'
                  : 'border-transparent text-text-muted hover:bg-dark-hover hover:text-text-main'
              }`
            }
          >
            <span>{item.title}</span>

            {item.count && (
              <span className="text-xs text-text-muted">
                {item.count}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};
