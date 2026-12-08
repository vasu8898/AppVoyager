import { randomUUID } from 'node:crypto';
import { json, rateLimit } from '@/server/http/api';
import { adminRoute } from '@/server/http/admin-route';
import { AppError } from '@/server/http/errors';
import { createSupabaseAdminClient } from '@/server/auth/supabase';
import { sniffImage } from '@/lib/images';

const MAX_BYTES = 2 * 1024 * 1024;
const FOLDERS = new Set(['logos', 'category-icons', 'collection-covers']);

/** POST /api/v1/admin/uploads (multipart: file, folder) → { url } in the public-assets bucket. */
export const POST = adminRoute('app.edit', async (request, staff) => {
  await rateLimit(request, 'uploads', { windowSeconds: 3600, max: 60, key: staff.user.id });
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const folder = String(form?.get('folder') ?? 'logos');
  if (!(file instanceof File)) throw new AppError('bad_request', 'Choose an image to upload');
  if (!FOLDERS.has(folder)) throw new AppError('bad_request', 'Unknown upload folder');
  if (file.size > MAX_BYTES) throw new AppError('bad_request', 'Images must be 2 MB or smaller');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new AppError('bad_request', 'Upload a PNG, JPEG, WebP or GIF image');

  const supabase = createSupabaseAdminClient();
  const path = `${folder}/${randomUUID()}.${kind.ext}`;
  const { error } = await supabase.storage
    .from('public-assets')
    .upload(path, bytes, { contentType: kind.type, cacheControl: '31536000', upsert: false });
  if (error) throw new AppError('upstream_error', `Upload failed: ${error.message}`);
  const { data } = supabase.storage.from('public-assets').getPublicUrl(path);
  return json({ url: data.publicUrl }, { status: 201 });
});
