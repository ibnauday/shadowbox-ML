// Where uploaded pictures are kept. At launch: a folder on the server.
// Later: swap in an S3 or Cloudflare R2 store with the same three methods.
import { createReadStream } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Readable } from 'node:stream'

export interface FileStore {
  put(id: string, data: Buffer): Promise<void>
  open(id: string): Readable
  remove(id: string): Promise<void>
}

export class DiskStore implements FileStore {
  constructor(private dir: string) {}
  private file(id: string) {
    if (!/^[a-z0-9_-]+$/i.test(id)) throw new Error('bad file id')
    // Two-letter folders keep any one folder small.
    return path.join(this.dir, id.slice(-2), id)
  }
  async put(id: string, data: Buffer) {
    const f = this.file(id)
    await mkdir(path.dirname(f), { recursive: true })
    await writeFile(f, data)
  }
  open(id: string) {
    return createReadStream(this.file(id))
  }
  async remove(id: string) {
    await rm(this.file(id), { force: true })
  }
}
