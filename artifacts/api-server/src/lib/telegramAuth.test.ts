import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { verifyTelegramInitData } from "./telegramAuth";

const botToken = "test-only-token";
const now = 1_700_000_000;

function signedInitData(user: Record<string, unknown>): string {
  const params = new URLSearchParams({
    auth_date: String(now),
    user: JSON.stringify(user),
    signature: "third-party-signature-field",
  });
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  params.set("hash", createHmac("sha256", secretKey).update(dataCheckString).digest("hex"));
  return params.toString();
}

test("accepts a valid Telegram signature and extracts only signed identity fields", () => {
  const data = signedInitData({
    id: 42,
    username: "verified_user",
    first_name: "Verified",
    last_name: "User",
    language_code: "am",
  });
  assert.deepEqual(verifyTelegramInitData(data, botToken, now), {
    id: "42",
    username: "verified_user",
    fullName: "Verified User",
    locale: "am",
  });
});

test("rejects changed identity fields", () => {
  const params = new URLSearchParams(signedInitData({ id: 42, first_name: "Owner" }));
  params.set("user", JSON.stringify({ id: 43, first_name: "Attacker" }));
  assert.equal(verifyTelegramInitData(params.toString(), botToken, now), null);
});

test("rejects expired and future-dated data", () => {
  const data = signedInitData({ id: 42, first_name: "Owner" });
  assert.equal(verifyTelegramInitData(data, botToken, now + 86_401), null);
  assert.equal(verifyTelegramInitData(data, botToken, now - 31), null);
});

test("rejects malformed payloads and missing Telegram identity", () => {
  assert.equal(verifyTelegramInitData("user=%7B%7D", botToken, now), null);
  assert.equal(
    verifyTelegramInitData(signedInitData({ first_name: "No ID" }), botToken, now),
    null,
  );
});
