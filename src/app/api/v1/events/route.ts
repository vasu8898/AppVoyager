import type { NextRequest } from 'next/server';
import { analyticsEventSchema } from '@/lib/validation';
import { api, json, rateLimit, readJson } from '@/server/http/api';
import { getDb } from '@/server/db/client';
import { insertEvent } from '@/server/repositories/analytics';

/**
 * POST /api/v1/events — first-party product analytics (PRD §15). Only whitelisted
 * events and small scalar properties are accepted; no IP addresses are stored.
 */
export const POST = api(async (request: NextRequest) => {
  await rateLimit(request, 'events', { windowSeconds: 60, max: 120 });
  const event = await readJson(request, analyticsEventSchema);
  // Ignore signed-in identity on purpose: usage analytics stay anonymous.
  await insertEvent(getDb(), {
    eventName: event.event,
    anonymousId: event.anonymousId,
    appId: event.appId,
    properties: event.properties,
  });
  return new Response(null, { status: 204 });
});

// Keep the beacon endpoint cheap and quiet for GETs from crawlers.
export const GET = api(async () => json({ ok: true }));
