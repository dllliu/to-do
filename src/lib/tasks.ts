import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { deviceTimeZone, msUntilNextMidnight, todayIn } from './dates'
import { repo } from './repo'
import type { ISODate, Profile, Task, TaskPatch } from './types'

const HISTORY_DAYS = 30

export const tasksKey = (today: ISODate) => ['tasks', today] as const
export const profileKey = ['profile'] as const

/** The user's local date, updated at local midnight and whenever the app becomes visible again. */
export function useToday(): { today: ISODate; timeZone: string } {
  const [state, setState] = useState(() => {
    const timeZone = deviceTimeZone()
    return { timeZone, today: todayIn(timeZone) }
  })

  useEffect(() => {
    let timer: number
    const refresh = () => {
      const timeZone = deviceTimeZone()
      const today = todayIn(timeZone)
      setState((s) => (s.today === today && s.timeZone === timeZone ? s : { timeZone, today }))
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, msUntilNextMidnight(timeZone) + 500)
    }
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return state
}

export function useProfile(timeZone: string) {
  return useQuery<Profile>({
    queryKey: profileKey,
    queryFn: () => repo.syncProfile(timeZone),
    staleTime: 5 * 60_000,
  })
}

/** Rolls incomplete tasks forward to `today`, then loads the board. */
export function useTasks(today: ISODate) {
  return useQuery<Task[]>({
    queryKey: tasksKey(today),
    queryFn: async () => {
      await repo.rollOver(today)
      const since = new Date(Date.now() - (HISTORY_DAYS + 1) * 86_400_000).toISOString()
      return repo.list(since)
    },
    placeholderData: keepPreviousData,
  })
}

type Op =
  | { kind: 'insert'; tasks: Task[] }
  | { kind: 'update'; id: string; patch: TaskPatch }
  | { kind: 'remove'; id: string }

function applyOp(tasks: Task[], op: Op): Task[] {
  switch (op.kind) {
    case 'insert':
      return [...tasks.filter((t) => !op.tasks.some((n) => n.id === t.id)), ...op.tasks]
    case 'update':
      return tasks.map((t) => (t.id === op.id ? { ...t, ...op.patch } : t))
    case 'remove':
      return tasks.filter((t) => t.id !== op.id)
  }
}

function runOp(op: Op): Promise<void> {
  switch (op.kind) {
    case 'insert':
      return repo.insert(op.tasks)
    case 'update':
      return repo.update(op.id, op.patch)
    case 'remove':
      return repo.remove(op.id)
  }
}

function settle(queryClient: QueryClient, key: readonly unknown[]) {
  // Refetch only once the last in-flight mutation finishes, so optimistic state doesn't flicker.
  if (queryClient.isMutating({ mutationKey: ['task'] }) <= 1) queryClient.invalidateQueries({ queryKey: key })
}

/** Optimistic task mutations against the board for `today`. */
export function useTaskActions(today: ISODate) {
  const queryClient = useQueryClient()
  const key = tasksKey(today)

  const mutation = useMutation({
    mutationKey: ['task'],
    mutationFn: runOp,
    onMutate: async (op: Op) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Task[]>(key)
      queryClient.setQueryData<Task[]>(key, (old) => applyOp(old ?? [], op))
      return { previous }
    },
    onError: (_err, _op, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSettled: () => settle(queryClient, key),
  })

  const { mutate } = mutation
  return {
    insert: useCallback((tasks: Task[]) => mutate({ kind: 'insert', tasks }), [mutate]),
    update: useCallback((id: string, patch: TaskPatch) => mutate({ kind: 'update', id, patch }), [mutate]),
    remove: useCallback((id: string) => mutate({ kind: 'remove', id }), [mutate]),
    error: mutation.error,
  }
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Profile>) => repo.updateProfile(patch),
    onMutate: (patch) => {
      queryClient.setQueryData<Profile>(profileKey, (old) => (old ? { ...old, ...patch } : old))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: profileKey }),
  })
}
