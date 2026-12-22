import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import Settings from "../components/Settings";
import { ThemeProvider } from "../lib/theme";

const TestSettings = () => {
  const [animate, setAnimate] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30);
  return (
    <ThemeProvider>
      <Settings
        {...{ animate, setAnimate, refreshInterval, setRefreshInterval }}
      />
    </ThemeProvider>
  );
};

const openSettings = () => {
  const view = render(<TestSettings />);
  fireEvent.click(screen.getByTestId("settings-button"));
  return view;
};

const mockSystemTheme = (isDark: boolean) => {
  const query = Object.assign(new EventTarget(), { matches: isDark });
  vi.stubGlobal("matchMedia", () => query);
  return (matches: boolean) => {
    query.matches = matches;
    query.dispatchEvent(new Event("change"));
  };
};

const theme = () => document.documentElement.dataset.theme;

describe("Settings", () => {
  beforeEach(() => localStorage.clear());

  it("should toggle the animation", async () => {
    openSettings();
    const animate = await screen.findByTestId("animate");
    expect(animate).toBeChecked();
    fireEvent.click(animate);
    expect(animate).not.toBeChecked();
  });

  it("should follow the system theme until one is chosen", async () => {
    const setSystemTheme = mockSystemTheme(true);
    openSettings();
    expect(theme()).toBe("dark");
    act(() => setSystemTheme(false));
    expect(theme()).toBe("light");

    fireEvent.click(await screen.findByRole("radio", { name: "Dark" }));
    expect(theme()).toBe("dark");
    act(() => setSystemTheme(true));
    act(() => setSystemTheme(false));
    expect(theme()).toBe("dark");
  });

  it("should remember the theme", async () => {
    mockSystemTheme(false);
    const { unmount } = openSettings();
    fireEvent.click(await screen.findByRole("radio", { name: "Dark" }));
    unmount();
    delete document.documentElement.dataset.theme;

    render(<TestSettings />);
    expect(theme()).toBe("dark");
  });
});
