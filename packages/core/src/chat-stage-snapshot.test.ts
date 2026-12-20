import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ChatItem } from '@antumi/protocol'
import { ChatStageSnapshot } from './chat-stage-snapshot'

const ITEMS: ChatItem[] = [
  { id: 'u:1', stageId: 'stage-1', revision: 1, at: 100, kind: 'user', text: 'hello', images: [] },
  { id: 'a:1', stageId: 'stage-1', revision: 1, at: 200, kind: 'assistant', text: 'hi', streaming: false }
]

describe('ChatStageSnapshot', () => {
  let root: string
  let log: string
  let snapshot: ChatStageSnapshot

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'antumi-stage-snapshot-'))
    log = path.join(root, 'conv', 'stages', 'stage-1.jsonl')
    snapshot = ChatStageSnapshot.of(root, 'conv', 'stage-1')
    mkdirSync(path.dirname(log), { recursive: true })
    writeFileSync(log, '{"dir":"exit","at":1,"code":0,"stderr":""}\n')
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('round-trips the raw items', () => {
    expect(snapshot.read(log)).toBeNull()
    snapshot.write(log, ITEMS)
    expect(snapshot.read(log)).toEqual(ITEMS)
    expect(snapshot.file).toBe(path.join(root, 'conv', 'stages', 'stage-1.snapshot.json'))
  })

  it('falls back when the log changes', () => {
    snapshot.write(log, ITEMS)
    writeFileSync(log, '{"dir":"exit","at":1,"code":0,"stderr":""}\n{"dir":"note","at":2,"level":"info","text":"later"}\n')
    expect(snapshot.read(log)).toBeNull()
  })

  it('falls back when only the mtime changes', () => {
    snapshot.write(log, ITEMS)
    const later = new Date(Date.now() + 120_000)
    utimesSync(log, later, later)
    expect(snapshot.read(log)).toBeNull()
  })

  it('falls back on a foreign or corrupt snapshot', () => {
    snapshot.write(log, ITEMS)
    writeFileSync(snapshot.file, '{"version":2,"items":[]}')
    expect(snapshot.read(log)).toBeNull()
    writeFileSync(snapshot.file, 'not json')
    expect(snapshot.read(log)).toBeNull()
  })

  it('writes atomically and removes cleanly', () => {
    snapshot.write(log, ITEMS)
    expect(readdirSync(path.dirname(snapshot.file)).some((name) => name.endsWith('.tmp'))).toBe(false)
    snapshot.remove()
    expect(snapshot.read(log)).toBeNull()
  })
})
