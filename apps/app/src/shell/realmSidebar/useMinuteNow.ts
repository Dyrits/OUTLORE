import { useEffect, useState } from "react";

/** The current time, renewed each minute, so a note such as "3m" keeps up while nothing else changes. */
export const useMinuteNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};
