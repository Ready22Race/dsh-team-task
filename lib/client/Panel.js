import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { progressOf, resolveTask } from "./board-model.js";
import { TeamMark } from "./TeamMark.js";
import css from './Panel.module.css';
/** Window event the conversation card fires to (re)open the board. */
export const OPEN_BOARD_EVENT = 'team-task:open-board';
function initialOf(name) {
    const first = [...name.trim()][0];
    return first === undefined ? '?' : first.toUpperCase();
}
function formatElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
function segmentClass(node) {
    const base = css.segment ?? '';
    switch (node.status) {
        case 'approved': return `${base} ${css.segmentDone}`;
        case 'running':
        case 'dispatched': return `${base} ${css.segmentRunning}`;
        case 'awaiting_review': return `${base} ${css.segmentReview}`;
        case 'cancelled': return `${base} ${css.segmentCancelled}`;
        default: return base;
    }
}
function nodeIcon(node, index) {
    switch (node.status) {
        case 'approved': return { className: `${css.node} ${css.nodeDone}`, glyph: '✓' };
        case 'running':
        case 'dispatched': return { className: `${css.node} ${css.nodeRunning}`, glyph: '⌁' };
        case 'awaiting_review': return { className: `${css.node} ${css.nodeReview}`, glyph: '!' };
        case 'cancelled': return { className: `${css.node} ${css.nodeCancelled}`, glyph: '×' };
        default: return { className: `${css.node} ${css.nodeQueued}`, glyph: String(index + 1) };
    }
}
/** Localized label key for one node's current status. */
function nodeStatusKey(node) {
    const outcome = node.runs.at(-1)?.outcome;
    switch (node.status) {
        case 'approved': return 'stateDone';
        case 'running': return 'stateRunning';
        case 'dispatched': return 'stateDispatched';
        case 'awaiting_review': return outcome === 'completed' ? 'stateReview' : 'stateUnclaimed';
        case 'cancelled': return 'stateCancelled';
        default: return node.dependsOn.length > 0 ? 'stateBlocked' : 'stateQueued';
    }
}
function stateLabel(node, tt) {
    const key = nodeStatusKey(node);
    const tone = key === 'stateDone'
        ? css.stateOk
        : key === 'stateRunning' || key === 'stateDispatched'
            ? css.stateRun
            : key === 'stateReview' || key === 'stateUnclaimed'
                ? css.stateWarn
                : '';
    return {
        text: tt(key),
        className: `${css.state}${tone === '' ? '' : ` ${tone}`}`,
    };
}
function runDuration(node, now) {
    const run = node.runs.at(-1);
    if (run === undefined)
        return undefined;
    const end = run.settledAt ?? (node.status === 'running' ? now : undefined);
    if (end === undefined)
        return undefined;
    return formatElapsed(end - run.startedAt);
}
function isIssue(node) {
    return node.status === 'awaiting_review' || node.attempts > 1;
}
function isActive(node) {
    return node.status === 'running' || node.status === 'dispatched';
}
function outcomeLabel(outcome, tt) {
    switch (outcome) {
        case 'completed': return tt('runCompleted');
        case 'turn_ended': return tt('runTurnEnded');
        case 'failed': return tt('runFailed');
        default: return outcome ?? tt('runOpen');
    }
}
function orderedTasks(tasks) {
    return [...tasks].sort((a, b) => {
        const aActive = a.state.finishedAt === undefined;
        const bActive = b.state.finishedAt === undefined;
        if (aActive !== bActive)
            return aActive ? -1 : 1;
        return b.state.createdAt - a.state.createdAt;
    });
}
function TaskRow({ node, index, now, isLast, selected, tt, onSelect }) {
    const icon = nodeIcon(node, index);
    const state = stateLabel(node, tt);
    const duration = runDuration(node, now);
    const blocked = node.status === 'pending' && node.dependsOn.length > 0;
    return (_jsxs("button", { type: "button", className: `${css.task} ${selected ? css.taskSelected : ''}`, onClick: onSelect, "aria-expanded": selected, title: node.goal ?? node.title, children: [_jsx("i", { className: icon.className, "aria-hidden": "true", children: icon.glyph }), !isLast && _jsx("i", { className: css.line, "aria-hidden": "true" }), _jsxs("div", { className: css.taskTitle, children: [_jsx("span", { className: css.taskKey, children: node.key }), _jsx("span", { className: state.className, children: state.text })] }), _jsx("div", { className: css.taskDesc, children: node.title }), _jsxs("div", { className: css.taskMeta, children: [node.assignee !== undefined && (_jsxs(_Fragment, { children: [_jsx("i", { className: css.avatar, "aria-hidden": "true", children: initialOf(node.assignee) }), node.assignee] })), node.attempts > 1
                        ? _jsx("span", { className: css.retry, children: tt('attemptN', { n: node.attempts }) })
                        : blocked
                            ? _jsx("span", { className: css.waits, children: tt('waitsFor', { deps: node.dependsOn.join(', ') }) })
                            : duration !== undefined && _jsx("span", { className: css.duration, children: duration })] })] }));
}
function Inspector({ node, members, tt, onClose, openSession }) {
    const [copied, setCopied] = useState(false);
    const run = node.runs.at(-1);
    const member = members.find(m => m.name === node.assignee);
    useEffect(() => {
        if (!copied)
            return;
        const timer = setTimeout(() => setCopied(false), 1600);
        return () => clearTimeout(timer);
    }, [copied]);
    const copyOutput = async () => {
        try {
            await navigator.clipboard.writeText(node.output ?? '');
            setCopied(true);
        }
        catch {
            // Clipboard may be unavailable on insecure origins; keep the button inert.
        }
    };
    return (_jsxs("aside", { className: css.inspector, "aria-label": node.key, children: [_jsxs("div", { className: css.inspectHead, children: [_jsxs("div", { children: [_jsx("b", { children: node.key }), _jsx("div", { className: css.inspectSub, children: tt('inspectMeta', {
                                    status: tt(nodeStatusKey(node)),
                                    attempt: Math.max(node.attempts, 1),
                                    fence: node.fence,
                                }) })] }), _jsx("button", { type: "button", className: css.inspectClose, onClick: onClose, "aria-label": tt('close'), children: "\u00D7" })] }), _jsxs("div", { className: css.inspectBody, children: [node.runs.length === 0 && _jsx("div", { className: css.muted, children: tt('noRuns') }), node.runs.map(r => (_jsxs("div", { className: css.runLine, children: [_jsxs("span", { children: ["#", r.fence] }), _jsx("span", { children: r.memberName }), _jsx("span", { className: r.outcome === 'completed' ? css.ok : r.outcome === undefined ? '' : css.warn, children: outcomeLabel(r.outcome, tt) }), r.settledBy !== undefined && _jsxs("span", { children: ["via ", r.settledBy] }), r.settledAt !== undefined && _jsx("span", { children: formatElapsed(r.settledAt - r.startedAt) })] }, `${r.fence}:${r.startedAt}`))), node.feedback !== undefined && (_jsxs("div", { children: [_jsx("div", { className: css.blockLabel, children: tt('reworkFeedback') }), _jsx("div", { className: css.feedbackBlock, children: node.feedback })] })), node.output !== undefined
                        ? (_jsxs("div", { children: [_jsxs("div", { className: css.blockLabel, children: [_jsx("span", { children: "output" }), _jsx("button", { type: "button", className: css.copyButton, onClick: () => { void copyOutput(); }, children: copied ? tt('copied') : tt('copy') })] }), _jsx("div", { className: css.outputBlock, children: node.output })] }))
                        : _jsx("div", { className: css.muted, children: tt('noOutput') }), member !== undefined && member.sessionId !== '' && (_jsxs("button", { type: "button", className: css.sessionLink, onClick: () => openSession(member.sessionId), children: [tt('openMember', { name: member.name }), " \u2192"] }))] })] }));
}
/** The floater. Board ↔ pill ↔ hidden; task switcher; session-follow. */
export function Panel({ store, openSession, t }) {
    // The slot's locale seat (`locale: NS` on registration) re-renders the
    // component when the host language changes; helpers keep the short alias.
    const tt = t;
    const tasks = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const [mode, setMode] = useState('pill');
    const [autoOpenedFor, setAutoOpenedFor] = useState('');
    /** Task the user explicitly asked for (card button / switcher); wins over
     * the newest-active default until they pick something else. */
    const [pinnedTaskId, setPinnedTaskId] = useState();
    const [filter, setFilter] = useState('all');
    const [selectedKey, setSelectedKey] = useState();
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    useEffect(() => {
        const onOpen = (event) => {
            const requested = event.detail?.taskId;
            if (requested !== undefined)
                setPinnedTaskId(requested);
            setMode('board');
        };
        window.addEventListener(OPEN_BOARD_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_BOARD_EVENT, onOpen);
    }, []);
    useEffect(() => {
        if (selectedKey === undefined)
            return;
        const onKey = (event) => {
            if (event.key === 'Escape')
                setSelectedKey(undefined);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedKey]);
    const ordered = useMemo(() => orderedTasks(tasks), [tasks]);
    const task = (pinnedTaskId === undefined ? undefined : resolveTask(ordered, pinnedTaskId))
        ?? ordered.find(t => t.state.finishedAt === undefined)
        ?? ordered[0];
    const taskId = task?.state.id;
    useEffect(() => {
        setSelectedKey(undefined);
        setFilter('all');
    }, [taskId]);
    useEffect(() => {
        if (task === undefined || task.state.finishedAt !== undefined)
            return;
        if (task.state.id === autoOpenedFor)
            return;
        setAutoOpenedFor(task.state.id);
        if (pinnedTaskId === undefined)
            setMode('board');
    }, [task, autoOpenedFor, pinnedTaskId]);
    if (task === undefined || mode === 'hidden')
        return null;
    /** Switch filter; drop a selection the new filter no longer shows,
     * so the inspector never displays a node absent from the list. */
    const applyFilter = (next) => {
        setFilter(next);
        if (selectedKey !== undefined) {
            const node = task.state.nodes.find(n => n.key === selectedKey);
            const visible = node !== undefined
                && (next === 'all' || (next === 'active' ? isActive(node) : isIssue(node)));
            if (!visible)
                setSelectedKey(undefined);
        }
    };
    const progress = progressOf(task.state);
    const anyRunning = Object.values(task.activity).includes('running');
    const members = task.state.members.filter(m => m.retired !== true);
    const nodes = task.state.nodes;
    const activeCount = nodes.filter(isActive).length;
    const issueCount = nodes.filter(isIssue).length;
    const reviewNodes = nodes.filter(n => n.status === 'awaiting_review');
    const queuedMail = task.state.messages.filter(m => m.deliveredAt === undefined);
    if (mode === 'pill') {
        return (_jsx("div", { className: css.host, children: _jsxs("button", { type: "button", className: css.pill, "data-window-drag-exclude": true, onClick: () => setMode('board'), "aria-label": `${tt('panelLabel')} — ${task.state.name}`, children: [anyRunning
                        ? _jsx("span", { className: css.pulse })
                        : reviewNodes.length > 0 && task.state.finishedAt === undefined
                            ? _jsx("span", { className: css.dotWarn })
                            : null, task.state.name, _jsxs("span", { className: css.pillCount, children: [progress.done, "/", progress.total] })] }) }));
    }
    const visible = nodes.filter(n => filter === 'all' ? true : filter === 'active' ? isActive(n) : isIssue(n));
    const selected = selectedKey === undefined ? undefined : nodes.find(n => n.key === selectedKey);
    const elapsedMs = (task.state.finishedAt ?? now) - task.state.createdAt;
    const runningCount = Object.values(task.activity).filter(a => a === 'running').length;
    const switchTask = (id) => {
        setPinnedTaskId(id);
        setSelectedKey(undefined);
        setFilter('all');
    };
    return (_jsx("div", { className: css.host, children: _jsxs("section", { className: css.panel, "data-team-task-board": true, "data-window-drag-exclude": true, "aria-label": tt('panelLabel'), children: [_jsxs("header", { className: css.head, children: [_jsxs("div", { className: css.headRow, children: [_jsx("div", { className: css.runIcon, children: _jsx(TeamMark, { size: 16 }) }), _jsxs("div", { className: css.headTitles, children: [_jsx("div", { className: css.runName, title: task.state.goal, children: task.state.name }), _jsxs("div", { className: css.runId, title: task.state.id, children: [task.workspace !== '' ? `${task.workspace} · ` : '', task.state.id] })] }), _jsxs("div", { className: css.headActions, children: [task.state.leadSessionId !== '' && (_jsx("button", { type: "button", className: css.tiny, title: tt('openLead'), "aria-label": tt('openLead'), onClick: () => openSession(task.state.leadSessionId), children: "\u2197" })), _jsx("button", { type: "button", className: css.tiny, title: tt('minimize'), "aria-label": tt('minimize'), onClick: () => setMode('pill'), children: "\u2014" }), _jsx("button", { type: "button", className: css.tiny, title: tt('close'), "aria-label": tt('close'), onClick: () => setMode('hidden'), children: "\u00D7" })] })] }), _jsxs("div", { className: css.statusRow, children: [task.state.finishedAt !== undefined
                                    ? _jsx("span", { className: css.idle, children: tt('finished') })
                                    : anyRunning
                                        ? _jsxs("span", { className: css.live, children: [_jsx("i", { className: css.pulse }), tt('live')] })
                                        : reviewNodes.length > 0
                                            ? _jsx("span", { className: css.reviewPill, children: tt('reviewStatus') })
                                            : _jsx("span", { className: css.idle, children: tt('waiting') }), _jsx("span", { className: css.elapsed, children: tt('elapsed', { time: formatElapsed(elapsedMs) }) }), _jsxs("span", { className: css.fraction, title: tt('stageApproved', { done: progress.done, total: progress.total }), children: [_jsx("b", { children: progress.done }), " / ", progress.total] })] }), _jsx("div", { className: css.segments, "aria-hidden": "true", children: nodes.map(node => _jsx("i", { className: segmentClass(node), title: `${node.key} · ${node.status}` }, node.key)) })] }), _jsxs("div", { className: css.tools, children: [_jsxs("button", { type: "button", className: `${css.filter} ${filter === 'all' ? css.filterOn : ''}`, "aria-pressed": filter === 'all', onClick: () => applyFilter('all'), children: [tt('filterAll'), _jsx("span", { className: css.count, children: nodes.length })] }), _jsxs("button", { type: "button", className: `${css.filter} ${filter === 'active' ? css.filterOn : ''}`, "aria-pressed": filter === 'active', onClick: () => applyFilter('active'), children: [tt('filterActive'), _jsx("span", { className: css.count, children: activeCount })] }), _jsxs("button", { type: "button", className: `${css.filter} ${filter === 'issues' ? css.filterOn : ''}`, "aria-pressed": filter === 'issues', onClick: () => applyFilter('issues'), children: [tt('filterIssues'), _jsx("span", { className: css.count, children: issueCount })] }), _jsx("span", { className: css.toolSpacer }), ordered.length > 1
                            ? (_jsx("select", { className: css.taskSwitch, value: task.state.id, "aria-label": tt('switchTask'), onChange: event => switchTask(event.target.value), children: ordered.map(candidate => (_jsxs("option", { value: candidate.state.id, children: [candidate.workspace !== '' ? `${candidate.workspace} · ` : '', candidate.state.name] }, `${candidate.workspacePath ?? candidate.workspace}/${candidate.state.id}`))) }))
                            : _jsx("span", { className: css.autoTag, children: "EVENT LOG" })] }), (reviewNodes.length > 0 || queuedMail.length > 0) && (_jsxs("div", { className: css.attention, children: [reviewNodes.length > 0 && (_jsx("button", { type: "button", className: css.attentionReview, onClick: () => {
                                applyFilter('issues');
                                setSelectedKey(reviewNodes[0]?.key);
                            }, children: _jsxs("span", { children: ["! ", tt('reviewKeys', { keys: reviewNodes.map(n => n.key).join(', ') })] }) })), queuedMail.slice(0, 3).map(message => (_jsxs("span", { className: css.attentionMail, children: ["\u2709 ", tt('mailQueued', { from: message.from, to: message.to })] }, message.id)))] })), _jsxs("div", { className: css.list, children: [visible.length === 0 && _jsx("div", { className: css.empty, children: tt('emptyFilter') }), visible.map((node) => (_jsx(TaskRow, { node: node, index: nodes.indexOf(node), now: now, isLast: node === visible.at(-1), selected: node.key === selectedKey, tt: tt, onSelect: () => setSelectedKey(node.key === selectedKey ? undefined : node.key) }, node.key)))] }), selected !== undefined && (_jsx(Inspector, { node: selected, members: members, tt: tt, onClose: () => setSelectedKey(undefined), openSession: openSession })), _jsxs("footer", { className: css.foot, children: [_jsxs("span", { children: ["\u25CF ", tt('membersCount', { n: members.length }), runningCount > 0 ? ` · ${tt('membersRunning', { n: runningCount })}` : ''] }), _jsx("span", { className: css.footModel, children: members.find(m => m.model !== undefined)?.model ?? tt('inheritedRoute') })] })] }) }));
}
