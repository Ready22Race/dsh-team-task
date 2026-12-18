/**
 * Team-task browser copy (English + Simplified Chinese). Registered into the
 * host locale service; the active locale is resolved per read, so the UI
 * follows the Settings language switch without a reload.
 * @module team-task/client/locale
 */

export const NS = 'team.task' as const

/** English dictionary — the key set every other dictionary must cover. */
export const en = {
  panelLabel: 'Team task board',
  openBoard: 'Open board',
  minimize: 'Minimize',
  close: 'Close',
  openLead: 'Open lead session',
  switchTask: 'Switch task',
  filterAll: 'All',
  filterActive: 'Active',
  filterIssues: 'Issues',
  live: 'Live',
  waiting: 'Waiting',
  finished: 'Finished',
  elapsed: '{time} elapsed',
  needsReview: '{count} to review',
  mailQueued: '{from} → {to} · queued',
  emptyFilter: 'Nothing here',
  stateQueued: 'queued',
  stateBlocked: 'blocked',
  stateDispatched: 'dispatched',
  stateRunning: 'running',
  stateReview: 'review',
  stateUnclaimed: 'unclaimed',
  stateDone: 'done',
  stateCancelled: 'cancelled',
  waitsFor: 'waits {deps}',
  attemptN: 'attempt {n}',
  membersCount: '{n} members',
  membersRunning: '{n} running',
  inheritedRoute: 'inherited route',
  openMember: 'Open {name}',
  copy: 'Copy',
  copied: 'Copied',
  reworkFeedback: 'Rework feedback',
  runOpen: 'open',
  runCompleted: 'completed',
  runTurnEnded: 'turn ended',
  runFailed: 'failed',
  inspectMeta: '{status} · attempt {attempt} · fence {fence}',
  stageApproved: '{done} of {total} approved',
  noTask: 'No team task yet',
  leadUnavailable: 'This lead session is not available in the current workspace.',
  reviewKeys: 'Needs review: {keys}',
  noOutput: 'No output yet',
  noRuns: 'No runs yet',
  workspaceFallback: 'Workspace',
  nodesPlanned: '{n} nodes planned',
  reviewStatus: 'Needs review',
} as const

/** Every key the UI may translate. */
export type TeamTaskKey = keyof typeof en

/** Simplified Chinese dictionary, key-for-key with English. */
export const zh: Record<TeamTaskKey, string> = {
  panelLabel: '团队任务看板',
  openBoard: '打开看板',
  minimize: '收起',
  close: '关闭',
  openLead: '打开负责人会话',
  switchTask: '切换任务',
  filterAll: '全部',
  filterActive: '进行中',
  filterIssues: '待处理',
  live: '进行中',
  waiting: '等待中',
  finished: '已结束',
  elapsed: '已耗时 {time}',
  needsReview: '{count} 个待评审',
  mailQueued: '{from} → {to} · 待投递',
  emptyFilter: '这里暂时没有内容',
  stateQueued: '排队中',
  stateBlocked: '被阻塞',
  stateDispatched: '已派发',
  stateRunning: '执行中',
  stateReview: '待评审',
  stateUnclaimed: '未声明完成',
  stateDone: '已完成',
  stateCancelled: '已取消',
  waitsFor: '等待 {deps}',
  attemptN: '第 {n} 次尝试',
  membersCount: '{n} 个成员',
  membersRunning: '{n} 个执行中',
  inheritedRoute: '继承路由',
  openMember: '打开 {name}',
  copy: '复制',
  copied: '已复制',
  reworkFeedback: '返工反馈',
  runOpen: '进行中',
  runCompleted: '已声明完成',
  runTurnEnded: '回合结束',
  runFailed: '失败',
  inspectMeta: '{status} · 第 {attempt} 次 · fence {fence}',
  stageApproved: '已通过 {done}/{total}',
  noTask: '还没有团队任务',
  leadUnavailable: '当前工作区中找不到这个负责人会话。',
  reviewKeys: '待评审：{keys}',
  noOutput: '暂无输出',
  noRuns: '暂无运行记录',
  workspaceFallback: '工作区',
  nodesPlanned: '已规划 {n} 个节点',
  reviewStatus: '待评审',
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Team-task board and conversation card copy. */
    'team.task': TeamTaskKey
  }
}
