import { randomBytes } from "node:crypto";
import { Router, type IRouter, type Response } from "express";
import { and, eq, isNotNull } from "drizzle-orm";
import {
  AuthenticateTelegramBody,
  GetCurrentUserResponse,
  UpdateUserPreferencesBody,
} from "@workspace/api-zod";
import { db, sessionsTable, usersTable } from "@workspace/db";
import {
  hashSessionToken,
  requireAuth,
  safeUser,
  SESSION_COOKIE,
  SESSION_LIFETIME_MS,
  sessionCookieOptions,
} from "../middlewares/auth";
import { verifyTelegramInitData } from "../lib/telegramAuth";

const router: IRouter = Router();
const OWNER_TELEGRAM_USERNAME = "eximmanabdistad";

async function createSession(userId: string, res: Response): Promise<void> {
  const rawToken = randomBytes(32).toString("base64url");
  await db.insert(sessionsTable).values({
    tokenHash: hashSessionToken(rawToken),
    userId,
    expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
  });
  res.cookie(SESSION_COOKIE, rawToken, sessionCookieOptions);
}

router.post("/auth/telegram", async (req, res): Promise<void> => {
  const parsed = AuthenticateTelegramBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Open this app from Telegram to sign in." });
    return;
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    res.status(503).json({ error: "Telegram sign-in is not configured yet." });
    return;
  }
  const identity = verifyTelegramInitData(parsed.data.initData, botToken);
  if (!identity) {
    res.status(401).json({ error: "Telegram sign-in data is invalid or expired. Reopen the app from Telegram." });
    return;
  }

  try {
    let [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.telegramUserId, identity.id))
      .limit(1);

    if (!user) {
      const isRequestedOwner =
        identity.username?.toLowerCase() === OWNER_TELEGRAM_USERNAME;
      if (isRequestedOwner) {
        const [existingAdmin] = await db
          .select({ id: usersTable.id, telegramUserId: usersTable.telegramUserId })
          .from(usersTable)
          .where(and(eq(usersTable.role, "admin"), isNotNull(usersTable.telegramUserId)))
          .limit(1);
        if (existingAdmin && existingAdmin.telegramUserId !== identity.id) {
          res.status(409).json({ error: "The administrator account has already been bound to another Telegram identity." });
          return;
        }
      }

      const [created] = await db
        .insert(usersTable)
        .values({
          fullName: identity.fullName,
          telegramUserId: identity.id,
          username: null,
          telegramUsername: identity.username,
          role:
            identity.username?.toLowerCase() === OWNER_TELEGRAM_USERNAME
              ? "admin"
              : "user",
          locale: identity.locale,
          contentLanguage: identity.locale,
        })
        .onConflictDoNothing({ target: usersTable.telegramUserId })
        .returning();

      user = created;
      if (!user) {
        [user] = await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.telegramUserId, identity.id))
          .limit(1);
      }
    } else {
      const [updated] = await db
        .update(usersTable)
        .set({
          fullName: identity.fullName,
          telegramUsername: identity.username,
        })
        .where(eq(usersTable.id, user.id))
        .returning();
      user = updated ?? user;
    }

    if (!user?.telegramUserId) {
      res.status(500).json({ error: "Telegram account could not be created." });
      return;
    }

    await createSession(user.id, res);
    res.json(
      GetCurrentUserResponse.parse({
        id: user.id,
        fullName: user.fullName,
        telegramUserId: user.telegramUserId,
        telegramUsername: user.telegramUsername,
        role: user.role,
        locale: user.locale,
        contentLanguage: user.contentLanguage,
      }),
    );
  } catch (error) {
    req.log.error({ err: error, telegramUserId: identity.id }, "Telegram sign-in failed");
    res.status(500).json({ error: "Telegram sign-in could not be completed. Try again." });
  }
});

router.post("/auth/logout", requireAuth, async (req, res): Promise<void> => {
  if (req.authSessionTokenHash) {
    await db.delete(sessionsTable).where(eq(sessionsTable.tokenHash, req.authSessionTokenHash));
  }
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
  res.sendStatus(204);
});

router.get("/auth/me", requireAuth, (req, res): void => {
  if (!req.authUser) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }
  res.json(GetCurrentUserResponse.parse(safeUser(req.authUser)));
});

router.patch("/auth/preferences", requireAuth, async (req, res): Promise<void> => {
  const parsed = UpdateUserPreferencesBody.safeParse(req.body);
  if (!parsed.success || !req.authUser) {
    res.status(400).json({ error: "Choose a supported interface and content language." });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({
      locale: parsed.data.locale,
      contentLanguage: parsed.data.contentLanguage,
    })
    .where(eq(usersTable.id, req.authUser.id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  if (!updated.telegramUserId) {
    res.status(401).json({ error: "This account must sign in through Telegram." });
    return;
  }
  res.json(GetCurrentUserResponse.parse(safeUser(updated)));
});

export default router;
