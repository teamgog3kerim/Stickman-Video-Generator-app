import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { ProjectCastMember, ProjectScene } from "./projects";
import { projectsTable } from "./projects";
import { renderedVideosTable } from "./rendered-videos";
import { usersTable } from "./users";

export type RenderJobStatus = "queued" | "rendering" | "uploading" | "completed" | "failed" | "cancelled";

export type VideoRenderSnapshot = {
  userId: string;
  projectId: string;
  title: string;
  topic: string;
  hook: string;
  takeaway: string;
  styleId: string;
  aspectRatio: "16:9" | "9:16";
  voiceover: boolean;
  subtitles: boolean;
  contentLanguage: "en" | "am" | "ar";
  scenes: ProjectScene[];
  cartoonCast: ProjectCastMember[];
  durationSeconds: number;
};

export const renderJobsTable = pgTable(
  "video_render_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projectsTable.id, {
      onDelete: "set null",
    }),
    videoId: uuid("video_id").references(() => renderedVideosTable.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    status: text("status").$type<RenderJobStatus>().notNull().default("queued"),
    progress: integer("progress").notNull().default(0),
    errorMessage: text("error_message"),
    payload: jsonb("payload").$type<VideoRenderSnapshot>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("video_render_jobs_user_created_idx").on(table.userId, table.createdAt),
    index("video_render_jobs_status_created_idx").on(table.status, table.createdAt),
    index("video_render_jobs_project_idx").on(table.projectId),
  ],
);

export type RenderJob = typeof renderJobsTable.$inferSelect;
