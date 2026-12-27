import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';

import { getTests } from '../api/tests';
import { getTestings } from '../api/testings';
import { getAccessToken } from '../api/client';

const menuItems = [
  {
    title: 'Обзор',
    path: '/',
    end: true,
  },
  {
    title: 'Тестирования',
    path: '/testing',
    countKey: 'testings',
  },
  {
    title: 'Тесты',
    path: '/tests',
    countKey: 'tests',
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
  const [counts, setCounts] = useState<{ testings?: number; tests?: number }>({});

  //счётчики рядом с разделами — как в дизайн-ветке, но из API
  useEffect(() => {
    if (!getAccessToken()) return;

    let isMounted = true;

    Promise.all([getTestings(), getTests()])
      .then(([testings, tests]) => {
        if (!isMounted) return;
        setCounts({ testings: testings.length, tests: tests.length });
      })
      .catch(() => undefined);

    return () => {
      isMounted = false;
    };
  }, []);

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

            {item.countKey === 'testings' && counts.testings !== undefined && (
              <span className="text-xs text-text-muted">
                {counts.testings}
              </span>
            )}

            {item.countKey === 'tests' && counts.tests !== undefined && (
              <span className="text-xs text-text-muted">
                {counts.tests}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};
