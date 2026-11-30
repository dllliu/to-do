import { useDndContext, useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ACCENT, containerId } from '../board'
import type { SectionGroups } from '../lib/rollover'
import { SECTION_LABEL, type Section as SectionId, type Task } from '../lib/types'
import { AddTask } from './AddTask'
import { CarriedOverGroup } from './CarriedOverGroup'
import { DoneToday } from './DoneToday'
import { TaskRow } from './TaskRow'

const EMPTY_COPY: Record<SectionId, string> = {
  daily: 'Nothing for today yet.',
  long_term: 'Bigger things you’re working toward.',
  reminders: 'Things not to forget.',
}

function TaskList({ id, tasks }: { id: string; tasks: Task[] }) {
  const { active } = useDndContext()
  const { setNodeRef, isOver } = useDroppable({ id: `list:${id}`, data: { list: id }, disabled: tasks.length > 0 })
  return (
    <SortableContext id={id} items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
      <ul
        ref={setNodeRef}
        className={`flex flex-col gap-0.5 rounded-xl ${
          active && tasks.length === 0 ? `min-h-11 ${isOver ? 'bg-sky-100/60 dark:bg-sky-900/20' : ''}` : ''
        }`}
      >
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} containerId={id} />
        ))}
      </ul>
    </SortableContext>
  )
}

export function Section({ section, groups }: { section: SectionId; groups: SectionGroups }) {
  const { setNodeRef, isOver } = useDroppable({ id: `section:${section}`, data: { section } })
  const open = groups.fresh.length + groups.carried.length
  const empty = open === 0 && groups.done.length === 0

  return (
    <section
      ref={setNodeRef}
      id={`section-${section}`}
      aria-labelledby={`section-title-${section}`}
      className={`flex w-full flex-col md:h-full md:min-h-0 md:w-auto md:rounded-2xl md:border md:bg-white/60 md:dark:bg-stone-900/40 ${
        isOver ? 'md:border-sky-300 md:dark:border-sky-700' : 'md:border-stone-200/80 md:dark:border-stone-800'
      }`}
    >
      <header className="flex items-baseline gap-2 px-5 pt-1 pb-1 md:pt-4 md:pb-2">
        <span className={`size-2 rounded-full ${ACCENT[section].bg}`} />
        <h2 id={`section-title-${section}`} className="text-[15px] font-semibold tracking-tight">
          {SECTION_LABEL[section]}
        </h2>
        <span className="text-sm text-stone-400">{open || ''}</span>
      </header>
      <div className="px-3 pb-2 md:min-h-0 md:flex-1 md:overflow-y-auto md:pb-4">
        {empty && <p className="px-2 pt-1 pb-2 text-sm text-stone-400 md:pt-6 md:text-center">{EMPTY_COPY[section]}</p>}
        <TaskList id={containerId(section, 'fresh')} tasks={groups.fresh} />
        {groups.carried.length > 0 && (
          <CarriedOverGroup count={groups.carried.length}>
            <TaskList id={containerId(section, 'carried')} tasks={groups.carried} />
          </CarriedOverGroup>
        )}
        <DoneToday section={section} tasks={groups.done} />
      </div>
      <div className="px-3 pt-1 md:pb-3">
        <AddTask section={section} />
      </div>
    </section>
  )
}
