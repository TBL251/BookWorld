import type { Chapter, Ebook } from '../data/ebooks'
import type { TierId } from '../data/membership'
import { getSupabase } from '../lib/supabase'
import { canRead, sampleOf } from './reading'

export interface EbookText {
  chapters: Chapter[]
  /** False for a sample. */
  full: boolean
}

/** The files stay out of the online build, where only the server hands out the text. A test looks for them. */
export async function loadFile(id: string): Promise<Chapter[]> {
  if (import.meta.env.VITE_SUPABASE_URL) throw new Error('The online site has no text files')
  return (await import(`../data/ebooks/${id}.json`)).default
}

/** Online, the server decides by the account of the session; `tier` counts only for the offline demo. */
export async function loadEbook(ebook: Ebook, tier: TierId | undefined): Promise<EbookText> {
  if (import.meta.env.VITE_SUPABASE_URL) {
    const { data, error } = await (await getSupabase()).rpc('get_ebook', { p_ebook_id: ebook.id })
    if (error || !data) throw new Error(error?.message ?? 'No such ebook')
    return data as EbookText
  }
  const chapters = await loadFile(ebook.id)
  const full = canRead(tier, ebook)
  return { full, chapters: full ? chapters : sampleOf(chapters) }
}
