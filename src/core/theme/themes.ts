export type ThemeId = "midnight" | "ember" | "crimson" | "daylight";

export const THEMES: { id: ThemeId; label: string; blurb: string; swatch: [string, string, string] }[] = [
  { id: "midnight", label: "Midnight", blurb: "Neutral dark", swatch: ["#0e0f12", "#1e2128", "#6ea8fe"] },
  { id: "ember", label: "Ember", blurb: "Warm copper on charcoal", swatch: ["#14100d", "#271e18", "#f0903a"] },
  { id: "crimson", label: "Crimson", blurb: "Deep red and black", swatch: ["#0b0708", "#1f1215", "#e0364f"] },
  { id: "daylight", label: "Daylight", blurb: "Clean light mode", swatch: ["#f7f7f5", "#f0efec", "#3563e9"] },
];

export const DEFAULT_THEME: ThemeId = "midnight";
export const THEME_STORAGE_KEY = "theme";

/** Inline script run before first paint so there is no flash of the wrong theme. */
export const themeBootScript = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t)document.documentElement.dataset.theme=t}catch(e){}`;
