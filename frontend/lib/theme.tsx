import type { ReactNode } from "react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

export const THEME_MODES = ["system", "light", "dark"] as const;
export type ThemeMode = typeof THEME_MODES[number];

const STORAGE_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

interface ThemeContext {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  isDark: boolean;
}

const Context = createContext<ThemeContext>({
  mode: "system",
  setMode: () => {},
  isDark: false,
});

export const useTheme = () => useContext(Context);

const getStoredMode = (): ThemeMode => {
  const stored = localStorage.getItem(STORAGE_KEY);
  return THEME_MODES.find((mode) => mode === stored) ?? "system";
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setMode] = useState(getStoredMode);
  const [isSystemDark, setIsSystemDark] = useState(
    () => window.matchMedia(DARK_QUERY).matches
  );
  const isDark = mode === "system" ? isSystemDark : mode === "dark";

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const update = () => setIsSystemDark(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, [isDark]);

  useEffect(() => localStorage.setItem(STORAGE_KEY, mode), [mode]);

  const value = useMemo(() => ({ mode, setMode, isDark }), [mode, isDark]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
};
