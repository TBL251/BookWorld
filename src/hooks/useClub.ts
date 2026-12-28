import { useCallback, useEffect, useState } from 'react'
import { useShop } from '../context/shop'
import type { Club } from '../data/clubs'
import { getSupabase, isRemote } from '../lib/supabase'
import { addComment, addPost, editPost, nextEvent, removeComment, removePost, toggleEvent } from '../services/club'
import { useClubNotes } from './useClubNotes'

export interface ClubComment {
  id: string
  name: string
  text: string
  at: string
  mine: boolean
  hidden: boolean
}

export interface ClubPost extends ClubComment {
  title: string
  edited: boolean
  comments: ClubComment[]
}

interface Feed {
  posts: ClubPost[]
  /** Comments under the sample posts, by the id of the post. */
  samples: Record<string, ClubComment[]>
  attendees: number
  going: boolean
  banned: boolean
}

/** Every action answers with what went wrong, or an empty text. */
export interface ClubStore {
  feed: Feed | null
  error: string
  reload: () => void
  post: (input: { name: string; title: string; text: string }) => Promise<string>
  edit: (id: string, input: { title: string; text: string }) => Promise<string>
  /** `sample` tells whether the post is one of the samples in the code. */
  comment: (postId: string, sample: boolean, input: { name: string; text: string }) => Promise<string>
  remove: (kind: 'post' | 'comment', id: string) => Promise<string>
  attend: (going: boolean) => Promise<string>
  /** Online only. */
  report?: (kind: 'post' | 'comment', id: string) => Promise<string>
}

const FAILED = 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
const NOT_STORED = 'Trình duyệt không cho lưu dữ liệu nên thay đổi chưa được ghi.'

/** Clubs on the server, the same for everyone. */
function useOnlineClub(club: Club): ClubStore {
  const { state } = useShop()
  const [loaded, setLoaded] = useState<{ clubId: string; feed: Feed } | null>(null)
  const [error, setError] = useState('')
  const { date } = nextEvent(club, new Date())

  const load = useCallback(async () => {
    try {
      const answer = await (await getSupabase()).rpc('club_feed', {
        p_club: club.id,
        p_meeting: date,
        p_samples: club.posts.map((post) => post.id),
      })
      if (answer.error) throw answer.error
      setLoaded({ clubId: club.id, feed: answer.data as Feed })
      setError('')
    } catch {
      setError(FAILED)
    }
  }, [club, date])

  // Again after signing in or out, because `mine` belongs to the account.
  useEffect(() => {
    const start = window.setTimeout(() => void load())
    return () => clearTimeout(start)
  }, [load, state.accountId])

  const send = async (name: string, args: Record<string, unknown>) => {
    try {
      const answer = await (await getSupabase()).rpc(name, args)
      if (answer.error) return answer.error.code === 'BW001' ? answer.error.message : FAILED
    } catch {
      return FAILED
    }
    await load()
    return ''
  }

  return {
    // What was loaded for another club must not show under this one.
    feed: loaded?.clubId === club.id ? loaded.feed : null,
    error,
    reload: () => void load(),
    post: ({ name, title, text }) => send('save_club_post', { p_club: club.id, p_name: name, p_title: title, p_body: text }),
    edit: (id, { title, text }) => send('edit_club_post', { p_id: id, p_title: title, p_body: text }),
    comment: (id, sample, { name, text }) =>
      send('add_club_comment', { p_post: sample ? null : id, p_sample: sample ? id : null, p_name: name, p_body: text }),
    remove: (kind, id) => send(kind === 'post' ? 'delete_club_post' : 'delete_club_comment', { p_id: id }),
    attend: (going) => send('set_club_attendance', { p_club: club.id, p_meeting: date, p_going: going }),
    report: (kind, id) => send('report_club_item', { p_kind: kind, p_id: id }),
  }
}

/** The test version of the site: everything stays in this browser. */
function useLocalClub(club: Club): ClubStore {
  const { notes, change } = useClubNotes()
  const now = new Date()
  const { key } = nextEvent(club, now)
  const mine = { name: 'Bạn', mine: true, hidden: false }
  const commentsOf = (postId: string) => notes.comments.filter((comment) => comment.postId === postId).map((comment) => ({ ...comment, ...mine }))
  const going = notes.events.includes(key)
  const stored = (update: Parameters<typeof change>[0]) => Promise.resolve(change(update) ? '' : NOT_STORED)
  const id = () => crypto.randomUUID()
  const at = now.toISOString()

  return {
    feed: {
      posts: notes.posts
        .filter((post) => post.clubId === club.id)
        .map((post) => ({ ...post, ...mine, edited: false, comments: commentsOf(post.id) })),
      samples: Object.fromEntries(club.posts.map((post) => [post.id, commentsOf(post.id)])),
      attendees: going ? 1 : 0,
      going,
      banned: false,
    },
    error: '',
    reload: () => undefined,
    post: ({ title, text }) => stored((current) => addPost(current, { id: id(), clubId: club.id, title, text, at })),
    edit: (postId, input) => stored((current) => editPost(current, postId, input)),
    comment: (postId, _sample, { text }) => stored((current) => addComment(current, { id: id(), postId, text, at })),
    remove: (kind, itemId) => stored((current) => (kind === 'post' ? removePost : removeComment)(current, itemId)),
    attend: () => stored((current) => toggleEvent(current, key, now)),
  }
}

export const useClub = isRemote ? useOnlineClub : useLocalClub
