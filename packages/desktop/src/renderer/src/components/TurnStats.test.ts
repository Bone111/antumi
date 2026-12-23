import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ChatItem } from '@antumi/protocol'
import { TurnStats, TurnTokenEstimates } from './TurnStats'

type TurnItem = Extract<ChatItem, { kind: 'turn' }>
const turn = (over: Partial<TurnItem> = {}): TurnItem => ({
  id: 'turn:1',
  stageId: 'stage-1',
  revision: 1,
  at: Date.now(),
  kind: 'turn',
  state: 'completed',
  error: null,
  durationMs: 5900,
  usage: { input: 7100, output: 498 },
  ...over
})
const shown = (item: TurnItem, estimates?: ReadonlyMap<string, { input: number; output: number }>) => renderToStaticMarkup(
  estimates
    ? createElement(TurnTokenEstimates.Provider, { value: estimates }, createElement(TurnStats, { turn: item }))
    : createElement(TurnStats, { turn: item })
)

describe('a turn\'s numbers in a reply\'s action bar', () => {
  it('shows what it read and wrote, how long it took and how fast it wrote', () => {
    const html = shown(turn())
    expect(html).toContain('7.1K')
    expect(html).toContain('498')
    expect(html).toContain('5.9s')
    expect(html).toContain('tokens/s')
  })

  it('falls back to the one count an agent gave', () => {
    const html = shown(turn({ usage: { total: 1234 } }))
    expect(html).toContain('1.2K')
    expect(html).not.toContain('tokens/s')
  })

  it('estimates the tokens where the agent reported no usage, marked with ≈', () => {
    const html = shown(turn({ usage: null }), new Map([['turn:1', { input: 7100, output: 498 }]]))
    expect(html).toContain('≈7.1K')
    expect(html).toContain('≈498')
    expect(html).toContain('≈84.4 tokens/s')
  })

  it('prefers the agent\'s own usage over the estimate', () => {
    const html = shown(turn(), new Map([['turn:1', { input: 1, output: 2 }]]))
    expect(html).toContain('7.1K')
    expect(html).not.toContain('≈')
  })

  it('still shows when it ended where the agent reported neither tokens nor a duration', () => {
    const html = shown(turn({ usage: null, durationMs: null }))
    expect(html).toContain('<time')
    expect(html).not.toContain('耗时')
  })
})
