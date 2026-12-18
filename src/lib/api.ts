// Small wrapper around fetch for the Shadowbox API.
export const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'sb-staff-token'
export const staffToken = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY) ?? '' } catch { return '' } },
  set: (t: string) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY) } catch { /* private mode */ } },
}

/** A random id for this phone's browser. Unfinished designs are saved under it. */
export function deviceId() {
  try {
    let d = localStorage.getItem('sb-device')
    if (!d) {
      d = crypto.randomUUID()
      localStorage.setItem('sb-device', d)
    }
    return d
  } catch {
    return 'no-storage-' + Math.random().toString(36).slice(2, 12)
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; raw?: Blob; staff?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'x-device-id': deviceId() }
  let body: BodyInit | undefined
  if (opts.raw) {
    headers['content-type'] = opts.raw.type
    body = opts.raw
  } else if (opts.body !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  if (opts.staff) headers.authorization = `Bearer ${staffToken.get()}`
  let res: Response
  try {
    res = await fetch(API + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body })
  } catch {
    throw new ApiError(0, 'No internet connection. Please check your data and try again.')
  }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : undefined
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`)
  return data as T
}

export const fileUrl = (id: string) => `${API}/files/${id}`

export function dataUrlToBlob(dataUrl: string) {
  const [head, b64] = dataUrl.split(',')
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })
