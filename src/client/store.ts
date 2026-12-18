/**
 * One polling store shared by the conversation card and the board floating
 * panel. Both surfaces render the same task snapshot, so one poller is
 * enough: the store starts when the first subscriber arrives, pauses while
 * the document is hidden, and stops when the last subscriber leaves.
 * @module team-task/client/store
 */

import type { BoardTask } from './board-model.ts'

/** Read-only polled snapshot shared across team-task surfaces. */
export interface TaskBoardStore {
  subscribe(listener: () => void): () => void
  /** Stable array reference between publications (useSyncExternalStore-safe). */
  getSnapshot(): readonly BoardTask[]
  /** Force one refresh (e.g. after the panel regains focus). */
  refresh(): Promise<void>
  dispose(): void
}

/**
 * Cheap publication guard: any durable change advances `state.seq`, while
 * live activity is small enough to include verbatim. This avoids pushing a
 * fresh array (and re-rendering both surfaces) on every unchanged poll.
 */
function signatureOf(tasks: readonly BoardTask[]): string {
  const rows: string[] = []
  for (const task of tasks) {
    const activity = Object.entries(task.activity)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([name, value]) => `${name}=${value}`)
      .join(',')
    rows.push(`${task.workspacePath ?? task.workspace}/${task.state.id}:${task.state.seq}:${task.state.finishedAt ?? ''}:${activity}`)
  }
  return rows.sort().join('|')
}

/** Create the shared poller (one per client plugin instance). */
export function createTaskBoardStore(options: { intervalMs?: number; fetchImpl?: typeof fetch } = {}): TaskBoardStore {
  const intervalMs = options.intervalMs ?? 2000
  const fetchImpl = options.fetchImpl ?? fetch
  const listeners = new Set<() => void>()
  let snapshot: readonly BoardTask[] = []
  let signature = ''
  let timer: ReturnType<typeof setInterval> | undefined
  let inFlight = false
  let disposed = false

  const publish = (next: readonly BoardTask[]): void => {
    const nextSignature = signatureOf(next)
    if (nextSignature === signature) return
    signature = nextSignature
    snapshot = next
    for (const listener of [...listeners]) listener()
  }

  const tick = async (): Promise<void> => {
    if (disposed || inFlight) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    inFlight = true
    try {
      const response = await fetchImpl('/plugins/team-task/state', { cache: 'no-store' })
      if (!response.ok) return
      const body = (await response.json()) as { tasks?: BoardTask[] }
      if (!disposed && Array.isArray(body.tasks)) publish(body.tasks)
    } catch {
      // Host restarting or offline: keep the last snapshot and retry.
    } finally {
      inFlight = false
    }
  }

  const onVisibility = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') void tick()
  }

  const start = (): void => {
    if (timer !== undefined || disposed) return
    void tick()
    timer = setInterval(() => { void tick() }, intervalMs)
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
  }

  const stop = (): void => {
    if (timer === undefined) return
    clearInterval(timer)
    timer = undefined
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) start()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) stop()
      }
    },
    getSnapshot() {
      return snapshot
    },
    refresh: tick,
    dispose() {
      disposed = true
      stop()
      listeners.clear()
    },
  }
}
