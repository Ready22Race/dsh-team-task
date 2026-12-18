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

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
// Declaration merges: ctx.uiConversation, ctx.slots, ctx.locale, ctx.uiWorkspace.
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { teamTaskCardDefinition } from './card-definition.ts'
import { en, NS, zh } from './locale.ts'
import { Panel } from './Panel.tsx'
import { createTaskBoardStore } from './store.ts'
import { TeamTaskCard } from './TeamTaskCard.tsx'

/** Services this browser plugin needs before activation. */
export const inject = ['slots', 'uiConversation', 'locale', 'uiWorkspace']

/**
 * Mount both surfaces. The store starts polling only while one of them is
 * subscribed and pauses while the tab is hidden.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'team-task: dictionaries')
  const store = createTaskBoardStore()
  ctx.effect(() => () => store.dispose(), 'team-task: board store')

  // Durable in-conversation anchor. The definition folds first-party tool
  // records, so historical sessions render the card without extra data.
  ctx.uiConversation.events.register(teamTaskCardDefinition)

  ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
    name: 'conversation.chat.node',
    key: 'team-task',
    locale: NS,
    inject: () => ({ store }),
  }, TeamTaskCard))

  // The board floater lives in the host's frame-wide overlay layer. The
  // layer itself is click-through; the panel's own host opts back in.
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'team-task',
    order: 20,
    locale: NS,
    inject: () => ({
      store,
      openSession: (id: SessionId) => { ctx.uiWorkspace.openSession(id) },
    }),
  }, Panel))
}
