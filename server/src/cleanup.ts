// Privacy cleanup, run every hour:
// 1. Customer photos and crafting photos are deleted 3 days after delivery.
// 2. Unfinished designs (drafts) are deleted 7 days after their last change.
// 3. Orders whose payment was never confirmed are cancelled after 7 days, and their photos deleted.
// 4. Uploads that no draft or order uses are deleted after 7 days.
// The order record (names, address, prices, history) stays for your accounts.
import type { Db } from './db.ts'
import { deleteFiles } from './files.ts'
import type { FileStore } from './storage.ts'

export interface CleanupResult {
  deliveredOrders: number
  drafts: number
  unpaidOrders: number
  files: number
}

export async function runCleanup(db: Db, store: FileStore, opts: { photoDays: number; draftDays: number }, now = new Date()): Promise<CleanupResult> {
  const res: CleanupResult = { deliveredOrders: 0, drafts: 0, unpaidOrders: 0, files: 0 }
  const keepAfterDelivery = `${opts.photoDays} days`
  const draftAge = `${opts.draftDays} days`

  // 1. Delivered orders.
  const delivered = await db.query<{ id: string; photo_ids: string[]; craft: string[] }>(
    `select id, photo_ids, coalesce(array(select jsonb_array_elements_text(data->'craftPhotos')), '{}') as craft
     from orders where status = 'delivered' and photos_deleted_at is null and delivered_at <= $1::timestamptz - $2::interval`,
    [now, keepAfterDelivery],
  )
  for (const o of delivered.rows) {
    res.files += await deleteFiles(db, store, [...o.photo_ids, ...o.craft])
    await db.query(
      `update orders set photos_deleted_at = $2, data = jsonb_set(data, '{photosDeletedAt}', to_jsonb($3::text)) where id = $1`,
      [o.id, now, now.toISOString()],
    )
    res.deliveredOrders++
  }

  // 3. Unpaid orders.
  const unpaid = await db.query<{ id: string; photo_ids: string[] }>(
    `select id, photo_ids from orders where status = 'new' and created_at <= $1::timestamptz - $2::interval`,
    [now, draftAge],
  )
  for (const o of unpaid.rows) {
    res.files += await deleteFiles(db, store, o.photo_ids)
    const ev = { status: 'cancelled', at: now.toISOString(), note: 'Payment not confirmed within 7 days' }
    await db.query(
      `update orders set status = 'cancelled', photos_deleted_at = $2, updated_at = $2,
       data = jsonb_set(jsonb_set(jsonb_set(data, '{status}', '"cancelled"'), '{photosDeletedAt}', to_jsonb($3::text)), '{history}', (data->'history') || $4::jsonb)
       where id = $1`,
      [o.id, now, now.toISOString(), JSON.stringify([ev])],
    )
    res.unpaidOrders++
  }

  // 2. Old drafts. Their photos go too, unless an order still uses them.
  const drafts = await db.query<{ photo_ids: string[] }>(
    'delete from drafts where updated_at <= $1::timestamptz - $2::interval returning photo_ids',
    [now, draftAge],
  )
  res.drafts = drafts.rowCount ?? 0
  const fromDrafts = drafts.rows.flatMap((d) => d.photo_ids)
  if (fromDrafts.length) {
    const used = await db.query<{ id: string }>(
      `select unnest(photo_ids) as id from orders where photo_ids && $1
       union select unnest(photo_ids) from drafts where photo_ids && $1`,
      [fromDrafts],
    )
    const keep = new Set(used.rows.map((r) => r.id))
    res.files += await deleteFiles(db, store, fromDrafts.filter((id) => !keep.has(id)))
  }

  // 4. Orphans: customer photos nobody uses any more.
  const orphans = await db.query<{ id: string }>(
    `select f.id from files f where f.kind = 'photo' and f.created_at <= $1::timestamptz - $2::interval
     and not exists (select 1 from drafts d where f.id = any(d.photo_ids))
     and not exists (select 1 from orders o where f.id = any(o.photo_ids))`,
    [now, draftAge],
  )
  res.files += await deleteFiles(db, store, orphans.rows.map((r) => r.id))
  return res
}
