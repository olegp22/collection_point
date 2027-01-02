const ACCESS_TIME_ZONE = 'Europe/Moscow';
const DAY_MILLISECONDS = 86_400_000;

const getAccessTodayTimestamp = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ACCESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);

  if (![year, month, day].every(Number.isInteger)) {
    throw new Error('Не удалось определить текущую дату.');
  }

  return Date.UTC(year, month - 1, day);
};

const parseDateInput = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return timestamp;
};

export const getAccessDateInputValue = (daysFromToday = 0) => {
  const date = new Date(getAccessTodayTimestamp() + daysFromToday * DAY_MILLISECONDS);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getDaysUntilAccessDate = (dateValue: string | null | undefined) => {
  if (!dateValue) return null;

  const deadline = parseDateInput(dateValue);
  if (deadline === null) return null;

  return Math.round((deadline - getAccessTodayTimestamp()) / DAY_MILLISECONDS);
};
