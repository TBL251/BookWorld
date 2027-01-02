/** Everything here is sample content, and the page says so. */
export interface Club {
  id: string
  name: string
  description: string
  bookIds: string[]
  /** `#rrggbb`, and light: the words on it are dark. */
  background: string
  /** No longer open. What was written in it still names it. */
  hidden?: true
  /** Repeats every week. `weekday` is 0 for Sunday, as in Date. */
  event: { title: string; weekday: number; time: string; place: string }
  posts: { id: string; author: string; title: string; text: string; comments: { author: string; text: string }[] }[]
}

const initial: Club[] = [
  {
    id: 'van-hoc-viet',
    name: 'Đọc lại văn học Việt',
    description: 'Những cuốn từng phải học, đọc lại khi không còn ai chấm điểm.',
    bookIds: ['chi-pheo', 'so-do', 'tat-den'],
    background: '#c7cbff',
    event: { title: 'Đọc chung Chí Phèo, đoạn bát cháo hành', weekday: 6, time: '20:00', place: 'Trực tuyến' },
    posts: [
      {
        id: 'mau-chao-hanh',
        author: 'Hà',
        title: 'Bát cháo hành đáng nhớ hơn cái kết',
        text: 'Hồi đi học tôi chỉ nhớ đoạn cuối. Đọc lại thì thấy đoạn Thị Nở mang cháo sang mới là lúc truyện rẽ hướng: lần đầu có người cho Chí thứ gì đó mà anh không phải dọa nạt để lấy.',
        comments: [{ author: 'Quân', text: 'Tôi lại dừng lâu ở tiếng chim và tiếng người đi chợ buổi sáng hôm đó.' }],
      },
      {
        id: 'mau-so-do',
        author: 'Quân',
        title: 'Đọc Số đỏ nên bắt đầu từ đâu?',
        text: 'Ai thấy nhiều nhân vật quá thì cứ bám theo Xuân. Mỗi chương anh ta bước vào một nhà mới, và nhà nào cũng có một kiểu háo danh riêng.',
        comments: [],
      },
    ],
  },
  {
    id: 'tien-va-viec',
    name: 'Chuyện tiền, chuyện việc',
    description: 'Đọc về tiền và nghề, rồi thử một việc nhỏ ngay trong tuần.',
    bookIds: ['tien-di-dau-het', 'quan-nho-co-lai', 'lap-trinh-tu-con-so-khong'],
    background: '#e3ff3b',
    event: { title: 'Mang sổ chi tiêu ra nói chuyện', weekday: 3, time: '19:30', place: 'Trực tuyến' },
    posts: [
      {
        id: 'mau-ghi-chi-tieu',
        author: 'Mai',
        title: 'Ghi chi tiêu bảy ngày, thấy gì?',
        text: 'Tôi tưởng mình tốn nhiều nhất cho ăn uống. Hóa ra là các khoản dưới năm mươi nghìn, khoản nào cũng quên ngay sau khi trả.',
        comments: [{ author: 'Hà', text: 'Tôi ghi được bốn ngày thì bỏ. Tuần này thử lại, chỉ ghi khoản trên hai mươi nghìn.' }],
      },
    ],
  },
  {
    id: 'cham-lai',
    name: 'Chậm lại mười trang',
    description: 'Mỗi tối mười trang, không đua số lượng.',
    bookIds: ['gio-dau-mua', 'mot-viec-moi-sang', 'noi-it-hon'],
    background: '#f7c6d9',
    event: { title: 'Ba mươi phút đọc im lặng', weekday: 0, time: '21:00', place: 'Trực tuyến' },
    posts: [
      {
        id: 'mau-thach-lam',
        author: 'Vy',
        title: 'Thạch Lam hợp với buổi tối',
        text: 'Truyện của ông gần như không có chuyện gì xảy ra, nên đọc xong ngủ rất dễ. Nhưng hôm sau lại nhớ một chi tiết, như cái áo bông trong Gió lạnh đầu mùa.',
        comments: [],
      },
    ],
  },
]

/** With the hidden ones and without, like `catalogue` and `books`. */
export let allClubs = initial
export let clubs = initial
export function setClubs(list: Club[]) {
  allClubs = list
  clubs = list.filter((club) => !club.hidden)
}
