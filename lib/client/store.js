/**
 * One polling store shared by the conversation card and the board floating
 * panel. Both surfaces render the same task snapshot, so one poller is
 * enough: the store starts when the first subscriber arrives, pauses while
 * the document is hidden, and stops when the last subscriber leaves.
 * @module team-task/client/store
 */
/**
 * Cheap publication guard: any durable change advances `state.seq`, while
 * live activity is small enough to include verbatim. This avoids pushing a
 * fresh array (and re-rendering both surfaces) on every unchanged poll.
 */
function signatureOf(tasks) {
    const rows = [];
    for (const task of tasks) {
        const activity = Object.entries(task.activity)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([name, value]) => `${name}=${value}`)
            .join(',');
        rows.push(`${task.workspacePath ?? task.workspace}/${task.state.id}:${task.state.seq}:${task.state.finishedAt ?? ''}:${activity}`);
    }
    return rows.sort().join('|');
}
/** Create the shared poller (one per client plugin instance). */
export function createTaskBoardStore(options = {}) {
    const intervalMs = options.intervalMs ?? 2000;
    const fetchImpl = options.fetchImpl ?? fetch;
    const listeners = new Set();
    let snapshot = [];
    let signature = '';
    let timer;
    let inFlight = false;
    let disposed = false;
    const publish = (next) => {
        const nextSignature = signatureOf(next);
        if (nextSignature === signature)
            return;
        signature = nextSignature;
        snapshot = next;
        for (const listener of [...listeners])
            listener();
    };
    const tick = async () => {
        if (disposed || inFlight)
            return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden')
            return;
        inFlight = true;
        try {
            const response = await fetchImpl('/plugins/team-task/state', { cache: 'no-store' });
            if (!response.ok)
                return;
            const body = (await response.json());
            if (!disposed && Array.isArray(body.tasks))
                publish(body.tasks);
        }
        catch {
            // Host restarting or offline: keep the last snapshot and retry.
        }
        finally {
            inFlight = false;
        }
    };
    const onVisibility = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible')
            void tick();
    };
    const start = () => {
        if (timer !== undefined || disposed)
            return;
        void tick();
        timer = setInterval(() => { void tick(); }, intervalMs);
        if (typeof document !== 'undefined')
            document.addEventListener('visibilitychange', onVisibility);
    };
    const stop = () => {
        if (timer === undefined)
            return;
        clearInterval(timer);
        timer = undefined;
        if (typeof document !== 'undefined')
            document.removeEventListener('visibilitychange', onVisibility);
    };
    return {
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1)
                start();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0)
                    stop();
            };
        },
        getSnapshot() {
            return snapshot;
        },
        refresh: tick,
        dispose() {
            disposed = true;
            stop();
            listeners.clear();
        },
    };
}
