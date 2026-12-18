import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * team-task conversation card: the durable in-conversation anchor for one
 * task — name, goal, live node/member counts, and a button that (re)opens
 * the board floater. Folds from the first-party `teamwork_create` tool
 * records; live counts come from the shared polled store the board also
 * renders, so both surfaces agree and there is only one poller.
 * @module team-task/client/card
 */
import { useSyncExternalStore } from 'react';
import { progressOf, resolveTask } from "./board-model.js";
import { TeamMark } from "./TeamMark.js";
import { OPEN_BOARD_EVENT } from "./Panel.js";
import css from './TeamTaskCard.module.css';
/** Render one durable task as a compact conversation card. */
export function TeamTaskCard({ node, store, t: tt }) {
    const data = node.data;
    const tasks = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const live = resolveTask(tasks, data.taskId);
    const progress = live === undefined ? undefined : progressOf(live.state);
    const members = live?.state.members.filter(m => m.retired !== true).length;
    const review = live?.state.nodes.filter(n => n.status === 'awaiting_review').length ?? 0;
    const finished = live?.state.finishStatus;
    const meta = finished !== undefined
        ? `${tt('finished')}: ${finished}`
        : progress === undefined
            ? tt('nodesPlanned', { n: data.seededNodes })
            : [
                tt('stageApproved', { done: progress.done, total: progress.total }),
                tt('membersCount', { n: members ?? 0 }),
                ...review > 0 ? [tt('needsReview', { count: review })] : [],
            ].join(' · ');
    return (_jsxs("section", { className: css.root, "data-team-task-card": true, "data-task-id": data.taskId, children: [_jsxs("header", { className: css.head, children: [_jsx("span", { className: css.mark, children: _jsx(TeamMark, { size: 14 }) }), _jsx("span", { className: css.name, children: live?.state.name ?? data.taskName }), _jsx("span", { className: css.tag, children: "team-task" })] }), (live?.state.goal ?? data.goal) !== '' && _jsx("p", { className: css.goal, children: live?.state.goal ?? data.goal }), _jsxs("footer", { className: css.foot, children: [_jsx("span", { className: css.meta, children: meta }), _jsx("button", { type: "button", className: css.boardButton, onClick: () => {
                            // Carry the task id: a session may hold several tasks over time,
                            // and this card means THIS one (the panel otherwise shows the
                            // newest active task and the click looks broken).
                            window.dispatchEvent(new CustomEvent(OPEN_BOARD_EVENT, {
                                detail: { taskId: live?.state.id ?? data.taskId },
                            }));
                        }, children: tt('openBoard') })] })] }));
}
