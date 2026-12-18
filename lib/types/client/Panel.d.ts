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
import type { SessionId } from '@deepseek-ai/dsh-session/types';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { TaskBoardStore } from './store.ts';
/** Window event the conversation card fires to (re)open the board. */
export declare const OPEN_BOARD_EVENT = "team-task:open-board";
/** Props injected by the client plugin when it registers the overlay entry. */
export interface PanelProps extends PropsLocale<'team.task'> {
    store: TaskBoardStore;
    openSession: (id: SessionId) => void;
}
/** The floater. Board ↔ pill ↔ hidden; task switcher; session-follow. */
export declare function Panel({ store, openSession, t }: PanelProps): import("react").JSX.Element | null;
