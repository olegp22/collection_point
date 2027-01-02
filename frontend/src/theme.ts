export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'testcore-theme';

export const getTheme = (): ThemeMode =>
  localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';

export const setTheme = (theme: ThemeMode) => {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  document.documentElement.dataset.theme = theme;
};

export const initializeTheme = () => {
  document.documentElement.dataset.theme = getTheme();
};
