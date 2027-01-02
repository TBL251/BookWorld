import type { TierId } from './membership'

export interface Chapter {
  title: string
  /** Paragraphs, or four-line groups of verse with line breaks. */
  blocks: string[]
}

export interface Ebook {
  id: string
  title: string
  author: string
  description: string
  /** First words of the book, seen when its cover opens. A test compares them with the text. */
  opening: string
  requiredTier: TierId
  /** Printed edition in the store. */
  bookId: string
  verse?: true
  /** No longer offered. What people marked in it still names it. */
  hidden?: true
  /** Public-domain text: one page for the whole book, or one for each chapter. `credit` says why and which edition. */
  source: { pages: string[]; credit: string }
}

const wikisource = (page: string) => `https://vi.wikisource.org/wiki/${encodeURIComponent(page.replaceAll(' ', '_'))}`

/**
 * The texts are in ./ebooks/<id>.json, and online in the table `ebook_texts`. They were copied from Vietnamese
 * Wikisource on 28/12/2026. Only notes, headers and spacing were removed.
 * Vietnamese copyright ends 50 years after the author's death.
 */
const initial: Ebook[] = [
  {
    id: 'thach-lam-ba-truyen-ngan',
    title: 'Ba truyện ngắn',
    author: 'Thạch Lam',
    description: 'Gió lạnh đầu mùa, Nhà mẹ Lê và Dưới bóng hoàng lan. Mỗi truyện đọc trong khoảng mười phút.',
    opening: 'Buổi sáng hôm nay, mùa đông đột nhiên đến, không báo trước.',
    requiredTier: 'free',
    bookId: 'gio-dau-mua',
    source: { pages: ['Gió lạnh đầu mùa', 'Nhà mẹ Lê', 'Dưới bóng hoàng lan'].map(wikisource), credit: 'Thạch Lam mất năm 1942' },
  },
  {
    id: 'ha-noi-bam-sau-pho-phuong',
    title: 'Hà Nội băm sáu phố phường',
    author: 'Thạch Lam',
    description: 'Trọn tập tùy bút về biển hàng, quà rong và những chốn ăn chơi của Hà Nội cũ, 21 bài ngắn.',
    opening: 'Người Pháp có Paris, người Anh có London, người Tàu có Thượng Hải...',
    requiredTier: 'silver',
    bookId: 'ha-noi-bam-sau-pho-phuong',
    source: {
      pages: [wikisource('Hà Nội băm sáu phố phường')],
      credit: 'Thạch Lam mất năm 1942; theo bản Đời nay 1943',
    },
  },
  {
    id: 'nam-cao-hai-truyen-ngan',
    title: 'Hai truyện ngắn',
    author: 'Nam Cao',
    description: 'Lão Hạc và Đời thừa: một người cha giữ mảnh vườn cho con, một nhà văn không viết nổi điều mình muốn.',
    opening: 'Lão Hạc thổi cái mồi rơm, châm đóm.',
    requiredTier: 'gold',
    bookId: 'chi-pheo',
    source: { pages: ['Lão Hạc', 'Đời thừa'].map(wikisource), credit: 'Nam Cao mất năm 1951' },
  },
  {
    id: 'truyen-kieu',
    title: 'Truyện Kiều',
    author: 'Nguyễn Du',
    description: 'Trọn vẹn 3.254 câu lục bát, chia thành mười phần để đọc dần.',
    opening: 'Trăm năm trong cõi người ta,\nChữ tài chữ mệnh khéo là ghét nhau.',
    requiredTier: 'platinum',
    bookId: 'truyen-kieu',
    verse: true,
    source: { pages: [wikisource('Truyện Kiều')], credit: 'Nguyễn Du mất năm 1820' },
  },
]

/** With the hidden ones and without, like `catalogue` and `books`. */
export let allEbooks = initial
export let ebooks = initial
export function setEbooks(list: Ebook[]) {
  allEbooks = list
  ebooks = list.filter((ebook) => !ebook.hidden)
}

export const findEbook = (id: string | undefined) => allEbooks.find((ebook) => ebook.id === id)
