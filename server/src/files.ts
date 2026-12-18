import { randomBytes } from 'node:crypto'
import type { Db } from './db.ts'
import type { FileStore } from './storage.ts'

export type FileKind = 'photo' | 'craft' | 'asset' | 'proof'

const SIGS: [string, (b: Buffer) => boolean][] = [
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/png', (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['image/webp', (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'],
]

/** Checks the file's first bytes, not just the name or header, so only real pictures are stored. */
export const sniffImage = (b: Buffer) => SIGS.find(([, test]) => b.length > 12 && test(b))?.[0]

export const newFileId = (kind: FileKind) => `${kind}_${randomBytes(12).toString('base64url').replace(/[^a-z0-9]/gi, 'x')}`

export async function saveFile(db: Db, store: FileStore, kind: FileKind, data: Buffer, deviceId?: string) {
  const mime = sniffImage(data)
  if (!mime) throw Object.assign(new Error('Please upload a JPG, PNG or WebP picture.'), { statusCode: 415 })
  const id = newFileId(kind)
  await store.put(id, data)
  await db.query('insert into files (id, kind, mime, bytes, device_id) values ($1, $2, $3, $4, $5)', [id, kind, mime, data.length, deviceId ?? null])
  return { id, mime, bytes: data.length }
}

export async function deleteFiles(db: Db, store: FileStore, ids: string[]) {
  if (!ids.length) return 0
  const r = await db.query<{ id: string }>("delete from files where id = any($1) and kind <> 'asset' returning id", [ids])
  for (const { id } of r.rows) await store.remove(id)
  return r.rowCount ?? 0
}
