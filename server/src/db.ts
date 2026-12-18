import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

export type Db = pg.Pool

export function createPool(url: string): Db {
  return new pg.Pool({ connectionString: url, max: 10 })
}

const here = path.dirname(fileURLToPath(import.meta.url))

/** Runs each SQL file in migrations/ once, in name order. */
export async function migrate(db: Db, dir = process.env.MIGRATIONS_DIR ?? path.resolve(here, '../migrations')) {
  await db.query('create table if not exists schema_migrations (name text primary key, at timestamptz not null default now())')
  const done = new Set((await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name))
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()
  for (const f of files) {
    if (done.has(f)) continue
    const sql = await readFile(path.join(dir, f), 'utf8')
    const c = await db.connect()
    try {
      await c.query('begin')
      await c.query(sql)
      await c.query('insert into schema_migrations (name) values ($1)', [f])
      await c.query('commit')
    } catch (e) {
      await c.query('rollback')
      throw new Error(`Migration ${f} failed: ${(e as Error).message}`)
    } finally {
      c.release()
    }
  }
}
