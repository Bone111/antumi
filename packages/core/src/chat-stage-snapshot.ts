import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { z } from 'zod'
import { ChatItemList, type ChatItem } from '@antumi/protocol'

// A compact stand-in for a stage's raw log: rebuilding chat items from a long JSONL replay is
// what makes opening an old chat slow, and the items are orders of magnitude smaller than the log.
const Snapshot = z.object({
  version: z.literal(1),
  sourceBytes: z.number(),
  sourceMtimeMs: z.number(),
  items: ChatItemList
})

export class ChatStageSnapshot {
  static of(sessionsRoot: string, conversationId: string, stageId: string): ChatStageSnapshot {
    return new ChatStageSnapshot(path.join(sessionsRoot, conversationId, 'stages', `${stageId}.snapshot.json`))
  }

  constructor(readonly file: string) {}

  // Valid only for the exact log it was written from. Any append to the log changes its size or
  // mtime, in which case the caller falls back to a full replay. Corrupt or foreign snapshots do
  // the same.
  read(logFile: string): ChatItem[] | null {
    try {
      const source = statSync(logFile)
      const parsed = Snapshot.safeParse(JSON.parse(readFileSync(this.file, 'utf8')))
      if (!parsed.success) return null
      if (parsed.data.sourceBytes !== source.size || parsed.data.sourceMtimeMs !== source.mtimeMs) return null
      return parsed.data.items
    } catch {
      return null
    }
  }

  write(logFile: string, items: readonly ChatItem[]): void {
    const source = statSync(logFile)
    const content = JSON.stringify({ version: 1, sourceBytes: source.size, sourceMtimeMs: source.mtimeMs, items })
    mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 })
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporary, content, { mode: 0o600, flag: 'wx' })
      renameSync(temporary, this.file)
    } finally {
      rmSync(temporary, { force: true })
    }
  }

  remove(): void {
    rmSync(this.file, { force: true })
  }
}
