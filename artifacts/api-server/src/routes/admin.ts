import { Router, type IRouter } from "express";
import { asc, count, eq, isNotNull, ne } from "drizzle-orm";
import {
  ListAdminUsersResponse,
  RunTelegramDataCutoverResponse,
} from "@workspace/api-zod";
import {
  db,
  projectsTable,
  renderedVideosTable,
  sessionsTable,
  socialConnectionsTable,
  socialOAuthStatesTable,
  usersTable,
} from "@workspace/db";
import { requireAdmin, requireAuth } from "../middlewares/auth";
import { removeRenderedVideoObject } from "../lib/renderedVideoStorage";

const router: IRouter = Router();
router.use(requireAuth, requireAdmin);

router.get("/admin/users", async (_req, res): Promise<void> => {
  const users = await db
    .select({
      id: usersTable.id,
      fullName: usersTable.fullName,
      telegramUserId: usersTable.telegramUserId,
      telegramUsername: usersTable.telegramUsername,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
      projectCount: count(projectsTable.id),
    })
    .from(usersTable)
    .leftJoin(projectsTable, eq(projectsTable.userId, usersTable.id))
    .where(isNotNull(usersTable.telegramUserId))
    .groupBy(usersTable.id)
    .orderBy(asc(usersTable.createdAt));
  res.json(ListAdminUsersResponse.parse(users));
});

router.post("/admin/data-cutover", async (req, res): Promise<void> => {
  const adminId = req.authUser?.id;
  const currentSessionHash = req.authSessionTokenHash;
  if (!adminId || !currentSessionHash) {
    res.status(401).json({ error: "Sign in again before running the data cutover." });
    return;
  }

  const videos = await db
    .select({ id: renderedVideosTable.id, objectPath: renderedVideosTable.objectPath })
    .from(renderedVideosTable);
  const deletedObjectIds: string[] = [];
  const failedObjectPaths: string[] = [];
  for (const video of videos) {
    try {
      await removeRenderedVideoObject(video.objectPath);
      deletedObjectIds.push(video.id);
    } catch (error) {
      failedObjectPaths.push(video.objectPath);
      req.log.error(
        { err: error, videoId: video.id },
        "Telegram data cutover could not delete a saved MP4",
      );
    }
  }

  if (failedObjectPaths.length > 0) {
    res.status(502).json(
      RunTelegramDataCutoverResponse.parse({
        removedAccounts: 0,
        removedProjects: 0,
        removedVideos: 0,
        removedFiles: deletedObjectIds.length,
        failedFiles: failedObjectPaths,
        error: "Some MP4 files could not be deleted. Database records and accounts were retained; retry after fixing storage access.",
      }),
    );
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [accountCount] = await tx
      .select({ value: count() })
      .from(usersTable)
      .where(ne(usersTable.id, adminId));
    const projectRows = await tx
      .delete(projectsTable)
      .returning({ id: projectsTable.id });
    const videoRows = await tx
      .delete(renderedVideosTable)
      .returning({ id: renderedVideosTable.id });

    await tx.delete(socialConnectionsTable);
    await tx.delete(socialOAuthStatesTable);
    await tx
      .update(usersTable)
      .set({
        youtubeProfileUrl: null,
        instagramProfileUrl: null,
        tiktokProfileUrl: null,
      })
      .where(eq(usersTable.id, adminId));

    const removedAccounts = await tx
      .delete(usersTable)
      .where(ne(usersTable.id, adminId))
      .returning({ id: usersTable.id });
    await tx
      .delete(sessionsTable)
      .where(ne(sessionsTable.tokenHash, currentSessionHash));

    return {
      removedAccounts: Math.max(removedAccounts.length, Number(accountCount?.value ?? 0)),
      removedProjects: projectRows.length,
      removedVideos: videoRows.length,
      removedFiles: deletedObjectIds.length,
      failedFiles: [] as string[],
    };
  });

  req.log.info(
    {
      removedAccounts: result.removedAccounts,
      removedProjects: result.removedProjects,
      removedVideos: result.removedVideos,
      removedFiles: result.removedFiles,
    },
    "Telegram data cutover completed",
  );
  res.json(RunTelegramDataCutoverResponse.parse(result));
});

export default router;
