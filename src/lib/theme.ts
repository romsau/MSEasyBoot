export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

const STORAGE_KEY = "mseasyboot.theme";

export function savedTheme(): Theme {
  const storedTheme = localStorage.getItem(STORAGE_KEY);
  return THEMES.find((theme) => theme === storedTheme) ?? "system";
}

export function applyTheme(): void {
  const theme = savedTheme();
  const isDark =
    theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
}

export function chooseTheme(theme: Theme): void {
  localStorage.setItem(STORAGE_KEY, theme);
  applyTheme();
}
