import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  db,
  projectsTable,
  renderJobsTable,
  renderedVideosTable,
  type ProjectScene,
  type VideoRenderSnapshot,
} from "@workspace/db";
import { logger } from "./logger";
import { directStoryboardChoreography } from "./sceneChoreography";
import {
  removeRenderedVideoObject,
  renderedVideoObjectPath,
  saveRenderedVideo,
} from "./renderedVideoStorage";
import { renderStoryboardVideo } from "./videoRenderer";

const ACTIVE_STATUSES = ["queued", "rendering", "uploading"] as const;
const MAX_SCENES_PER_RENDER = 12;
const MAX_SCENE_NARRATION_CHARACTERS = 3500;
const WORKER_POLL_MS = 1500;

let workerStarted = false;
let workerBusy = false;
let recoveryComplete = false;

function condenseScenesForRendering(scenes: ProjectScene[]): ProjectScene[] {
  if (scenes.length <= MAX_SCENES_PER_RENDER) return scenes;
  const targetGroupSize = Math.ceil(scenes.length / MAX_SCENES_PER_RENDER);
  const groups: ProjectScene[][] = [];
  let group: ProjectScene[] = [];
  let narrationLength = 0;

  const flush = () => {
    if (group.length) groups.push(group);
    group = [];
    narrationLength = 0;
  };

  for (const scene of scenes) {
    const nextNarrationLength = narrationLength + scene.narration.length;
    if (
      group.length
      && (group.length >= targetGroupSize || nextNarrationLength > MAX_SCENE_NARRATION_CHARACTERS)
    ) {
      flush();
    }
    group.push(scene);
    narrationLength += scene.narration.length;
  }
  flush();

  return groups.map((beats) => {
    const first = beats[0]!;
    const last = beats.at(-1)!;
    const visualDirection = beats
      .map((beat, index) => `Beat ${index + 1}: ${beat.visualDirection.trim()}`)
      .filter((direction) => !direction.endsWith(":"))
      .join(" Then ")
      .slice(0, 3600);
    return {
      ...first,
      narration: beats.map((beat) => beat.narration.trim()).filter(Boolean).join(" "),
      visualDirection,
      seconds: beats.reduce((total, beat) => total + beat.seconds, 0),
      visualMetaphor: beats.map((beat) => beat.visualMetaphor).filter(Boolean).join(" · ").slice(0, 300),
      onScreenText: beats.map((beat) => beat.onScreenText).filter(Boolean).join(" · ").slice(0, 180),
      soundCue: beats.map((beat) => beat.soundCue).filter(Boolean).join(" · ").slice(0, 160),
      exit: last.exit,
      transitionToNext: last.transitionToNext,
    };
  });
}

async function updateJob(
  jobId: string,
  values: Partial<typeof renderJobsTable.$inferInsert>,
): Promise<void> {
  await db
    .update(renderJobsTable)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(renderJobsTable.id, jobId));
}

function publicFailureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/storage|bucket|S3|App Storage/i.test(message)) {
    return "MP4 storage was unavailable, so the file could not be saved. Your project is unchanged; please try again later.";
  }
  if (/speech|voiceover|text.to.speech|audio/i.test(message)) {
    return "Voiceover generation did not finish. Check the narration in your scenes, then try rendering again. Your project is unchanged.";
  }
  return "The render stopped before the MP4 could be saved. Your project is unchanged; try again. If it repeats, share this render ID with support.";
}

async function renderJob(jobId: string, payload: VideoRenderSnapshot): Promise<void> {
  try {
    if (!payload.scenes.length) throw new Error("The approved project has no scenes.");

    const scenes = condenseScenesForRendering(payload.scenes);
    if (scenes.length !== payload.scenes.length) {
      logger.info(
        { jobId, originalSceneCount: payload.scenes.length, renderSceneCount: scenes.length },
        "Grouped brief beats for efficient video rendering",
      );
    }

    const directedScenes = directStoryboardChoreography(
      scenes,
      payload.styleId,
      payload.contentLanguage,
      payload.topic,
    );
    const rendered = await renderStoryboardVideo({
      title: payload.title,
      topic: payload.topic,
      aspectRatio: payload.aspectRatio,
      styleId: payload.styleId,
      voiceover: payload.voiceover,
      subtitles: payload.subtitles,
      contentLanguage: payload.contentLanguage,
      scenes: directedScenes,
      cartoonCast: payload.cartoonCast,
    });

    await updateJob(jobId, { status: "uploading", progress: 85 });

    const [stillActive] = await db
      .select({ id: renderJobsTable.id })
      .from(renderJobsTable)
      .where(and(eq(renderJobsTable.id, jobId), inArray(renderJobsTable.status, ACTIVE_STATUSES)))
      .limit(1);
    if (!stillActive) return;

    const videoId = randomUUID();
    const objectPath = renderedVideoObjectPath(payload.userId, videoId);
    let objectSaved = false;
    try {
      await saveRenderedVideo(rendered.buffer, objectPath, rendered.filename);
      objectSaved = true;

      const [project] = await db
        .select({ id: projectsTable.id })
        .from(projectsTable)
        .where(and(
          eq(projectsTable.id, payload.projectId),
          eq(projectsTable.userId, payload.userId),
        ))
        .limit(1);

      await db.transaction(async (transaction) => {
        await transaction.insert(renderedVideosTable).values({
          id: videoId,
          userId: payload.userId,
          projectId: project?.id ?? null,
          title: payload.title,
          topic: payload.topic,
          contentContext: [
            payload.hook,
            payload.takeaway,
            ...payload.scenes.map((scene) => `${scene.title}: ${scene.narration}`),
          ]
            .filter(Boolean)
            .join("\n")
            .slice(0, 20000),
          aspectRatio: payload.aspectRatio,
          contentLanguage: payload.contentLanguage,
          durationSeconds: payload.durationSeconds,
          fileName: rendered.filename,
          objectPath,
          byteSize: rendered.buffer.length,
        });
        const [completedJob] = await transaction
          .update(renderJobsTable)
          .set({
            status: "completed",
            progress: 100,
            errorMessage: null,
            videoId,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(renderJobsTable.id, jobId))
          .returning({ id: renderJobsTable.id });
        if (!completedJob) throw new Error("Render job no longer exists.");
      });
      objectSaved = false;
    } catch (storageError) {
      if (objectSaved) {
        try {
          await removeRenderedVideoObject(objectPath);
        } catch (cleanupError) {
          logger.error({ err: cleanupError, jobId, videoId }, "Failed to clean up an unlisted rendered video");
        }
      }
      throw storageError;
    }

    logger.info({ jobId, videoId, byteSize: rendered.buffer.length }, "Video render completed and saved");
  } catch (error) {
    logger.error(
      {
        err: error,
        jobId,
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorMessage: error instanceof Error ? error.message : String(error),
      },
      "Background video render failed",
    );
    try {
      await updateJob(jobId, {
        status: "failed",
        progress: 0,
        errorMessage: publicFailureMessage(error),
        completedAt: new Date(),
      });
    } catch (updateError) {
      logger.error({ err: updateError, jobId }, "Could not persist the failed render status");
    }
  }
}

async function processNextJob(): Promise<void> {
  if (workerBusy) return;
  workerBusy = true;
  try {
    const [candidate] = await db
      .select()
      .from(renderJobsTable)
      .where(eq(renderJobsTable.status, "queued"))
      .orderBy(asc(renderJobsTable.createdAt))
      .limit(1);
    if (!candidate) return;

    const [claimed] = await db
      .update(renderJobsTable)
      .set({
        status: "rendering",
        progress: 5,
        errorMessage: null,
        startedAt: new Date(),
        completedAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(renderJobsTable.id, candidate.id), eq(renderJobsTable.status, "queued")))
      .returning();
    if (!claimed) return;

    logger.info(
      { jobId: claimed.id, userId: claimed.userId, title: claimed.title },
      "Started background video render",
    );
    await renderJob(claimed.id, claimed.payload);
  } finally {
    workerBusy = false;
  }
}

export function startVideoRenderWorker(): void {
  if (workerStarted) return;

  workerStarted = true;
  const tick = async () => {
    try {
      if (!recoveryComplete) {
        const recovered = await db
          .update(renderJobsTable)
          .set({
            status: "queued",
            progress: 0,
            errorMessage: null,
            startedAt: null,
            updatedAt: new Date(),
          })
          .where(inArray(renderJobsTable.status, ["rendering", "uploading"]))
          .returning({ id: renderJobsTable.id });
        recoveryComplete = true;
        if (recovered.length) {
          logger.warn({ count: recovered.length }, "Requeued render jobs interrupted by a server restart");
        }
      }
      await processNextJob();
    } catch (error) {
      logger.error({ err: error }, "Render queue poll failed");
    }
  };

  const timer = setInterval(() => void tick(), WORKER_POLL_MS);
  timer.unref();
  void tick();
}
