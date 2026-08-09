import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, trackingLinksTable, visitsTable } from "@workspace/db";

const router: IRouter = Router();

interface GeoResult {
  status: string;
  country?: string;
  countryCode?: string;
  city?: string;
  lat?: number;
  lon?: number;
}

async function geolocate(ip: string): Promise<GeoResult | null> {
  try {
    // Skip private/local IPs
    if (
      ip === "127.0.0.1" ||
      ip === "::1" ||
      ip.startsWith("192.168.") ||
      ip.startsWith("10.") ||
      ip.startsWith("172.")
    ) {
      return null;
    }
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode,city,lat,lon`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as GeoResult;
    if (data.status !== "success") return null;
    return data;
  } catch {
    return null;
  }
}

// GET /track/:slug — record visit and redirect
router.get("/track/:slug", async (req, res): Promise<void> => {
  const slug = Array.isArray(req.params.slug)
    ? req.params.slug[0]
    : req.params.slug;

  const [link] = await db
    .select()
    .from(trackingLinksTable)
    .where(eq(trackingLinksTable.slug, slug))
    .limit(1);

  if (!link) {
    res.status(404).json({ error: "Link not found" });
    return;
  }

  // Get real IP from headers (proxy-aware)
  const forwarded = req.headers["x-forwarded-for"];
  const ip =
    (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : null) ||
    req.socket.remoteAddress ||
    "unknown";

  const userAgent = req.headers["user-agent"] ?? null;

  // Geolocate in background (don't block redirect)
  const geo = await geolocate(ip);

  // Insert visit
  await db.insert(visitsTable).values({
    linkId: link.id,
    ip,
    country: geo?.country ?? null,
    countryCode: geo?.countryCode ?? null,
    city: geo?.city ?? null,
    lat: geo?.lat ?? null,
    lng: geo?.lon ?? null,
    userAgent,
  });

  // Increment visit count
  await db
    .update(trackingLinksTable)
    .set({ visitCount: link.visitCount + 1 })
    .where(eq(trackingLinksTable.id, link.id));

  // Redirect to target URL
  res.redirect(302, link.redirectUrl);
});

// GET /visits/recent
router.get("/visits/recent", async (_req, res): Promise<void> => {
  const visits = await db
    .select({
      id: visitsTable.id,
      linkId: visitsTable.linkId,
      linkName: trackingLinksTable.name,
      ip: visitsTable.ip,
      country: visitsTable.country,
      countryCode: visitsTable.countryCode,
      city: visitsTable.city,
      lat: visitsTable.lat,
      lng: visitsTable.lng,
      userAgent: visitsTable.userAgent,
      visitedAt: visitsTable.visitedAt,
    })
    .from(visitsTable)
    .innerJoin(trackingLinksTable, eq(visitsTable.linkId, trackingLinksTable.id))
    .orderBy(desc(visitsTable.visitedAt))
    .limit(50);

  res.json(
    visits.map((v) => ({
      ...v,
      visitedAt: v.visitedAt.toISOString(),
    })),
  );
});

export default router;
