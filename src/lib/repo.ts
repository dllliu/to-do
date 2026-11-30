import type { SupabaseClient } from '@supabase/supabase-js'
import { rollOver } from './rollover'
import { supabase } from './supabase'
import type { ISODate, NewTask, Profile, Task, TaskPatch } from './types'

export interface Repo {
  /** Ensures the profile exists with the current timezone and returns it. */
  syncProfile(timezone: string): Promise<Profile>
  updateProfile(patch: Partial<Profile>): Promise<void>
  rollOver(today: ISODate): Promise<number>
  /** Incomplete tasks plus tasks completed since `completedSince` (an ISO timestamp). */
  list(completedSince: string): Promise<Task[]>
  insert(tasks: Task[]): Promise<void>
  update(id: string, patch: TaskPatch): Promise<void>
  remove(id: string): Promise<void>
}

export function newTask(input: NewTask): Task {
  return {
    id: input.id ?? crypto.randomUUID(),
    title: input.title,
    notes: input.notes ?? null,
    section: input.section,
    day: input.day,
    due_date: input.due_date ?? null,
    rollover_count: input.rollover_count ?? 0,
    position: input.position ?? Date.now(),
    completed_at: input.completed_at ?? null,
    created_at: input.created_at ?? new Date().toISOString(),
  }
}

const COLUMNS = 'id,title,notes,section,day,due_date,rollover_count,position,completed_at,created_at'

function supabaseRepo(db: SupabaseClient): Repo {
  async function userId(): Promise<string> {
    const { data } = await db.auth.getSession()
    if (!data.session) throw new Error('Not signed in')
    return data.session.user.id
  }

  return {
    async syncProfile(timezone) {
      const uid = await userId()
      const { data, error } = await db.from('profiles').select('timezone,stale_after_days').eq('user_id', uid).maybeSingle()
      if (error) throw error
      if (!data || data.timezone !== timezone) {
        const { data: saved, error: upsertError } = await db
          .from('profiles')
          .upsert({ user_id: uid, timezone })
          .select('timezone,stale_after_days')
          .single()
        if (upsertError) throw upsertError
        return saved as Profile
      }
      return data as Profile
    },
    async updateProfile(patch) {
      const uid = await userId()
      const { error } = await db.from('profiles').update(patch).eq('user_id', uid)
      if (error) throw error
    },
    async rollOver(today) {
      const { data, error } = await db.rpc('roll_over', { today })
      if (error) throw error
      return data as number
    },
    async list(completedSince) {
      const { data, error } = await db
        .from('tasks')
        .select(COLUMNS)
        .or(`completed_at.is.null,completed_at.gte.${completedSince}`)
        .order('position')
      if (error) throw error
      return data as Task[]
    },
    async insert(tasks) {
      const { error } = await db.from('tasks').insert(tasks)
      if (error) throw error
    },
    async update(id, patch) {
      const { error } = await db.from('tasks').update(patch).eq('id', id)
      if (error) throw error
    },
    async remove(id) {
      const { error } = await db.from('tasks').delete().eq('id', id)
      if (error) throw error
    },
  }
}

const LOCAL_TASKS = 'today.local.tasks'
const LOCAL_PROFILE = 'today.local.profile'

/** Single-device storage used when no Supabase project is configured. */
function localRepo(): Repo {
  const read = (): Task[] => JSON.parse(localStorage.getItem(LOCAL_TASKS) ?? '[]')
  const write = (tasks: Task[]) => localStorage.setItem(LOCAL_TASKS, JSON.stringify(tasks))
  const readProfile = (): Profile =>
    JSON.parse(localStorage.getItem(LOCAL_PROFILE) ?? 'null') ?? { timezone: 'UTC', stale_after_days: 7 }

  return {
    async syncProfile(timezone) {
      const profile = { ...readProfile(), timezone }
      localStorage.setItem(LOCAL_PROFILE, JSON.stringify(profile))
      return profile
    },
    async updateProfile(patch) {
      localStorage.setItem(LOCAL_PROFILE, JSON.stringify({ ...readProfile(), ...patch }))
    },
    async rollOver(today) {
      const { tasks, moved } = rollOver(read(), today)
      if (moved) write(tasks)
      return moved
    },
    async list(completedSince) {
      return read().filter((t) => t.completed_at === null || t.completed_at >= completedSince)
    },
    async insert(tasks) {
      write([...read(), ...tasks])
    },
    async update(id, patch) {
      write(read().map((t) => (t.id === id ? { ...t, ...patch } : t)))
    },
    async remove(id) {
      write(read().filter((t) => t.id !== id))
    },
  }
}

export const repo: Repo = supabase ? supabaseRepo(supabase) : localRepo()
export const isLocalMode = supabase === null
