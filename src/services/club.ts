import { clubs, type Club } from '../data/clubs'
import { accountRecord, isRecord, parseRecord } from './localRecord'
import { dayOf } from './tracker'

export interface Post {
  id: string
  clubId: string
  title: string
  text: string
  at: string
}

export interface Comment {
  id: string
  /** A post of this account, or a sample post. */
  postId: string
  text: string
  at: string
}

/** What one account wrote and signed up for. It never leaves the browser. */
export interface ClubNotes {
  /** Newest first. */
  posts: Post[]
  /** Oldest first. */
  comments: Comment[]
  /** Event keys, see `nextEvent`. */
  events: string[]
}

export const MAX_TITLE = 120
export const MAX_POST = 2000
export const MAX_COMMENT = 500

export const emptyNotes: ClubNotes = { posts: [], comments: [], events: [] }

export type PostErrors = Partial<Record<'title' | 'text', string>>

export function validatePost({ title, text }: { title: string; text: string }): PostErrors {
  const errors: PostErrors = {}
  if (!title.trim()) errors.title = 'Nhập tiêu đề.'
  else if (title.trim().length > MAX_TITLE) errors.title = `Tiêu đề dài tối đa ${MAX_TITLE} ký tự.`
  if (!text.trim()) errors.text = 'Nhập nội dung bài viết.'
  else if (text.trim().length > MAX_POST) errors.text = `Bài viết dài tối đa ${MAX_POST} ký tự.`
  return errors
}

export function validateComment(text: string) {
  if (!text.trim()) return 'Nhập bình luận.'
  return text.trim().length > MAX_COMMENT ? `Bình luận dài tối đa ${MAX_COMMENT} ký tự.` : ''
}

export const addPost = (notes: ClubNotes, post: Post): ClubNotes => ({
  ...notes,
  posts: [{ ...post, title: post.title.trim(), text: post.text.trim() }, ...notes.posts],
})

export const editPost = (notes: ClubNotes, id: string, { title, text }: { title: string; text: string }): ClubNotes => ({
  ...notes,
  posts: notes.posts.map((post) => (post.id === id ? { ...post, title: title.trim(), text: text.trim() } : post)),
})

/** The comments under the post go with it. */
export const removePost = (notes: ClubNotes, id: string): ClubNotes => ({
  ...notes,
  posts: notes.posts.filter((post) => post.id !== id),
  comments: notes.comments.filter((comment) => comment.postId !== id),
})

export const addComment = (notes: ClubNotes, comment: Comment): ClubNotes => ({
  ...notes,
  comments: [...notes.comments, { ...comment, text: comment.text.trim() }],
})

export const removeComment = (notes: ClubNotes, id: string): ClubNotes => ({
  ...notes,
  comments: notes.comments.filter((comment) => comment.id !== id),
})

/** The next weekly meeting, today included. Each meeting has its own key, so a sign-up covers one date only. */
export function nextEvent(club: Club, now: Date) {
  const day = new Date(`${dayOf(now)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + ((club.event.weekday - day.getUTCDay() + 7) % 7))
  const date = day.toISOString().slice(0, 10)
  return { date, key: `${date}/${club.id}` }
}

/** Signs up or cancels, and forgets meetings that have passed. */
export const toggleEvent = (notes: ClubNotes, key: string, now: Date): ClubNotes => ({
  ...notes,
  events: notes.events.includes(key)
    ? notes.events.filter((item) => item !== key)
    : [...notes.events.filter((item) => item >= dayOf(now)), key],
})

const hasTexts = (value: unknown, names: string[]) =>
  isRecord(value) &&
  names.every((name) => typeof value[name] === 'string') &&
  !Number.isNaN(Date.parse(value.at as string))

/** Damaged entries are dropped one by one: this is the only copy of what the visitor wrote. */
export function toNotes(value: unknown): ClubNotes {
  if (!isRecord(value)) return emptyNotes
  const list = (item: unknown): unknown[] => (Array.isArray(item) ? item : [])
  return {
    posts: list(value.posts).filter((post) => hasTexts(post, ['id', 'clubId', 'title', 'text', 'at'])) as Post[],
    comments: list(value.comments).filter((item) => hasTexts(item, ['id', 'postId', 'text', 'at'])) as Comment[],
    events: list(value.events).filter((key) => typeof key === 'string'),
  }
}

export const findClub = (id: string | null) => clubs.find((club) => club.id === id) ?? clubs[0]

const record = accountRecord('bookworld:club:v1')
export const readClubs = record.read
export const onClubsChanged = record.watch
export const saveNotes = record.save
export const notesIn = (raw: string | null, accountId: string | null) =>
  accountId ? toNotes(parseRecord(raw)[accountId]) : emptyNotes
