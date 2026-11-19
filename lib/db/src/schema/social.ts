import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { renderedVideosTable } from "./rendered-videos";
import { usersTable } from "./users";

export type PublishingProvider = "youtube" | "tiktok" | "facebook";

export const socialConnectionsTable = pgTable(
  "social_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    provider: text("provider").$type<PublishingProvider>().notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    accountName: text("account_name").notNull(),
    profileUrl: text("profile_url"),
    accessTokenCiphertext: text("access_token_ciphertext").notNull(),
    refreshTokenCiphertext: text("refresh_token_ciphertext"),
    providerUserTokenCiphertext: text("provider_user_token_ciphertext"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    scopes: text("scopes").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("social_connections_user_provider_account_idx").on(
      table.userId,
      table.provider,
      table.providerAccountId,
    ),
    index("social_connections_user_provider_idx").on(table.userId, table.provider),
  ],
);

export const socialOAuthStatesTable = pgTable(
  "social_oauth_states",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    stateHash: text("state_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    provider: text("provider").$type<PublishingProvider>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("social_oauth_states_expiration_idx").on(table.expiresAt)],
);

export const youtubePostHistoryTable = pgTable(
  "youtube_post_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    videoId: uuid("video_id")
      .notNull()
      .references(() => renderedVideosTable.id, { onDelete: "cascade" }),
    channelId: text("channel_id").notNull(),
    channelName: text("channel_name").notNull(),
    videoUrl: text("video_url").notNull(),
    publishStatus: text("publish_status").$type<"published">().notNull(),
    privacyStatus: text("privacy_status").$type<"private" | "unlisted" | "public">().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("youtube_post_history_user_video_idx").on(table.userId, table.videoId),
    index("youtube_post_history_user_published_idx").on(table.userId, table.publishedAt),
  ],
);

export type SocialConnection = typeof socialConnectionsTable.$inferSelect;
export type SocialOAuthState = typeof socialOAuthStatesTable.$inferSelect;
export type YouTubePostHistory = typeof youtubePostHistoryTable.$inferSelect;
