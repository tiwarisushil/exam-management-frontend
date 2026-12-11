export const DEFAULT_LOGIN_PANEL_COLOR = '#17342f';
export const DEFAULT_LOGIN_ACCENT_COLOR = '#245b4a';

function textOn(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((value) => parseInt(value, 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? '#000000' : '#ffffff';
}

export function organisationLoginPresentation(name, loginPage = {}) {
  const { panelColor, accentColor } = loginPage;
  const style = {};
  if (/^#[a-f\d]{6}$/i.test(panelColor)) {
    style['--login-panel-color'] = panelColor;
    style['--login-panel-text'] = textOn(panelColor);
  }
  if (/^#[a-f\d]{6}$/i.test(accentColor)) {
    style['--login-button-color'] = accentColor;
    style['--login-button-text'] = textOn(accentColor);
  }
  return {
    title: loginPage.title?.trim() || 'Sign in',
    message: loginPage.message?.trim() || `Use your ${name} email and password.`,
    style,
  };
}
