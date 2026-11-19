interface TelegramThemeParams {
  bg_color?: string;
  text_color?: string;
  secondary_bg_color?: string;
  button_color?: string;
  button_text_color?: string;
}

interface TelegramBackButton {
  show(): void;
  hide(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

interface TelegramInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface TelegramWebApp {
  initData: string;
  themeParams: TelegramThemeParams;
  viewportHeight: number;
  safeAreaInset?: TelegramInsets;
  contentSafeAreaInset?: TelegramInsets;
  BackButton: TelegramBackButton;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  onEvent(event: 'themeChanged' | 'viewportChanged', callback: () => void): void;
  offEvent(event: 'themeChanged' | 'viewportChanged', callback: () => void): void;
}

interface Window {
  Telegram?: { WebApp: TelegramWebApp };
}
