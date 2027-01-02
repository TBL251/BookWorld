import type { Book } from '../types'

export type MoodId = string
export type CategoryId = string

export interface Category {
  id: CategoryId
  name: string
  /** No longer offered. Its books still name it. */
  hidden?: true
}
export interface Mood extends Category {
  description: string
}

const initialMoods: Mood[] = [
  { id: 'cham-lai', name: 'Chậm lại', description: 'Vài trang nhẹ cho buổi tối yên' },
  { id: 'ngam-doi', name: 'Ngẫm đời', description: 'Những phận người còn ở lại sau trang cuối' },
  { id: 'cuoi-cho-nhe', name: 'Cười cho nhẹ', description: 'Châm biếm, tò mò và một chút tinh quái' },
  { id: 'bat-tay-lam', name: 'Bắt tay làm', description: 'Đọc xong là có việc để thử ngay' },
]

const initialCategories: Category[] = [
  { id: 'van-hoc', name: 'Văn học' },
  { id: 'kinh-te', name: 'Kinh tế' },
  { id: 'cong-nghe', name: 'Công nghệ' },
  { id: 'ky-nang', name: 'Kỹ năng' },
  { id: 'lich-su', name: 'Lịch sử' },
  { id: 'tam-ly', name: 'Tâm lý' },
  { id: 'khoa-hoc', name: 'Khoa học' },
  { id: 'thieu-nhi', name: 'Thiếu nhi' },
]

/** Like `catalogue` and `books` below: with the hidden ones and without, replaced by what the server sends. */
export let allMoods = initialMoods
export let moods = initialMoods
export function setMoods(list: Mood[]) {
  allMoods = list
  moods = list.filter((mood) => !mood.hidden)
}

export let allCategories = initialCategories
export let categories = initialCategories
export function setCategories(list: Category[]) {
  allCategories = list
  categories = list.filter((category) => !category.hidden)
}

const ink = '#14162b'
const indigo = '#262b63'
const highlight = '#e3ff3b'
const white = '#ffffff'
const coral = '#ff7a59'
const lilac = '#c7cbff'
const pine = '#0f5c55'
const pink = '#f7c6d9'

const demoAuthor = 'BookWorld biên soạn'

const initial: Book[] = [
  {
    id: 'truyen-kieu',
    title: 'Truyện Kiều',
    author: 'Nguyễn Du',
    category: 'van-hoc',
    mood: 'ngam-doi',
    price: 98_000,
    stock: 12,
    cover: { background: coral, foreground: ink, layout: 'circle' },
    description:
      'Thúy Kiều bán mình chuộc cha, rồi trôi qua mười lăm năm lưu lạc. Hơn ba nghìn câu lục bát kể chuyện một người giữ lòng mình giữa những cuộc mua bán. Đọc thành tiếng vài câu mỗi tối là cách dễ nhất để bước vào.',
  },
  {
    id: 'so-do',
    title: 'Số đỏ',
    author: 'Vũ Trọng Phụng',
    category: 'van-hoc',
    mood: 'cuoi-cho-nhe',
    price: 89_000,
    stock: 8,
    cover: { background: highlight, foreground: ink, layout: 'title' },
    description:
      'Xuân Tóc Đỏ đi từ sân quần vợt lên thẳng xã hội thượng lưu, chủ yếu nhờ may mắn và sự háo danh của người khác. Tiểu thuyết trào phúng về một Hà Nội đua nhau làm người văn minh, đến nay đọc vẫn thấy quen.',
  },
  {
    id: 'chi-pheo',
    title: 'Chí Phèo',
    author: 'Nam Cao',
    category: 'van-hoc',
    mood: 'ngam-doi',
    price: 65_000,
    stock: 10,
    cover: { background: ink, foreground: coral, layout: 'title' },
    description:
      'Một anh canh điền hiền lành ra tù thành kẻ rạch mặt ăn vạ của làng Vũ Đại. Rồi một bát cháo hành làm anh nhớ ra mình từng muốn sống khác. Truyện ngắn, nhưng câu hỏi ở cuối truyện theo người đọc rất lâu.',
  },
  {
    id: 'tat-den',
    title: 'Tắt đèn',
    author: 'Ngô Tất Tố',
    category: 'van-hoc',
    mood: 'ngam-doi',
    price: 72_000,
    stock: 0,
    cover: { background: indigo, foreground: white, layout: 'band' },
    description:
      'Mùa sưu thuế, chị Dậu chạy vạy từng đồng để cứu chồng, đến mức phải bán con và bán chó. Cuốn sách mỏng ghi lại sức ép đè lên một gia đình nông dân, và khoảnh khắc người đàn bà ấy quyết định chống lại.',
  },
  {
    id: 'gio-dau-mua',
    title: 'Gió đầu mùa',
    author: 'Thạch Lam',
    category: 'van-hoc',
    mood: 'cham-lai',
    price: 68_000,
    stock: 7,
    cover: { background: lilac, foreground: ink, layout: 'lines' },
    description:
      'Tập truyện ngắn đầu tay của Thạch Lam, viết về những xao động rất nhỏ: một chiếc áo bông cho bạn, một cơn gió lạnh vừa về. Ít biến cố, nhiều dư âm. Hợp để đọc từng truyện một rồi gấp sách lại.',
  },
  {
    id: 'ha-noi-bam-sau-pho-phuong',
    title: 'Hà Nội băm sáu phố phường',
    author: 'Thạch Lam',
    category: 'van-hoc',
    mood: 'cham-lai',
    price: 79_000,
    stock: 5,
    cover: { background: pine, foreground: highlight, layout: 'lines' },
    description:
      'Những bài viết ngắn về hàng quán, biển hiệu và quà rong của Hà Nội cũ. Thạch Lam tả một gánh cốm hay bát bún bằng sự nâng niu của người biết mình đang giữ lại thứ sắp mất. Đọc xong dễ thấy đói.',
  },
  {
    id: 'giong-to',
    title: 'Giông tố',
    author: 'Vũ Trọng Phụng',
    category: 'van-hoc',
    mood: 'ngam-doi',
    price: 99_000,
    stock: 6,
    cover: { background: ink, foreground: lilac, layout: 'band' },
    description:
      'Bắt đầu từ một tội ác trên đường quê, câu chuyện mở rộng thành bức tranh về tiền bạc và quyền lực thời thuộc địa. Nghị Hách là một trong những nhân vật phản diện đáng nhớ của văn học Việt Nam trước năm 1945.',
  },
  {
    id: 'luc-van-tien',
    title: 'Lục Vân Tiên',
    author: 'Nguyễn Đình Chiểu',
    category: 'van-hoc',
    mood: 'cham-lai',
    price: 75_000,
    stock: 9,
    cover: { background: white, foreground: pine, layout: 'circle' },
    description:
      'Truyện thơ Nôm về chàng trai cứu người giữa đường rồi trải đủ mù lòa, phản bội và ly tán. Lời thơ mộc mạc, gần với lời kể miền Nam, viết cho người nghe hơn là người đọc. Hãy thử đọc to lên.',
  },
  {
    id: 'tien-di-dau-het',
    title: 'Tiền đi đâu hết',
    author: demoAuthor,
    category: 'kinh-te',
    mood: 'bat-tay-lam',
    price: 129_000,
    stock: 10,
    fictional: true,
    cover: { background: highlight, foreground: indigo, layout: 'band' },
    description:
      'Ba mươi ngày ghi lại từng khoản chi, mỗi ngày một trang và một câu hỏi. Sách không khuyên bạn bỏ cà phê, chỉ giúp bạn thấy tiền của mình đang đi theo thói quen nào. Cuối tháng, bạn tự viết quy tắc cho riêng mình.',
  },
  {
    id: 'quan-nho-co-lai',
    title: 'Quán nhỏ có lãi',
    author: demoAuthor,
    category: 'kinh-te',
    mood: 'bat-tay-lam',
    price: 149_000,
    stock: 4,
    fictional: true,
    cover: { background: pink, foreground: ink, layout: 'circle' },
    description:
      'Từ tiền thuê mặt bằng đến giá một ly nước, sách đi qua những phép tính mà chủ quán mới thường bỏ quên. Mỗi chương kết thúc bằng một bảng trống để bạn điền số liệu của chính quán mình, trước khi ký hợp đồng thuê.',
  },
  {
    id: 'kinh-te-hoc-o-cho',
    title: 'Kinh tế học ở chợ',
    author: demoAuthor,
    category: 'kinh-te',
    mood: 'cuoi-cho-nhe',
    price: 135_000,
    stock: 8,
    fictional: true,
    cover: { background: coral, foreground: ink, layout: 'band' },
    description:
      'Vì sao rau cuối buổi rẻ hơn, còn hàng xôi ngon lại không tăng giá? Mỗi chương là một buổi sáng đi chợ và một khái niệm kinh tế, giải thích bằng lời của người bán. Không có đồ thị, có khá nhiều chuyện mặc cả.',
  },
  {
    id: 'lap-trinh-tu-con-so-khong',
    title: 'Lập trình từ con số không',
    author: demoAuthor,
    category: 'cong-nghe',
    mood: 'bat-tay-lam',
    price: 189_000,
    stock: 10,
    fictional: true,
    cover: { background: indigo, foreground: highlight, layout: 'title' },
    description:
      'Dành cho người chưa từng viết dòng mã nào. Mười hai bài nhỏ, mỗi bài làm ra một thứ dùng được: đồng hồ đếm ngược, sổ chi tiêu, trò đoán số. Bạn học khái niệm mới đúng lúc cần đến nó, không sớm hơn.',
  },
  {
    id: 'may-tinh-nghi-gi',
    title: 'Máy tính nghĩ gì',
    author: demoAuthor,
    category: 'cong-nghe',
    mood: 'cuoi-cho-nhe',
    price: 159_000,
    stock: 1,
    fictional: true,
    cover: { background: lilac, foreground: indigo, layout: 'circle' },
    description:
      'Máy tính không nghĩ, nhưng rất giỏi làm ta tưởng thế. Sách kể vì sao máy đoán được bạn định gõ gì, thua ở những việc trẻ con làm dễ dàng, và hay sai theo những cách buồn cười. Không cần biết toán để đọc.',
  },
  {
    id: 'du-lieu-biet-ke-chuyen',
    title: 'Dữ liệu biết kể chuyện',
    author: demoAuthor,
    category: 'cong-nghe',
    mood: 'bat-tay-lam',
    price: 219_000,
    stock: 6,
    fictional: true,
    cover: { background: white, foreground: indigo, layout: 'lines' },
    description:
      'Cách biến một bảng số khô khan thành điều người khác hiểu trong mười giây. Sách bắt đầu từ câu hỏi, rồi mới đến biểu đồ, và chỉ ra những kiểu trình bày dễ gây hiểu lầm. Kèm hai mươi bài tập sửa biểu đồ.',
  },
  {
    id: 'mot-viec-moi-sang',
    title: 'Một việc mỗi sáng',
    author: demoAuthor,
    category: 'ky-nang',
    mood: 'cham-lai',
    price: 95_000,
    stock: 12,
    fictional: true,
    cover: { background: pink, foreground: indigo, layout: 'lines' },
    description:
      'Không dậy lúc năm giờ, không danh sách hai mươi thói quen. Mỗi sáng chọn một việc đáng làm, làm xong rồi mới mở điện thoại. Sách gồm năm mươi hai gợi ý ngắn, vừa đủ cho một năm đi chậm mà không đứng yên.',
  },
  {
    id: 'noi-it-hon',
    title: 'Nói ít hơn',
    author: demoAuthor,
    category: 'ky-nang',
    mood: 'cham-lai',
    price: 109_000,
    stock: 9,
    fictional: true,
    cover: { background: pine, foreground: white, layout: 'title' },
    description:
      'Một cuốn sách mỏng về khoảng lặng trong trò chuyện: khi nào nên hỏi thêm, khi nào nên chờ, và làm sao từ chối mà không giải thích dài dòng. Mỗi phần có một tình huống ở nhà hoặc chỗ làm để bạn thử ngay trong ngày.',
  },
  {
    id: 'viet-nam-su-luoc',
    title: 'Việt Nam sử lược',
    author: 'Trần Trọng Kim',
    category: 'lich-su',
    mood: 'ngam-doi',
    price: 165_000,
    stock: 6,
    cover: { background: coral, foreground: indigo, layout: 'band' },
    description:
      'Bộ sử viết bằng chữ quốc ngữ, kể từ họ Hồng Bàng đến đầu thế kỷ hai mươi bằng giọng văn gọn và sáng. Sách ra đời hơn một trăm năm trước, nên đọc nó cũng là đọc cách một thời nhìn lại quá khứ của mình.',
  },
  {
    id: 'viet-nam-phong-tuc',
    title: 'Việt Nam phong tục',
    author: 'Phan Kế Bính',
    category: 'lich-su',
    mood: 'cham-lai',
    price: 145_000,
    stock: 4,
    cover: { background: pine, foreground: pink, layout: 'circle' },
    description:
      'Giỗ tết, cưới xin, hội làng, việc họ: Phan Kế Bính ghi lại từng nếp sống của người Việt đầu thế kỷ hai mươi, rồi thẳng thắn bàn điều nào nên giữ, điều nào nên bỏ. Mở trang nào cũng đọc được.',
  },
  {
    id: 'nghe-con-gian-noi-gi',
    title: 'Nghe cơn giận nói gì',
    author: demoAuthor,
    category: 'tam-ly',
    mood: 'bat-tay-lam',
    price: 119_000,
    stock: 8,
    fictional: true,
    cover: { background: coral, foreground: ink, layout: 'lines' },
    description:
      'Cơn giận thường đến để báo một điều đang bị bỏ qua. Sách chỉ cách nhận ra nó từ lúc vai bắt đầu cứng lại, gọi tên điều mình cần, rồi nói ra mà không làm ai bị thương. Cuối mỗi chương có một bài tập năm phút.',
  },
  {
    id: 'buon-thi-cu-buon',
    title: 'Buồn thì cứ buồn',
    author: demoAuthor,
    category: 'tam-ly',
    mood: 'cham-lai',
    price: 99_000,
    stock: 10,
    fictional: true,
    cover: { background: lilac, foreground: ink, layout: 'circle' },
    description:
      'Không phải nỗi buồn nào cũng cần sửa ngay. Hai mươi bốn bài ngắn về những ngày không muốn nói chuyện với ai, cách ở cạnh một người đang buồn, và lúc nào nên tìm người có chuyên môn giúp mình.',
  },
  {
    id: 'phong-thi-nghiem-canh-bep-ga',
    title: 'Phòng thí nghiệm cạnh bếp ga',
    author: demoAuthor,
    category: 'khoa-hoc',
    mood: 'bat-tay-lam',
    price: 139_000,
    stock: 7,
    fictional: true,
    cover: { background: highlight, foreground: pine, layout: 'lines' },
    description:
      'Vì sao trứng chín thì cứng còn khoai chín lại mềm? Hai mươi thí nghiệm làm bằng đồ có sẵn trong bếp, mỗi cái kèm một câu hỏi để đoán trước kết quả. Phần nhiều ăn được, vài cái thì tốt nhất chỉ nên ngửi.',
  },
  {
    id: 'ngua-co-xem-sao',
    title: 'Ngửa cổ xem sao',
    author: demoAuthor,
    category: 'khoa-hoc',
    mood: 'ngam-doi',
    price: 155_000,
    stock: 5,
    fictional: true,
    cover: { background: ink, foreground: highlight, layout: 'circle' },
    description:
      'Không cần kính thiên văn, chỉ cần một khoảng sân tối và mười lăm phút cho mắt quen dần. Sách đi theo bầu trời Việt Nam từng tháng, kể ánh sáng bạn đang nhìn đã lên đường từ bao giờ và vì sao nó đến muộn.',
  },
  {
    id: 'coc-go-cua-nha-troi',
    title: 'Cóc gõ cửa nhà trời',
    author: demoAuthor,
    category: 'thieu-nhi',
    mood: 'cuoi-cho-nhe',
    price: 59_000,
    stock: 12,
    fictional: true,
    cover: { background: pine, foreground: highlight, layout: 'circle' },
    description:
      'Trời quên mưa đã ba năm, thế là Cóc lên đường đi hỏi cho ra lẽ, dọc đường rủ thêm mấy người bạn cũng khát như mình. Chuyện cổ quen thuộc được kể lại bằng những câu ngắn, có chỗ để bé làm tiếng trống.',
  },
  {
    id: 'meo-mun-so-bong-minh',
    title: 'Mèo Mun sợ bóng mình',
    author: demoAuthor,
    category: 'thieu-nhi',
    mood: 'cuoi-cho-nhe',
    price: 55_000,
    stock: 9,
    fictional: true,
    cover: { background: pink, foreground: ink, layout: 'title' },
    description:
      'Mèo Mun không sợ chó, không sợ mưa, chỉ sợ cái con đen sì cứ chạy theo mình mỗi tối. Một câu chuyện nhỏ về nỗi sợ, một cái đèn pin và trò làm hình bằng tay mà cả nhà chơi được trước giờ ngủ.',
  },
]

/** Every known book, with those no longer on sale. */
export let catalogue = initial
/** The books on sale. Components read them through `useCatalogue`, to be drawn again after a change. */
export let books = initial

/** The site starts with the list above; the server's list replaces it. */
export function setCatalogue(list: Book[]) {
  catalogue = list
  books = list.filter((book) => !book.hidden)
}
export const resetCatalogue = () => setCatalogue(initial)
/** Position in the list above; books added later come after it. */
export const initialPosition = (id: string) => {
  const index = initial.findIndex((book) => book.id === id)
  return index === -1 ? initial.length : index
}

export const findBook = (id: string | undefined) => catalogue.find((book) => book.id === id)
export const findMood = (id: MoodId) => allMoods.find((mood) => mood.id === id)!
export const findCategory = (id: CategoryId) => allCategories.find((category) => category.id === id)!
