/**
 * team-task conversation card: the durable in-conversation anchor for one
 * task — name, goal, live node/member counts, and a button that (re)opens
 * the board floater. Folds from the first-party `teamwork_create` tool
 * records; live counts come from the shared polled store the board also
 * renders, so both surfaces agree and there is only one poller.
 * @module team-task/client/card
 */
import type { PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { TaskBoardStore } from './store.ts';
/** Complete keyed Chat renderer props plus the plugin's shared store. */
export type TeamTaskCardProps = PropsRuntime<'conversation.chat.node', 'team-task'> & PropsLocale<'team.task'> & PropsRenderFactories & {
    store: TaskBoardStore;
};
/** Render one durable task as a compact conversation card. */
export declare function TeamTaskCard({ node, store, t: tt }: TeamTaskCardProps): import("react").JSX.Element;
