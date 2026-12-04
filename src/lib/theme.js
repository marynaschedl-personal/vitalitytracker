const THEMES = [
  {
    id: "light",
    cssVars: {
      "--background": "0 0% 100%",
      "--foreground": "0 0% 0%",
      "--card": "0 0% 96%",
      "--primary": "221 83% 53%",
    },
  },
  {
    id: "dark",
    cssVars: {
      "--background": "224 71% 4%",
      "--foreground": "213 31% 91%",
      "--card": "224 64% 9%",
      "--primary": "217 91% 60%",
    },
  },
  {
    id: "ocean",
    cssVars: {
      "--background": "210 40% 96%",
      "--foreground": "210 40% 10%",
      "--card": "210 40% 90%",
      "--primary": "210 80% 50%",
    },
  },
  {
    id: "forest",
    cssVars: {
      "--background": "120 30% 95%",
      "--foreground": "120 30% 10%",
      "--card": "120 30% 88%",
      "--primary": "120 70% 45%",
    },
  },
  {
    id: "sunset",
    cssVars: {
      "--background": "30 100% 96%",
      "--foreground": "30 80% 10%",
      "--card": "30 100% 88%",
      "--primary": "30 100% 55%",
    },
  },
  {
    id: "midnight",
    cssVars: {
      "--background": "275 100% 8%",
      "--foreground": "275 50% 90%",
      "--card": "275 100% 15%",
      "--primary": "275 90% 60%",
    },
  },
];

export function applyTheme(themeId) {
  const theme = THEMES.find((t) => t.id === themeId);
  if (theme) {
    Object.entries(theme.cssVars).forEach(([key, value]) => {
      document.documentElement.style.setProperty(key, value);
    });
  }
}
