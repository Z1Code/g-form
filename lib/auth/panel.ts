import crypto from "crypto";

export const PANEL_SESSION_COOKIE = "gform_panel_session";
const PANEL_SESSION_VALUE = "ok";
const FALLBACK_PANEL_PASSWORD = "gform-2026";

export function getPanelPassword(): string {
  return process.env.PANEL_ACCESS_PASSWORD || FALLBACK_PANEL_PASSWORD;
}

export function isPanelSession(value?: string): boolean {
  return value === PANEL_SESSION_VALUE;
}

export function createPanelSessionValue(): string {
  return PANEL_SESSION_VALUE;
}

export function verifyPanelPassword(input: string): boolean {
  const expected = getPanelPassword();
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
