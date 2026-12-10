import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const hasSupabaseConfig = Boolean(url && key)

export const supabase = hasSupabaseConfig
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function formatSupabaseError(error: unknown): string {
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine
  const raw =
    error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unexpected error occurred.'

  if (
    isOffline ||
    /failed to fetch|networkerror|network request failed|load failed/i.test(raw)
  ) {
    return 'Unable to reach Supabase. Check your internet connection and try again.'
  }
  return raw
}
