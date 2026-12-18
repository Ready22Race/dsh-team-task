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
import type { Context } from '@deepseek-ai/cordis';
/**
 * Install the board's read routes on the web server, once both the web
 * server and the workspace registry are available. Returns a disposer.
 */
export declare function installBoardRoutes(ctx: Context, options: {
    stateDir: string;
    /** Remember every workspace whose tasks the board has shown. */
    trackWorkspace(workspace: string): void;
}): () => void;
