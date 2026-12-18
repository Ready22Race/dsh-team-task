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
import { teamTaskCardDefinition } from "./card-definition.js";
import { en, NS, zh } from "./locale.js";
import { Panel } from "./Panel.js";
import { createTaskBoardStore } from "./store.js";
import { TeamTaskCard } from "./TeamTaskCard.js";
/** Services this browser plugin needs before activation. */
export const inject = ['slots', 'uiConversation', 'locale', 'uiWorkspace'];
/**
 * Mount both surfaces. The store starts polling only while one of them is
 * subscribed and pauses while the tab is hidden.
 */
export function apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'team-task: dictionaries');
    const store = createTaskBoardStore();
    ctx.effect(() => () => store.dispose(), 'team-task: board store');
    // Durable in-conversation anchor. The definition folds first-party tool
    // records, so historical sessions render the card without extra data.
    ctx.uiConversation.events.register(teamTaskCardDefinition);
    ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
        name: 'conversation.chat.node',
        key: 'team-task',
        locale: NS,
        inject: () => ({ store }),
    }, TeamTaskCard));
    // The board floater lives in the host's frame-wide overlay layer. The
    // layer itself is click-through; the panel's own host opts back in.
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'team-task',
        order: 20,
        locale: NS,
        inject: () => ({
            store,
            openSession: (id) => { ctx.uiWorkspace.openSession(id); },
        }),
    }, Panel));
}
