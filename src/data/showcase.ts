/** What the home page puts in front. */
export interface Showcase {
  /** Ids of the books on the sideways shelf, in this order. */
  featured: string[]
  /** Two lines of an ebook. The first ends in `penned`, which is underlined; `marked` is the second. */
  quote: { before: string; penned: string; marked: string; intro: string; ebookId: string }
  /** The ebook that the word "Nghe" opens. */
  listen: string
}

export let showcase: Showcase = {
  featured: [
    'so-do',
    'truyen-kieu',
    'gio-dau-mua',
    'may-tinh-nghi-gi',
    'mot-viec-moi-sang',
    'ha-noi-bam-sau-pho-phuong',
    'lap-trinh-tu-con-so-khong',
    'tien-di-dau-het',
  ],
  quote: {
    before: 'Trăm năm trong',
    penned: 'cõi người ta,',
    marked: 'Chữ tài chữ mệnh khéo là ghét nhau.',
    intro: 'Hai câu mở đầu',
    ebookId: 'truyen-kieu',
  },
  listen: 'thach-lam-ba-truyen-ngan',
}

export function setShowcase(next: Showcase) {
  showcase = next
}
