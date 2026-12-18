import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Staff, StaffRole } from '../../shared/types.ts'
import type { Db } from './db.ts'

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>
const SESSION_DAYS = 30

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  const key = await scrypt(pw, salt, 64)
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function checkPassword(pw: string, stored: string) {
  const [alg, salt, key] = stored.split('$')
  if (alg !== 'scrypt' || !salt || !key) return false
  const want = Buffer.from(key, 'base64')
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), want.length)
  return timingSafeEqual(want, got)
}

const sha = (t: string) => createHash('sha256').update(t).digest('hex')

export async function createSession(db: Db, staffId: number) {
  const token = randomBytes(32).toString('base64url')
  await db.query(`insert into sessions (token_hash, staff_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), staffId])
  return token
}

export async function endSession(db: Db, token: string) {
  await db.query('delete from sessions where token_hash = $1', [sha(token)])
}

export async function staffForToken(db: Db, token: string): Promise<Staff | null> {
  const r = await db.query(
    `select s.id, s.username, s.name, s.role, s.active from sessions x join staff s on s.id = x.staff_id
     where x.token_hash = $1 and x.expires_at > now() and s.active`,
    [sha(token)],
  )
  return r.rows[0] ?? null
}

export const bearer = (req: FastifyRequest) => {
  const h = req.headers.authorization ?? ''
  return h.startsWith('Bearer ') ? h.slice(7) : ''
}

declare module 'fastify' {
  interface FastifyRequest {
    staff?: Staff
  }
}

/** Route guard: lets in active staff with one of the given roles. The owner can do everything. */
export function requireStaff(db: Db, roles: StaffRole[] = []) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const token = bearer(req)
    const staff = token ? await staffForToken(db, token) : null
    if (!staff) return reply.code(401).send({ error: 'Please log in again.' })
    if (staff.role !== 'owner' && roles.length && !roles.includes(staff.role))
      return reply.code(403).send({ error: 'Your role cannot do this.' })
    req.staff = staff
  }
}

/** Creates the first owner account from the environment when there is no staff yet. */
export async function ensureOwner(db: Db, username: string, password: string) {
  const n = await db.query('select count(*)::int as n from staff')
  if (n.rows[0].n > 0) return false
  await db.query('insert into staff (username, name, role, pass_hash) values ($1, $2, $3, $4)', [
    username, 'Owner', 'owner', await hashPassword(password),
  ])
  return true
}
