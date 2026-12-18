/**
 * team-task conversation card: the durable in-conversation anchor for one
 * task — name, goal, live node/member counts, and a button that (re)opens
 * the board floater. Folds from the first-party `teamwork_create` tool
 * records; live counts come from the shared polled store the board also
 * renders, so both surfaces agree and there is only one poller.
 * @module team-task/client/card
 */

import { useSyncExternalStore } from 'react'
import type { PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { progressOf, resolveTask } from './board-model.ts'
import type { TeamTaskCardData } from './card-definition.ts'
import { TeamMark } from './TeamMark.tsx'
import { OPEN_BOARD_EVENT } from './Panel.tsx'
import type { TaskBoardStore } from './store.ts'
import css from './TeamTaskCard.module.css'

/** Complete keyed Chat renderer props plus the plugin's shared store. */
export type TeamTaskCardProps =
  PropsRuntime<'conversation.chat.node', 'team-task'>
  & PropsLocale<'team.task'>
  & PropsRenderFactories
  & { store: TaskBoardStore }

/** Render one durable task as a compact conversation card. */
export function TeamTaskCard({ node, store, t: tt }: TeamTaskCardProps) {
  const data = node.data as TeamTaskCardData
  const tasks = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const live = resolveTask(tasks, data.taskId)
  const progress = live === undefined ? undefined : progressOf(live.state)
  const members = live?.state.members.filter(m => m.retired !== true).length
  const review = live?.state.nodes.filter(n => n.status === 'awaiting_review').length ?? 0
  const finished = live?.state.finishStatus

  const meta = finished !== undefined
    ? `${tt('finished')}: ${finished}`
    : progress === undefined
      ? tt('nodesPlanned', { n: data.seededNodes })
      : [
          tt('stageApproved', { done: progress.done, total: progress.total }),
          tt('membersCount', { n: members ?? 0 }),
          ...review > 0 ? [tt('needsReview', { count: review })] : [],
        ].join(' · ')

  return (
    <section className={css.root} data-team-task-card data-task-id={data.taskId}>
      <header className={css.head}>
        <span className={css.mark}><TeamMark size={14} /></span>
        <span className={css.name}>{live?.state.name ?? data.taskName}</span>
        <span className={css.tag}>team-task</span>
      </header>
      {(live?.state.goal ?? data.goal) !== '' && <p className={css.goal}>{live?.state.goal ?? data.goal}</p>}
      <footer className={css.foot}>
        <span className={css.meta}>{meta}</span>
        <button
          type="button"
          className={css.boardButton}
          onClick={() => {
            // Carry the task id: a session may hold several tasks over time,
            // and this card means THIS one (the panel otherwise shows the
            // newest active task and the click looks broken).
            window.dispatchEvent(new CustomEvent(OPEN_BOARD_EVENT, {
              detail: { taskId: live?.state.id ?? data.taskId },
            }))
          }}
        >
          {tt('openBoard')}
        </button>
      </footer>
    </section>
  )
}
