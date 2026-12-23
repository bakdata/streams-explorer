import { useEffect, useState } from "react";

export function useStoredState<T extends number | boolean>(
  key: string,
  initial: T
) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key);
    return stored === null ? initial : JSON.parse(stored);
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [
    key,
    value,
  ]);
  return [value, setValue] as const;
}
