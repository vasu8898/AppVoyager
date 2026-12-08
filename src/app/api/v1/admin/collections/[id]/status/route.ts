import { z } from 'zod';
import { PUBLISH_STATUSES } from '@/lib/domain';
import { json, readJson } from '@/server/http/api';
import { adminRoute, parseId } from '@/server/http/admin-route';
import { setCollectionStatus } from '@/server/services/admin-taxonomy';

/** POST /api/v1/admin/collections/:id/status { status: draft | published | archived } */
export const POST = adminRoute<{ id: string }>(
  'collection.manage',
  async (request, staff, params) => {
    const { status } = await readJson(request, z.object({ status: z.enum(PUBLISH_STATUSES) }));
    await setCollectionStatus(staff, parseId(params.id, 'Collection'), status);
    return json({ status });
  },
);
