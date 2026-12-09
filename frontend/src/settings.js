// Display settings (text size, spacing, font, theme). Saved in this browser only.
export const DEFAULT_SETTINGS = { textSize: 'medium', spacing: 'normal', font: 'readable', theme: 'light' };

export const TEXT_SIZES = { small: '90%', medium: '100%', large: '118%', xlarge: '136%' };

const KEY = 'settings';

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode: still apply for this visit */ }
}

// Puts the settings on the <html> element, where index.css reads them
export function applySettings(settings) {
  const root = document.documentElement;
  root.style.fontSize = TEXT_SIZES[settings.textSize] || TEXT_SIZES.medium;
  root.dataset.spacing = settings.spacing;
  root.dataset.font = settings.font;
  root.dataset.theme = settings.theme;
}
