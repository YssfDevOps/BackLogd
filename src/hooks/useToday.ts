import { useEffect, useState } from 'react';
import { todayIsoDate } from '../utils/time';

const CHECK_MS = 60_000;

/** The current day. Moves on by itself when the app stays open past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(todayIsoDate);
  useEffect(() => {
    const check = () => setToday(todayIsoDate());
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
