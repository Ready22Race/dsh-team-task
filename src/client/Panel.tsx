/**
 * The team-task board — a right-rail card rendered inside the host's
 * `shell.overlay` slot. It shows every team task the host's workspace
 * registry can see, defaults to the newest active one, and lets the user
 * switch tasks, filter nodes, inspect runs, copy a node's output, and jump to
 * the lead or a member session.
 *
 * Surfaces/text ride the host --dsw-alias-* tokens; the violet/cyan/amber
 * accents are the panel's own identity. Visible copy goes through the host
 * locale service (ctx.locale). The panel owns no data: it renders the shared
 * polled store so the conversation card and the board always agree.
 * @module team-task/client/panel
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { PropsLocale, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client'
import { progressOf, resolveTask, type BoardMember, type BoardNode, type BoardTask } from './board-model.ts'
import type { TeamTaskKey } from './locale.ts'
import { TeamMark } from './TeamMark.tsx'
import type { TaskBoardStore } from './store.ts'
import css from './Panel.module.css'

/** Window event the conversation card fires to (re)open the board. */
export const OPEN_BOARD_EVENT = 'team-task:open-board'

type Translate = TranslateNS<'team.task'>

/** Props injected by the client plugin when it registers the overlay entry. */
export interface PanelProps extends PropsLocale<'team.task'> {
  store: TaskBoardStore
  openSession: (id: SessionId) => void
}

function initialOf(name: string): string {
  const first = [...name.trim()][0]
  return first === undefined ? '?' : first.toUpperCase()
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const p = (n: number): string => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`
}

function segmentClass(node: BoardNode): string {
  const base = css.segment ?? ''
  switch (node.status) {
    case 'approved': return `${base} ${css.segmentDone}`
    case 'running':
    case 'dispatched': return `${base} ${css.segmentRunning}`
    case 'awaiting_review': return `${base} ${css.segmentReview}`
    case 'cancelled': return `${base} ${css.segmentCancelled}`
    default: return base
  }
}

function nodeIcon(node: BoardNode, index: number): { className: string; glyph: string } {
  switch (node.status) {
    case 'approved': return { className: `${css.node} ${css.nodeDone}`, glyph: '✓' }
    case 'running':
    case 'dispatched': return { className: `${css.node} ${css.nodeRunning}`, glyph: '⌁' }
    case 'awaiting_review': return { className: `${css.node} ${css.nodeReview}`, glyph: '!' }
    case 'cancelled': return { className: `${css.node} ${css.nodeCancelled}`, glyph: '×' }
    default: return { className: `${css.node} ${css.nodeQueued}`, glyph: String(index + 1) }
  }
}

/** Localized label key for one node's current status. */
function nodeStatusKey(node: BoardNode): TeamTaskKey {
  const outcome = node.runs.at(-1)?.outcome
  switch (node.status) {
    case 'approved': return 'stateDone'
    case 'running': return 'stateRunning'
    case 'dispatched': return 'stateDispatched'
    case 'awaiting_review': return outcome === 'completed' ? 'stateReview' : 'stateUnclaimed'
    case 'cancelled': return 'stateCancelled'
    default: return node.dependsOn.length > 0 ? 'stateBlocked' : 'stateQueued'
  }
}

function stateLabel(node: BoardNode, tt: Translate): { text: string; className: string } {
  const key = nodeStatusKey(node)
  const tone = key === 'stateDone'
    ? css.stateOk
    : key === 'stateRunning' || key === 'stateDispatched'
      ? css.stateRun
      : key === 'stateReview' || key === 'stateUnclaimed'
        ? css.stateWarn
        : ''
  return {
    text: tt(key),
    className: `${css.state}${tone === '' ? '' : ` ${tone}`}`,
  }
}

function runDuration(node: BoardNode, now: number): string | undefined {
  const run = node.runs.at(-1)
  if (run === undefined) return undefined
  const end = run.settledAt ?? (node.status === 'running' ? now : undefined)
  if (end === undefined) return undefined
  return formatElapsed(end - run.startedAt)
}

type Filter = 'all' | 'active' | 'issues'

function isIssue(node: BoardNode): boolean {
  return node.status === 'awaiting_review' || node.attempts > 1
}

function isActive(node: BoardNode): boolean {
  return node.status === 'running' || node.status === 'dispatched'
}

function outcomeLabel(outcome: string | undefined, tt: Translate): string {
  switch (outcome) {
    case 'completed': return tt('runCompleted')
    case 'turn_ended': return tt('runTurnEnded')
    case 'failed': return tt('runFailed')
    default: return outcome ?? tt('runOpen')
  }
}

function orderedTasks(tasks: readonly BoardTask[]): BoardTask[] {
  return [...tasks].sort((a, b) => {
    const aActive = a.state.finishedAt === undefined
    const bActive = b.state.finishedAt === undefined
    if (aActive !== bActive) return aActive ? -1 : 1
    return b.state.createdAt - a.state.createdAt
  })
}

function TaskRow({ node, index, now, isLast, selected, tt, onSelect }: {
  node: BoardNode
  index: number
  now: number
  isLast: boolean
  selected: boolean
  tt: Translate
  onSelect: () => void
}) {
  const icon = nodeIcon(node, index)
  const state = stateLabel(node, tt)
  const duration = runDuration(node, now)
  const blocked = node.status === 'pending' && node.dependsOn.length > 0
  return (
    <button
      type="button"
      className={`${css.task} ${selected ? css.taskSelected : ''}`}
      onClick={onSelect}
      aria-expanded={selected}
      title={node.goal ?? node.title}
    >
      <i className={icon.className} aria-hidden="true">{icon.glyph}</i>
      {!isLast && <i className={css.line} aria-hidden="true" />}
      <div className={css.taskTitle}>
        <span className={css.taskKey}>{node.key}</span>
        <span className={state.className}>{state.text}</span>
      </div>
      <div className={css.taskDesc}>{node.title}</div>
      <div className={css.taskMeta}>
        {node.assignee !== undefined && (
          <>
            <i className={css.avatar} aria-hidden="true">{initialOf(node.assignee)}</i>
            {node.assignee}
          </>
        )}
        {node.attempts > 1
          ? <span className={css.retry}>{tt('attemptN', { n: node.attempts })}</span>
          : blocked
            ? <span className={css.waits}>{tt('waitsFor', { deps: node.dependsOn.join(', ') })}</span>
            : duration !== undefined && <span className={css.duration}>{duration}</span>}
      </div>
    </button>
  )
}

function Inspector({ node, members, tt, onClose, openSession }: {
  node: BoardNode
  members: readonly BoardMember[]
  tt: Translate
  onClose: () => void
  openSession: (id: SessionId) => void
}) {
  const [copied, setCopied] = useState(false)
  const run = node.runs.at(-1)
  const member = members.find(m => m.name === node.assignee)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])

  const copyOutput = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(node.output ?? '')
      setCopied(true)
    } catch {
      // Clipboard may be unavailable on insecure origins; keep the button inert.
    }
  }

  return (
    <aside className={css.inspector} aria-label={node.key}>
      <div className={css.inspectHead}>
        <div>
          <b>{node.key}</b>
          <div className={css.inspectSub}>
            {tt('inspectMeta', {
              status: tt(nodeStatusKey(node)),
              attempt: Math.max(node.attempts, 1),
              fence: node.fence,
            })}
          </div>
        </div>
        <button type="button" className={css.inspectClose} onClick={onClose} aria-label={tt('close')}>×</button>
      </div>
      <div className={css.inspectBody}>
        {node.runs.length === 0 && <div className={css.muted}>{tt('noRuns')}</div>}
        {node.runs.map(r => (
          <div key={`${r.fence}:${r.startedAt}`} className={css.runLine}>
            <span>#{r.fence}</span>
            <span>{r.memberName}</span>
            <span className={r.outcome === 'completed' ? css.ok : r.outcome === undefined ? '' : css.warn}>
              {outcomeLabel(r.outcome, tt)}
            </span>
            {r.settledBy !== undefined && <span>via {r.settledBy}</span>}
            {r.settledAt !== undefined && <span>{formatElapsed(r.settledAt - r.startedAt)}</span>}
          </div>
        ))}
        {node.feedback !== undefined && (
          <div>
            <div className={css.blockLabel}>{tt('reworkFeedback')}</div>
            <div className={css.feedbackBlock}>{node.feedback}</div>
          </div>
        )}
        {node.output !== undefined
          ? (
            <div>
              <div className={css.blockLabel}>
                <span>output</span>
                <button type="button" className={css.copyButton} onClick={() => { void copyOutput() }}>
                  {copied ? tt('copied') : tt('copy')}
                </button>
              </div>
              <div className={css.outputBlock}>{node.output}</div>
            </div>
          )
          : <div className={css.muted}>{tt('noOutput')}</div>}
        {member !== undefined && member.sessionId !== '' && (
          <button
            type="button"
            className={css.sessionLink}
            onClick={() => openSession(member.sessionId as SessionId)}
          >
            {tt('openMember', { name: member.name })} →
          </button>
        )}
      </div>
    </aside>
  )
}

type ViewMode = 'board' | 'pill' | 'hidden'

/** The floater. Board ↔ pill ↔ hidden; task switcher; session-follow. */
export function Panel({ store, openSession, t }: PanelProps) {
  // The slot's locale seat (`locale: NS` on registration) re-renders the
  // component when the host language changes; helpers keep the short alias.
  const tt: Translate = t
  const tasks = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [mode, setMode] = useState<ViewMode>('pill')
  const [autoOpenedFor, setAutoOpenedFor] = useState<string>('')
  /** Task the user explicitly asked for (card button / switcher); wins over
   * the newest-active default until they pick something else. */
  const [pinnedTaskId, setPinnedTaskId] = useState<string | undefined>()
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedKey, setSelectedKey] = useState<string | undefined>()
  const [now, setNow] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const onOpen = (event: Event): void => {
      const requested = (event as CustomEvent<{ taskId?: string }>).detail?.taskId
      if (requested !== undefined) setPinnedTaskId(requested)
      setMode('board')
    }
    window.addEventListener(OPEN_BOARD_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_BOARD_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (selectedKey === undefined) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setSelectedKey(undefined)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedKey])

  const ordered = useMemo(() => orderedTasks(tasks), [tasks])
  const task = (pinnedTaskId === undefined ? undefined : resolveTask(ordered, pinnedTaskId))
    ?? ordered.find(t => t.state.finishedAt === undefined)
    ?? ordered[0]

  const taskId = task?.state.id
  useEffect(() => {
    setSelectedKey(undefined)
    setFilter('all')
  }, [taskId])

  useEffect(() => {
    if (task === undefined || task.state.finishedAt !== undefined) return
    if (task.state.id === autoOpenedFor) return
    setAutoOpenedFor(task.state.id)
    if (pinnedTaskId === undefined) setMode('board')
  }, [task, autoOpenedFor, pinnedTaskId])

  if (task === undefined || mode === 'hidden') return null

  /** Switch filter; drop a selection the new filter no longer shows,
   * so the inspector never displays a node absent from the list. */
  const applyFilter = (next: Filter): void => {
    setFilter(next)
    if (selectedKey !== undefined) {
      const node = task.state.nodes.find(n => n.key === selectedKey)
      const visible = node !== undefined
        && (next === 'all' || (next === 'active' ? isActive(node) : isIssue(node)))
      if (!visible) setSelectedKey(undefined)
    }
  }

  const progress = progressOf(task.state)
  const anyRunning = Object.values(task.activity).includes('running')
  const members = task.state.members.filter(m => m.retired !== true)
  const nodes = task.state.nodes
  const activeCount = nodes.filter(isActive).length
  const issueCount = nodes.filter(isIssue).length
  const reviewNodes = nodes.filter(n => n.status === 'awaiting_review')
  const queuedMail = task.state.messages.filter(m => m.deliveredAt === undefined)

  if (mode === 'pill') {
    return (
      <div className={css.host}>
        <button
          type="button"
          className={css.pill}
          data-window-drag-exclude
          onClick={() => setMode('board')}
          aria-label={`${tt('panelLabel')} — ${task.state.name}`}
        >
          {anyRunning
            ? <span className={css.pulse} />
            : reviewNodes.length > 0 && task.state.finishedAt === undefined
              ? <span className={css.dotWarn} />
              : null}
          {task.state.name}
          <span className={css.pillCount}>{progress.done}/{progress.total}</span>
        </button>
      </div>
    )
  }

  const visible = nodes.filter(n => filter === 'all' ? true : filter === 'active' ? isActive(n) : isIssue(n))
  const selected = selectedKey === undefined ? undefined : nodes.find(n => n.key === selectedKey)
  const elapsedMs = (task.state.finishedAt ?? now) - task.state.createdAt
  const runningCount = Object.values(task.activity).filter(a => a === 'running').length

  const switchTask = (id: string): void => {
    setPinnedTaskId(id)
    setSelectedKey(undefined)
    setFilter('all')
  }

  return (
    <div className={css.host}>
      <section
        className={css.panel}
        data-team-task-board
        data-window-drag-exclude
        aria-label={tt('panelLabel')}
      >
        <header className={css.head}>
          <div className={css.headRow}>
            <div className={css.runIcon}><TeamMark size={16} /></div>
            <div className={css.headTitles}>
              <div className={css.runName} title={task.state.goal}>{task.state.name}</div>
              <div className={css.runId} title={task.state.id}>
                {task.workspace !== '' ? `${task.workspace} · ` : ''}{task.state.id}
              </div>
            </div>
            <div className={css.headActions}>
              {task.state.leadSessionId !== '' && (
                <button
                  type="button"
                  className={css.tiny}
                  title={tt('openLead')}
                  aria-label={tt('openLead')}
                  onClick={() => openSession(task.state.leadSessionId as SessionId)}
                >↗</button>
              )}
              <button type="button" className={css.tiny} title={tt('minimize')} aria-label={tt('minimize')} onClick={() => setMode('pill')}>—</button>
              <button type="button" className={css.tiny} title={tt('close')} aria-label={tt('close')} onClick={() => setMode('hidden')}>×</button>
            </div>
          </div>
          <div className={css.statusRow}>
            {task.state.finishedAt !== undefined
              ? <span className={css.idle}>{tt('finished')}</span>
              : anyRunning
                ? <span className={css.live}><i className={css.pulse} />{tt('live')}</span>
                : reviewNodes.length > 0
                  ? <span className={css.reviewPill}>{tt('reviewStatus')}</span>
                  : <span className={css.idle}>{tt('waiting')}</span>}
            <span className={css.elapsed}>{tt('elapsed', { time: formatElapsed(elapsedMs) })}</span>
            <span className={css.fraction} title={tt('stageApproved', { done: progress.done, total: progress.total })}>
              <b>{progress.done}</b> / {progress.total}
            </span>
          </div>
          <div className={css.segments} aria-hidden="true">
            {nodes.map(node => <i key={node.key} className={segmentClass(node)} title={`${node.key} · ${node.status}`} />)}
          </div>
        </header>

        <div className={css.tools}>
          <button type="button" className={`${css.filter} ${filter === 'all' ? css.filterOn : ''}`} aria-pressed={filter === 'all'} onClick={() => applyFilter('all')}>
            {tt('filterAll')}<span className={css.count}>{nodes.length}</span>
          </button>
          <button type="button" className={`${css.filter} ${filter === 'active' ? css.filterOn : ''}`} aria-pressed={filter === 'active'} onClick={() => applyFilter('active')}>
            {tt('filterActive')}<span className={css.count}>{activeCount}</span>
          </button>
          <button type="button" className={`${css.filter} ${filter === 'issues' ? css.filterOn : ''}`} aria-pressed={filter === 'issues'} onClick={() => applyFilter('issues')}>
            {tt('filterIssues')}<span className={css.count}>{issueCount}</span>
          </button>
          <span className={css.toolSpacer} />
          {ordered.length > 1
            ? (
              <select
                className={css.taskSwitch}
                value={task.state.id}
                aria-label={tt('switchTask')}
                onChange={event => switchTask(event.target.value)}
              >
                {ordered.map(candidate => (
                  <option key={`${candidate.workspacePath ?? candidate.workspace}/${candidate.state.id}`} value={candidate.state.id}>
                    {candidate.workspace !== '' ? `${candidate.workspace} · ` : ''}{candidate.state.name}
                  </option>
                ))}
              </select>
            )
            : <span className={css.autoTag}>EVENT LOG</span>}
        </div>

        {(reviewNodes.length > 0 || queuedMail.length > 0) && (
          <div className={css.attention}>
            {reviewNodes.length > 0 && (
              <button
                type="button"
                className={css.attentionReview}
                onClick={() => {
                  applyFilter('issues')
                  setSelectedKey(reviewNodes[0]?.key)
                }}
              >
                <span>! {tt('reviewKeys', { keys: reviewNodes.map(n => n.key).join(', ') })}</span>
              </button>
            )}
            {queuedMail.slice(0, 3).map(message => (
              <span key={message.id} className={css.attentionMail}>
                ✉ {tt('mailQueued', { from: message.from, to: message.to })}
              </span>
            ))}
          </div>
        )}

        <div className={css.list}>
          {visible.length === 0 && <div className={css.empty}>{tt('emptyFilter')}</div>}
          {visible.map((node) => (
            <TaskRow
              key={node.key}
              node={node}
              index={nodes.indexOf(node)}
              now={now}
              isLast={node === visible.at(-1)}
              selected={node.key === selectedKey}
              tt={tt}
              onSelect={() => setSelectedKey(node.key === selectedKey ? undefined : node.key)}
            />
          ))}
        </div>

        {selected !== undefined && (
          <Inspector
            node={selected}
            members={members}
            tt={tt}
            onClose={() => setSelectedKey(undefined)}
            openSession={openSession}
          />
        )}

        <footer className={css.foot}>
          <span>● {tt('membersCount', { n: members.length })}{runningCount > 0 ? ` · ${tt('membersRunning', { n: runningCount })}` : ''}</span>
          <span className={css.footModel}>{members.find(m => m.model !== undefined)?.model ?? tt('inheritedRoute')}</span>
        </footer>
      </section>
    </div>
  )
}
