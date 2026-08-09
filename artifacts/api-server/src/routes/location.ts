import { Router, type IRouter, type Request } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import { randomInt } from "node:crypto";
import {
  db,
  locationSessionsTable,
  locationUpdatesTable,
  trackingLinksTable,
} from "@workspace/db";
import {
  CreateLocationSessionBody,
  GetLocationSessionUpdatesParams,
  SendLocationUpdateBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/location/sessions", async (_req, res): Promise<void> => {
  const sessions = await db
    .select({
      id: locationSessionsTable.id,
      linkId: locationSessionsTable.linkId,
      linkName: trackingLinksTable.name,
      token: locationSessionsTable.token,
      status: locationSessionsTable.status,
      lastSeenAt: locationSessionsTable.lastSeenAt,
      createdAt: locationSessionsTable.createdAt,
    })
    .from(locationSessionsTable)
    .leftJoin(
      trackingLinksTable,
      eq(locationSessionsTable.linkId, trackingLinksTable.id),
    )
    .orderBy(desc(locationSessionsTable.createdAt))
    .limit(100);

  const updates = await getLatestUpdates(sessions.map((session) => session.id));
  res.json(
    sessions.map((session) => {
      const latest = updates.get(session.id);
      return locationSessionToJson(session, latest);
    }),
  );
});

router.post("/location/sessions", async (req, res): Promise<void> => {
  const parsed = CreateLocationSessionBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.linkId !== undefined && parsed.data.linkId !== null) {
    const [link] = await db
      .select({ id: trackingLinksTable.id })
      .from(trackingLinksTable)
      .where(eq(trackingLinksTable.id, parsed.data.linkId))
      .limit(1);
    if (!link) {
      res.status(404).json({ error: "Tracking link not found" });
      return;
    }
  }

  let session: typeof locationSessionsTable.$inferSelect | undefined;
  for (let attempt = 0; attempt < 5 && !session; attempt += 1) {
    const inviteCode = generateInviteCode();
    try {
      [session] = await db
        .insert(locationSessionsTable)
        .values({
          linkId: parsed.data.linkId ?? null,
          token: inviteCode,
          status: "pending",
        })
        .returning();
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) {
        throw error;
      }
    }
  }

  if (!session) {
    res.status(503).json({ error: "Could not generate a unique invite code" });
    return;
  }

  res.status(201).json(
    locationSessionToJson({
      ...session,
      linkName: null,
    }),
  );
});

function generateInviteCode() {
  return randomInt(100000, 1000000).toString();
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

router.get("/location/sessions/:id/updates", async (req, res): Promise<void> => {
  const parsed = GetLocationSessionUpdatesParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [session] = await db
    .select({ id: locationSessionsTable.id })
    .from(locationSessionsTable)
    .where(eq(locationSessionsTable.id, parsed.data.id))
    .limit(1);
  if (!session) {
    res.status(404).json({ error: "Location session not found" });
    return;
  }

  const updates = await db
    .select()
    .from(locationUpdatesTable)
    .where(eq(locationUpdatesTable.sessionId, parsed.data.id))
    .orderBy(desc(locationUpdatesTable.recordedAt))
    .limit(500);

  res.json(updates.map(locationUpdateToJson));
});

router.post("/location/updates", async (req, res): Promise<void> => {
  const session = await sessionFromToken(req);
  if (!session) {
    res.status(401).json({ error: "A valid location-sharing token is required" });
    return;
  }

  const parsed = SendLocationUpdateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [update] = await db
    .insert(locationUpdatesTable)
    .values({
      sessionId: session.id,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      accuracy: parsed.data.accuracy ?? null,
      altitude: parsed.data.altitude ?? null,
      speed: parsed.data.speed ?? null,
      heading: parsed.data.heading ?? null,
      recordedAt: parsed.data.recordedAt,
    })
    .returning();

  await db
    .update(locationSessionsTable)
    .set({
      status: "active",
      consentedAt: session.consentedAt ?? new Date(),
      lastSeenAt: new Date(),
    })
    .where(eq(locationSessionsTable.id, session.id));

  res.status(201).json(locationUpdateToJson(update));
});

router.post("/location/stop", async (req, res): Promise<void> => {
  const session = await sessionFromToken(req);
  if (!session) {
    res.status(401).json({ error: "A valid location-sharing token is required" });
    return;
  }

  await db
    .update(locationSessionsTable)
    .set({ status: "stopped", stoppedAt: new Date() })
    .where(eq(locationSessionsTable.id, session.id));
  res.sendStatus(204);
});

async function sessionFromToken(req: Request) {
  const authorization = req.header("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : null;
  if (!token) return null;

  const [session] = await db
    .select()
    .from(locationSessionsTable)
    .where(eq(locationSessionsTable.token, token))
    .limit(1);
  if (!session || session.status === "stopped") return null;
  return session;
}

async function getLatestUpdates(sessionIds: number[]) {
  if (sessionIds.length === 0) return new Map<number, typeof locationUpdatesTable.$inferSelect>();

  const updates = await db
    .select()
    .from(locationUpdatesTable)
    .where(inArray(locationUpdatesTable.sessionId, sessionIds))
    .orderBy(desc(locationUpdatesTable.recordedAt));
  const latest = new Map<number, typeof locationUpdatesTable.$inferSelect>();
  for (const update of updates) {
    if (!latest.has(update.sessionId)) latest.set(update.sessionId, update);
  }
  return latest;
}

function locationSessionToJson(
  session: {
    id: number;
    linkId: number | null;
    linkName?: string | null;
    token: string | null;
    status: string;
    lastSeenAt: Date | null;
    createdAt: Date;
  },
  latest?: typeof locationUpdatesTable.$inferSelect,
) {
  return {
    id: session.id,
    linkId: session.linkId,
    linkName: session.linkName ?? null,
    token: session.token,
    status: session.status as "pending" | "active" | "stopped",
    latestLat: latest?.lat ?? null,
    latestLng: latest?.lng ?? null,
    accuracy: latest?.accuracy ?? null,
    lastSeenAt: session.lastSeenAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
  };
}

function locationUpdateToJson(update: typeof locationUpdatesTable.$inferSelect) {
  return {
    id: update.id,
    sessionId: update.sessionId,
    lat: update.lat,
    lng: update.lng,
    accuracy: update.accuracy,
    altitude: update.altitude,
    speed: update.speed,
    heading: update.heading,
    recordedAt: update.recordedAt.toISOString(),
    receivedAt: update.receivedAt.toISOString(),
  };
}

export default router;