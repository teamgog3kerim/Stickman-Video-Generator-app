import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import { and, eq, gt } from "drizzle-orm";
import { db, sessionsTable, usersTable } from "@workspace/db";

export const SESSION_COOKIE = "stickman_session";
export const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  fullName: string;
  telegramUserId: string;
  telegramUsername: string | null;
  role: "user" | "admin";
  locale: "en" | "am" | "ar";
  contentLanguage: "en" | "am" | "ar";
};

declare global {
  namespace Express {
    interface Request {
      authUser?: SessionUser;
      authSessionTokenHash?: string;
    }
  }
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_LIFETIME_MS,
};

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || token.length < 32) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }

  const tokenHash = hashSessionToken(token);
  const [session] = await db
    .select({
      tokenHash: sessionsTable.tokenHash,
      id: usersTable.id,
      fullName: usersTable.fullName,
      telegramUserId: usersTable.telegramUserId,
      telegramUsername: usersTable.telegramUsername,
      role: usersTable.role,
      locale: usersTable.locale,
      contentLanguage: usersTable.contentLanguage,
    })
    .from(sessionsTable)
    .innerJoin(usersTable, eq(sessionsTable.userId, usersTable.id))
    .where(
      and(
        eq(sessionsTable.tokenHash, tokenHash),
        gt(sessionsTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!session) {
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
    res.status(401).json({ error: "Your session has expired. Sign in again." });
    return;
  }

  if (!session.telegramUserId) {
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
    res.status(401).json({ error: "This account must sign in through Telegram." });
    return;
  }

  const telegramUserId = session.telegramUserId;
  const { tokenHash: _tokenHash, ...user } = session;
  req.authUser = { ...user, telegramUserId };
  req.authSessionTokenHash = tokenHash;
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!req.authUser) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }
  if (req.authUser.role !== "admin") {
    res.status(403).json({ error: "Administrator access is required." });
    return;
  }
  next();
};

export function safeUser(
  user: Omit<SessionUser, "telegramUserId"> & { telegramUserId: string | null },
): SessionUser {
  if (!user.telegramUserId) {
    throw new Error("An account without a verified Telegram identity cannot be serialized.");
  }
  return {
    id: user.id,
    fullName: user.fullName,
    telegramUserId: user.telegramUserId,
    telegramUsername: user.telegramUsername,
    role: user.role,
    locale: user.locale,
    contentLanguage: user.contentLanguage,
  };
}
