/**
 * Board data plane: the two read-only HTTP routes the browser board/card
 * poll. Both are projections of the same task logs the tools write.
 *
 * The routes are deliberately read-only: every mutation goes through the
 * model-facing tools, so the browser can never diverge from the log. Each
 * task's projection is cached by the log file's stat signature, so a poll
 * across many long tasks costs directory stats, not a full log replay.
 * @module team-task/board-server
 */

import type { Context } from '@deepseek-ai/cordis'
// Declaration merges: ctx.webServer and ctx.workspaceRegistry.
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-workspace'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { listTaskIds, project, readLog, resolveTaskDir } from './log.ts'
import { memberActivity } from './members.ts'
import type { LogLine, TeamTaskState } from './types.ts'

/** One cached task projection, valid while the log file's stat signature matches. */
interface TaskProjectionCacheEntry {
  signature: string
  state: TeamTaskState
  lines: readonly LogLine[]
}

const MAX_CACHE_ENTRIES = 256

/**
 * Parse one task's log, reusing the cached projection when the file has not
 * changed. The cache is keyed by absolute log path; eviction is insertion
 * order (Map), which is cheap and keeps memory bounded across long sessions.
 */
class TaskProjectionCache {
  private readonly entries = new Map<string, TaskProjectionCacheEntry>()

  async read(stateRoot: string, taskId: string): Promise<TaskProjectionCacheEntry | undefined> {
    const dir = await resolveTaskDir(stateRoot, taskId)
    const logFile = join(dir, 'log.jsonl')
    let signature: string
    try {
      const info = await stat(logFile, { bigint: true })
      signature = `${info.mtimeNs}:${info.size}:${info.ino}`
    } catch {
      this.entries.delete(logFile)
      return undefined
    }
    const cached = this.entries.get(logFile)
    if (cached !== undefined && cached.signature === signature) {
      // Refresh insertion order so eviction drops genuinely cold entries.
      this.entries.delete(logFile)
      this.entries.set(logFile, cached)
      return cached
    }
    const lines = await readLog(stateRoot, taskId)
    if (lines.length === 0) return undefined
    const entry: TaskProjectionCacheEntry = { signature, state: project(lines), lines }
    this.entries.set(logFile, entry)
    if (this.entries.size > MAX_CACHE_ENTRIES) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    return entry
  }

  clear(): void {
    this.entries.clear()
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

/**
 * Install the board's read routes on the web server, once both the web
 * server and the workspace registry are available. Returns a disposer.
 */
export function installBoardRoutes(
  ctx: Context,
  options: {
    stateDir: string
    /** Remember every workspace whose tasks the board has shown. */
    trackWorkspace(workspace: string): void
  },
): () => void {
  // The caller only invokes this inside ctx.inject([webServer, workspaceRegistry]).
  const webServer = ctx.webServer
  const workspaces = ctx.workspaceRegistry
  const cache = new TaskProjectionCache()

  const stateRoute = webServer.register({
    kind: 'exact',
    path: '/plugins/team-task/state',
    handler: async (_req, res) => {
      const tasks: unknown[] = []
      for (const workspace of workspaces.list()) {
        const stateRoot = join(workspace.path, options.stateDir)
        for (const taskId of await listTaskIds(stateRoot)) {
          const entry = await cache.read(stateRoot, taskId)
          if (entry === undefined) continue
          options.trackWorkspace(workspace.path)
          const { state } = entry
          tasks.push({
            workspace: workspace.title,
            workspacePath: workspace.path,
            // The board only needs mailbox metadata; message bodies stay in
            // the log route (and on disk), keeping the 2-second state poll
            // small even for tasks with long message histories.
            state: {
              ...state,
              messages: state.messages.map(message => ({
                id: message.id,
                from: message.from,
                to: message.to,
                ts: message.ts,
                ...message.deliveredAt === undefined ? {} : { deliveredAt: message.deliveredAt },
              })),
            },
            activity: Object.fromEntries(
              state.members.map(member => [member.name, memberActivity(ctx, member.sessionId)]),
            ),
          })
        }
      }
      sendJson(res, 200, { tasks })
    },
  })

  const logRoute = webServer.register({
    kind: 'exact',
    path: '/plugins/team-task/log',
    handler: async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://x')
      const taskId = url.searchParams.get('task') ?? ''
      const after = Number(url.searchParams.get('after') ?? '0')
      for (const workspace of workspaces.list()) {
        const stateRoot = join(workspace.path, options.stateDir)
        if (!(await listTaskIds(stateRoot)).includes(taskId)) continue
        const entry = await cache.read(stateRoot, taskId)
        sendJson(res, 200, { events: (entry?.lines ?? []).filter(line => line.seq > after) })
        return
      }
      sendJson(res, 404, { error: 'no such task' })
    },
  })

  return () => {
    cache.clear()
    stateRoute()
    logRoute()
  }
}
