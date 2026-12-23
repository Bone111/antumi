import { createContext, useContext } from 'react'
import { formatTps, outputTps, type ChatItem } from '@antumi/protocol'
import { t } from '../i18n'
import { messageTime } from '../labels'
import type { TurnTokenEstimate } from '../output-speed'

type TurnItem = Extract<ChatItem, { kind: 'turn' }>

// What the conversation's turns likely read and wrote, for an agent that reports no usage.
export const TurnTokenEstimates = createContext<ReadonlyMap<string, TurnTokenEstimate>>(new Map())

// A token count at a glance, as the chat writes its own numbers: 498, 7.1K, 42K, 1.2M.
function compactTokens(count: number): string {
  if (count < 1000) return String(count)
  if (count < 10_000) return `${(count / 1000).toFixed(1)}K`
  if (count < 1_000_000) return `${Math.round(count / 1000)}K`
  return `${(count / 1_000_000).toFixed(1)}M`
}

// How long a turn took, to a tenth of a second: 5.9s, 1m 12s.
function tookFor(durationMs: number): string {
  const seconds = durationMs / 1000
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`
}

// In a reply's action bar: what the turn read and wrote, how long it took, how fast it wrote, and
// when it ended. The time is always there; each number joins it where the agent reported it, or,
// where it reported no usage, as an estimate marked with ≈. Nothing invented where there is no
// text to count.
export function TurnStats({ turn }: { turn: TurnItem }) {
  const estimates = useContext(TurnTokenEstimates)
  const usage = turn.usage ?? null
  const estimated = usage === null ? estimates.get(turn.id) ?? null : null
  const input = usage && 'input' in usage ? usage.input : estimated && estimated.input > 0 ? estimated.input : null
  const output = usage && 'output' in usage ? usage.output : estimated && estimated.output > 0 ? estimated.output : null
  const total = usage && 'total' in usage ? usage.total : null
  const mark = (value: string) => (estimated ? `≈${value}` : value)
  const speed = output === null ? null : outputTps(output, turn.durationMs)
  const parts = [
    input === null ? null : t('TurnStats.inputTokens', { tokens: mark(compactTokens(input)) }),
    output === null ? null : t('TurnStats.outputTokens', { tokens: mark(compactTokens(output)) }),
    output !== null || total === null ? null : t('TurnStats.totalTokens', { tokens: compactTokens(total) }),
    turn.durationMs === null ? null : t('TurnStats.duration', { duration: tookFor(turn.durationMs) }),
    speed === null ? null : mark(formatTps(speed, ''))
  ].filter((part): part is string => part !== null && part !== '')
  return (
    <span className="chat-turn-stats">
      {parts.map((part) => (
        <span key={part} className="chat-turn-stats-part">
          <span className="chat-turn-stats-dot" aria-hidden="true">·</span>
          {part}
        </span>
      ))}
      <span className="chat-turn-stats-part">
        <span className="chat-turn-stats-dot" aria-hidden="true">·</span>
        <time dateTime={new Date(turn.at).toISOString()}>{messageTime(turn.at)}</time>
      </span>
    </span>
  )
}
