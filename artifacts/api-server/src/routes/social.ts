import { and, eq, gt, lt } from "drizzle-orm";
import { Router, type IRouter, type Request } from "express";
import {
  GetSocialCreatorOptionsResponse,
  GetSocialPublishStatusResponse,
  ListSocialConnectionsResponse,
  ListSocialProvidersResponse,
  UpdateSocialProviderProfileBody,
  UpdateSocialProviderProfileParams,
  UpdateSocialProviderProfileResponse,
} from "@workspace/api-zod";
import {
  db,
  socialConnectionsTable,
  socialOAuthStatesTable,
  usersTable,
} from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import {
  buildProviderAuthorizationUrl,
  createOAuthState,
  encryptSocialToken,
  exchangeProviderAuthorizationCode,
  hashOAuthState,
  revokeProviderAuthorization,
  socialProviderConfigured,
  socialProviderSetupNote,
  socialSettingsUrl,
} from "../lib/socialOAuth";
import { getTikTokCreatorOptions, getTikTokPublishStatus } from "../lib/socialPublishing";

const router: IRouter = Router();
const MAX_YOUTUBE_CHANNELS = 4;

type ProfileProvider = "youtube" | "instagram" | "tiktok";
type Provider = "youtube" | "instagram" | "tiktok" | "facebook";
const providerInfo: Record<Provider, { label: string; note: string; domains: string[] }> = {
  youtube: {
    label: "YouTube",
    note: "YouTube developer app setup is required before accounts can connect.",
    domains: ["youtube.com", "youtu.be"],
  },
  instagram: {
    label: "Instagram Reels",
    note: "A Meta developer app with Instagram publishing permissions is required.",
    domains: ["instagram.com"],
  },
  tiktok: {
    label: "TikTok",
    note: "TikTok developer app setup and publishing approval are required.",
    domains: ["tiktok.com"],
  },
  facebook: {
    label: "Facebook Pages",
    note: "A Meta developer app with Page publishing permissions is required.",
    domains: ["facebook.com"],
  },
};
function isAllowedProfileUrl(provider: ProfileProvider, value: string): boolean {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      providerInfo[provider].domains.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
      )
    );
  } catch {
    return false;
  }
}

function providerStatus(
  provider: Provider,
  profileUrl: string | null,
  accountNames: string[],
) {
  const info = providerInfo[provider];
  const publishingProvider = provider !== "instagram";
  const configured = publishingProvider && socialProviderConfigured(provider);
  return {
    provider,
    label: info.label,
    configured,
    connected: accountNames.length > 0,
    accountName: accountNames.length ? accountNames.join(", ") : null,
    profileUrl,
    note: publishingProvider ? socialProviderSetupNote(provider) : info.note,
  };
}

function singleQueryValue(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function routeProvider(req: Request): Provider | null {
  const value = Array.isArray(req.params.provider) ? req.params.provider[0] : req.params.provider;
  return value === "youtube" || value === "instagram" || value === "tiktok" || value === "facebook"
    ? value
    : null;
}

function routeConnectionId(req: Request): string | null {
  const value = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

// OAuth callbacks are intentionally public; the one-time state is bound to the
// signed-in app user before the provider redirect.
router.get("/social/oauth/:provider/callback", async (req, res): Promise<void> => {
  const provider = routeProvider(req);
  const state = singleQueryValue(req.query.state);
  const code = singleQueryValue(req.query.code);
  const providerError = singleQueryValue(req.query.error);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (!provider || provider === "instagram" || !state) {
    res.redirect(303, socialSettingsUrl("error", "Authorization response was invalid. Start again from Settings."));
    return;
  }

  const [stateRecord] = await db
    .delete(socialOAuthStatesTable)
    .where(
      and(
        eq(socialOAuthStatesTable.stateHash, hashOAuthState(state)),
        eq(socialOAuthStatesTable.provider, provider),
        gt(socialOAuthStatesTable.expiresAt, new Date()),
      ),
    )
    .returning({ userId: socialOAuthStatesTable.userId });
  if (!stateRecord) {
    res.redirect(303, socialSettingsUrl("error", "Authorization expired or was already used. Start again from Settings."));
    return;
  }
  if (providerError || !code) {
    res.redirect(303, socialSettingsUrl("error", "Authorization was declined or incomplete."));
    return;
  }
  if (!socialProviderConfigured(provider)) {
    res.redirect(303, socialSettingsUrl("error", socialProviderSetupNote(provider)));
    return;
  }

  try {
    const accounts = await exchangeProviderAuthorizationCode(provider, code);
    if (!accounts.length) {
      throw new Error("The provider did not return any authorized publishing accounts.");
    }
    await db.transaction(async (tx) => {
      if (provider === "youtube") {
        await tx
          .select({ id: usersTable.id })
          .from(usersTable)
          .where(eq(usersTable.id, stateRecord.userId))
          .for("update");
        const existing = await tx
          .select({ providerAccountId: socialConnectionsTable.providerAccountId })
          .from(socialConnectionsTable)
          .where(and(
            eq(socialConnectionsTable.userId, stateRecord.userId),
            eq(socialConnectionsTable.provider, "youtube"),
          ));
        const existingIds = new Set(existing.map((account) => account.providerAccountId));
        const newIds = new Set(
          accounts
            .map((account) => account.providerAccountId)
            .filter((accountId) => !existingIds.has(accountId)),
        );
        if (existingIds.size + newIds.size > MAX_YOUTUBE_CHANNELS) {
          throw new Error("You can connect up to four YouTube channels. Disconnect one before adding another.");
        }
      }
      for (const account of accounts) {
        await tx
          .insert(socialConnectionsTable)
          .values({
            userId: stateRecord.userId,
            provider,
            providerAccountId: account.providerAccountId,
            accountName: account.accountName,
            profileUrl: account.profileUrl,
            accessTokenCiphertext: encryptSocialToken(account.accessToken),
            refreshTokenCiphertext: account.refreshToken
              ? encryptSocialToken(account.refreshToken)
              : null,
            providerUserTokenCiphertext: account.providerUserToken
              ? encryptSocialToken(account.providerUserToken)
              : null,
            accessTokenExpiresAt: account.accessTokenExpiresAt,
            scopes: account.scopes,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              socialConnectionsTable.userId,
              socialConnectionsTable.provider,
              socialConnectionsTable.providerAccountId,
            ],
            set: {
              accountName: account.accountName,
              profileUrl: account.profileUrl,
              accessTokenCiphertext: encryptSocialToken(account.accessToken),
              refreshTokenCiphertext: account.refreshToken
                ? encryptSocialToken(account.refreshToken)
                : null,
              providerUserTokenCiphertext: account.providerUserToken
                ? encryptSocialToken(account.providerUserToken)
                : null,
              accessTokenExpiresAt: account.accessTokenExpiresAt,
              scopes: account.scopes,
              updatedAt: new Date(),
            },
          });
      }
    });
    res.redirect(303, socialSettingsUrl("connected"));
  } catch (error) {
    req.log.warn({
      provider,
      errorName: error instanceof Error ? error.name : "UnknownError",
    }, "Social provider authorization could not be completed");
    res.redirect(303, socialSettingsUrl(
      "error",
      error instanceof Error ? error.message : "The provider could not finish authorization. Try again.",
    ));
  }
});

router.use(requireAuth);

router.get("/social/oauth/:provider/start", async (req, res): Promise<void> => {
  const provider = routeProvider(req);
  if (!provider || provider === "instagram") {
    res.status(400).json({ error: "Choose YouTube, TikTok, or Facebook to connect." });
    return;
  }
  if (!socialProviderConfigured(provider)) {
    res.status(400).json({ error: socialProviderSetupNote(provider) });
    return;
  }
  const state = createOAuthState();
  await db
    .delete(socialOAuthStatesTable)
    .where(lt(socialOAuthStatesTable.expiresAt, new Date()));
  await db.insert(socialOAuthStatesTable).values({
    userId: req.authUser!.id,
    provider,
    stateHash: hashOAuthState(state),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  res.redirect(302, buildProviderAuthorizationUrl(provider, state));
});

router.get("/social/providers", async (req, res): Promise<void> => {
  const [user] = await db
    .select({
      youtubeProfileUrl: usersTable.youtubeProfileUrl,
      instagramProfileUrl: usersTable.instagramProfileUrl,
      tiktokProfileUrl: usersTable.tiktokProfileUrl,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.authUser!.id))
    .limit(1);

  const connections = await db
    .select({
      provider: socialConnectionsTable.provider,
      accountName: socialConnectionsTable.accountName,
    })
    .from(socialConnectionsTable)
    .where(eq(socialConnectionsTable.userId, req.authUser!.id))
    .orderBy(socialConnectionsTable.createdAt, socialConnectionsTable.id);
  const namesFor = (provider: Exclude<Provider, "instagram">) =>
    connections.filter((account) => account.provider === provider).map((account) => account.accountName);

  res.json(
    ListSocialProvidersResponse.parse([
      providerStatus("youtube", user?.youtubeProfileUrl ?? null, namesFor("youtube")),
      providerStatus("instagram", user?.instagramProfileUrl ?? null, []),
      providerStatus("tiktok", user?.tiktokProfileUrl ?? null, namesFor("tiktok")),
      providerStatus("facebook", null, namesFor("facebook")),
    ]),
  );
});

router.get("/social/connections", async (req, res): Promise<void> => {
  const connections = await db
    .select({
      id: socialConnectionsTable.id,
      provider: socialConnectionsTable.provider,
      accountId: socialConnectionsTable.providerAccountId,
      accountName: socialConnectionsTable.accountName,
      profileUrl: socialConnectionsTable.profileUrl,
      createdAt: socialConnectionsTable.createdAt,
    })
    .from(socialConnectionsTable)
    .where(eq(socialConnectionsTable.userId, req.authUser!.id));
  res.json(ListSocialConnectionsResponse.parse(connections));
});

router.delete("/social/connections/:id", async (req, res): Promise<void> => {
  const id = routeConnectionId(req);
  if (!id) {
    res.status(400).json({ error: "Authorized account ID is invalid." });
    return;
  }
  const [connection] = await db
    .select()
    .from(socialConnectionsTable)
    .where(
      and(
        eq(socialConnectionsTable.id, id),
        eq(socialConnectionsTable.userId, req.authUser!.id),
      ),
    )
    .limit(1);
  if (!connection) {
    res.status(404).json({ error: "Authorized account not found." });
    return;
  }
  let shouldRevoke = connection.provider !== "facebook";
  if (connection.provider === "facebook") {
    const remainingPages = await db
      .select({ id: socialConnectionsTable.id })
      .from(socialConnectionsTable)
      .where(and(
        eq(socialConnectionsTable.userId, req.authUser!.id),
        eq(socialConnectionsTable.provider, "facebook"),
      ));
    shouldRevoke = remainingPages.length === 1;
  }
  if (shouldRevoke) {
    try {
      await revokeProviderAuthorization(
        connection.provider,
        connection.accessTokenCiphertext,
        connection.refreshTokenCiphertext,
        connection.providerUserTokenCiphertext,
      );
    } catch (error) {
      req.log.warn({
        provider: connection.provider,
        errorName: error instanceof Error ? error.name : "UnknownError",
      }, "Provider access could not be revoked during disconnect");
    }
  }
  await db
    .delete(socialConnectionsTable)
    .where(and(
      eq(socialConnectionsTable.id, connection.id),
      eq(socialConnectionsTable.userId, req.authUser!.id),
    ));
  res.sendStatus(204);
});

router.get("/social/connections/:id/creator-options", async (req, res): Promise<void> => {
  const id = routeConnectionId(req);
  if (!id) {
    res.status(400).json({ error: "Authorized account ID is invalid." });
    return;
  }
  const [connection] = await db
    .select()
    .from(socialConnectionsTable)
    .where(and(
      eq(socialConnectionsTable.id, id),
      eq(socialConnectionsTable.userId, req.authUser!.id),
    ))
    .limit(1);
  if (!connection) {
    res.status(404).json({ error: "Authorized account not found." });
    return;
  }
  if (connection.provider !== "tiktok") {
    res.status(400).json({ error: "Creator privacy options are only available for TikTok." });
    return;
  }
  try {
    res.json(GetSocialCreatorOptionsResponse.parse(await getTikTokCreatorOptions(connection)));
  } catch (error) {
    req.log.warn({ provider: "tiktok", errorName: error instanceof Error ? error.name : "UnknownError" }, "TikTok creator options could not be loaded");
    res.status(502).json({ error: error instanceof Error ? error.message : "TikTok creator options could not be loaded." });
  }
});

router.get("/social/connections/:id/publishes/:publishId", async (req, res): Promise<void> => {
  const id = routeConnectionId(req);
  const publishId = Array.isArray(req.params.publishId) ? req.params.publishId[0] : req.params.publishId;
  if (!id || typeof publishId !== "string" || publishId.length > 300) {
    res.status(400).json({ error: "TikTok publish status request is invalid." });
    return;
  }
  const [connection] = await db
    .select()
    .from(socialConnectionsTable)
    .where(and(
      eq(socialConnectionsTable.id, id),
      eq(socialConnectionsTable.userId, req.authUser!.id),
    ))
    .limit(1);
  if (!connection) {
    res.status(404).json({ error: "Authorized account not found." });
    return;
  }
  if (connection.provider !== "tiktok") {
    res.status(400).json({ error: "Publishing status is only available for TikTok." });
    return;
  }
  try {
    res.json(GetSocialPublishStatusResponse.parse(await getTikTokPublishStatus(connection, publishId)));
  } catch (error) {
    req.log.warn({ provider: "tiktok", errorName: error instanceof Error ? error.name : "UnknownError" }, "TikTok publishing status could not be checked");
    res.status(502).json({ error: error instanceof Error ? error.message : "TikTok status could not be checked." });
  }
});

router.patch("/social/providers/:provider/profile", async (req, res): Promise<void> => {
  const params = UpdateSocialProviderProfileParams.safeParse(req.params);
  const body = UpdateSocialProviderProfileBody.safeParse(req.body);
  if (!params.success || !body.success || !req.authUser) {
    res.status(400).json({ error: "Enter a valid YouTube, Instagram, or TikTok profile URL." });
    return;
  }

  const { provider } = params.data;
  const { profileUrl } = body.data;
  if (profileUrl && !isAllowedProfileUrl(provider, profileUrl)) {
    res.status(400).json({
      error: `Use a secure ${providerInfo[provider].label} profile URL.`,
    });
    return;
  }

  const changes =
    provider === "youtube"
      ? { youtubeProfileUrl: profileUrl }
      : provider === "instagram"
        ? { instagramProfileUrl: profileUrl }
        : { tiktokProfileUrl: profileUrl };
  const [updated] = await db
    .update(usersTable)
    .set(changes)
    .where(eq(usersTable.id, req.authUser.id))
    .returning({ id: usersTable.id });
  if (!updated) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  const connections = provider === "instagram"
    ? []
    : await db
        .select({ accountName: socialConnectionsTable.accountName })
        .from(socialConnectionsTable)
        .where(and(
          eq(socialConnectionsTable.userId, req.authUser.id),
          eq(socialConnectionsTable.provider, provider),
        ));
  res.json(UpdateSocialProviderProfileResponse.parse(
    providerStatus(provider, profileUrl, connections.map((account) => account.accountName)),
  ));
});

export default router;
