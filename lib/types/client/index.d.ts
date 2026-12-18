/**
 * Browser plugin for team-task. Two surfaces share one polled store:
 *
 * - `conversation.chat.node` (key `team-task`): the durable task card folded
 *   from `teamwork_create` tool records;
 * - `shell.overlay` (id `team-task`): the board floater, now a real host slot
 *   entry instead of a body portal, so it inherits the host's frame, theme,
 *   window-drag regions, and lifecycle.
 *
 * All visible copy goes through the host locale service.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
/** Services this browser plugin needs before activation. */
export declare const inject: string[];
/**
 * Mount both surfaces. The store starts polling only while one of them is
 * subscribed and pauses while the tab is hidden.
 */
export declare function apply(ctx: ClientContext): void;
