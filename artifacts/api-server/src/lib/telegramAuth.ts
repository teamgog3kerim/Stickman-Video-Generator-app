import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_INIT_DATA_AGE_SECONDS = 24 * 60 * 60;
const FUTURE_CLOCK_TOLERANCE_SECONDS = 30;

export type VerifiedTelegramUser = {
  id: string;
  username: string | null;
  fullName: string;
  locale: "en" | "am" | "ar";
};

export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifiedTelegramUser | null {
  if (!initData || initData.length > 8192 || !botToken) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return null;
  }
  const receivedHash = params.get("hash");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) return null;

  const authDateText = params.get("auth_date");
  const authDate = authDateText ? Number(authDateText) : Number.NaN;
  if (
    !Number.isSafeInteger(authDate) ||
    authDate > nowSeconds + FUTURE_CLOCK_TOLERANCE_SECONDS ||
    nowSeconds - authDate > MAX_INIT_DATA_AGE_SECONDS
  ) {
    return null;
  }

  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expectedHash = createHmac("sha256", secretKey).update(dataCheckString).digest();
  const suppliedHash = Buffer.from(receivedHash, "hex");
  if (suppliedHash.length !== expectedHash.length || !timingSafeEqual(suppliedHash, expectedHash)) {
    return null;
  }

  const rawUser = params.get("user");
  if (!rawUser) return null;
  try {
    const user = JSON.parse(rawUser) as {
      id?: unknown;
      username?: unknown;
      first_name?: unknown;
      last_name?: unknown;
      language_code?: unknown;
    };
    if (typeof user.id === "number" && !Number.isSafeInteger(user.id)) return null;
    if (
      (typeof user.id !== "number" && typeof user.id !== "string") ||
      !/^[1-9]\d{0,19}$/.test(String(user.id))
    ) {
      return null;
    }

    const firstName = typeof user.first_name === "string" ? user.first_name.trim() : "";
    const lastName = typeof user.last_name === "string" ? user.last_name.trim() : "";
    const username = typeof user.username === "string" ? user.username.trim() : "";
    const fullName = [firstName, lastName].filter(Boolean).join(" ") || username;
    if (!fullName || fullName.length > 160) return null;

    return {
      id: String(user.id),
      username: username || null,
      fullName,
      locale:
        user.language_code === "am" || user.language_code === "ar"
          ? user.language_code
          : "en",
    };
  } catch {
    return null;
  }
}
