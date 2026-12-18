// The catalog = built-in designs, elements and backgrounds from shared/, with the admin's edits on top.
import { BACKGROUNDS, DEFAULT_SETTINGS, SEED_DESIGNS } from '../../shared/catalog.ts'
import { BUILTIN_ELEMENTS } from '../../shared/elements.ts'
import type { Background, Design, ElementDef, Settings } from '../../shared/types.ts'
import type { Db } from './db.ts'

type Kind = 'design' | 'element' | 'background'

export async function loadOverrides(db: Db) {
  const r = await db.query<{ kind: Kind; id: string; data: unknown; deleted: boolean }>(
    'select kind, id, data, deleted from catalog_items order by updated_at',
  )
  return r.rows
}

function merge<T extends { id: string }>(seed: T[], rows: { id: string; data: unknown; deleted: boolean }[]) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const out = seed.filter((x) => !byId.get(x.id)?.deleted).map((x) => (byId.get(x.id)?.data as T) ?? x)
  for (const r of rows) if (!r.deleted && !seed.some((x) => x.id === r.id)) out.push(r.data as T)
  return out
}

export async function loadSettings(db: Db): Promise<Settings> {
  const r = await db.query("select value from settings where key = 'settings'")
  const saved = (r.rows[0]?.value ?? {}) as Partial<Settings>
  return { ...DEFAULT_SETTINGS, ...saved }
}

export async function loadCatalog(db: Db) {
  const rows = await loadOverrides(db)
  const of = (k: Kind) => rows.filter((r) => r.kind === k)
  return {
    settings: await loadSettings(db),
    designs: merge<Design>(SEED_DESIGNS, of('design')),
    elements: merge<ElementDef>(BUILTIN_ELEMENTS, of('element')),
    backgrounds: merge<Background>(BACKGROUNDS, of('background')),
  }
}

export async function saveItem(db: Db, kind: Kind, id: string, data: unknown) {
  await db.query(
    `insert into catalog_items (kind, id, data) values ($1, $2, $3)
     on conflict (kind, id) do update set data = excluded.data, deleted = false, updated_at = now()`,
    [kind, id, JSON.stringify(data)],
  )
}

export async function deleteItem(db: Db, kind: Kind, id: string) {
  await db.query(
    `insert into catalog_items (kind, id, data, deleted) values ($1, $2, '{}', true)
     on conflict (kind, id) do update set deleted = true, updated_at = now()`,
    [kind, id],
  )
}
