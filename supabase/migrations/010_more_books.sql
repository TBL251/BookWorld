-- Eight more books, so that every category has some. Same content as src/data/books.ts; a test keeps them equal.
insert into public.books (id, title, author, category, mood, price, stock, cover, fictional, description) values
  ('viet-nam-su-luoc', 'Việt Nam sử lược', 'Trần Trọng Kim', 'lich-su', 'ngam-doi', 165000, 6, '{"background":"#ff7a59","foreground":"#262b63","layout":"band"}', false,
    'Bộ sử viết bằng chữ quốc ngữ, kể từ họ Hồng Bàng đến đầu thế kỷ hai mươi bằng giọng văn gọn và sáng. Sách ra đời hơn một trăm năm trước, nên đọc nó cũng là đọc cách một thời nhìn lại quá khứ của mình.'),
  ('viet-nam-phong-tuc', 'Việt Nam phong tục', 'Phan Kế Bính', 'lich-su', 'cham-lai', 145000, 4, '{"background":"#0f5c55","foreground":"#f7c6d9","layout":"circle"}', false,
    'Giỗ tết, cưới xin, hội làng, việc họ: Phan Kế Bính ghi lại từng nếp sống của người Việt đầu thế kỷ hai mươi, rồi thẳng thắn bàn điều nào nên giữ, điều nào nên bỏ. Mở trang nào cũng đọc được.'),
  ('nghe-con-gian-noi-gi', 'Nghe cơn giận nói gì', 'BookWorld biên soạn', 'tam-ly', 'bat-tay-lam', 119000, 8, '{"background":"#ff7a59","foreground":"#14162b","layout":"lines"}', true,
    'Cơn giận thường đến để báo một điều đang bị bỏ qua. Sách chỉ cách nhận ra nó từ lúc vai bắt đầu cứng lại, gọi tên điều mình cần, rồi nói ra mà không làm ai bị thương. Cuối mỗi chương có một bài tập năm phút.'),
  ('buon-thi-cu-buon', 'Buồn thì cứ buồn', 'BookWorld biên soạn', 'tam-ly', 'cham-lai', 99000, 10, '{"background":"#c7cbff","foreground":"#14162b","layout":"circle"}', true,
    'Không phải nỗi buồn nào cũng cần sửa ngay. Hai mươi bốn bài ngắn về những ngày không muốn nói chuyện với ai, cách ở cạnh một người đang buồn, và lúc nào nên tìm người có chuyên môn giúp mình.'),
  ('phong-thi-nghiem-canh-bep-ga', 'Phòng thí nghiệm cạnh bếp ga', 'BookWorld biên soạn', 'khoa-hoc', 'bat-tay-lam', 139000, 7, '{"background":"#e3ff3b","foreground":"#0f5c55","layout":"lines"}', true,
    'Vì sao trứng chín thì cứng còn khoai chín lại mềm? Hai mươi thí nghiệm làm bằng đồ có sẵn trong bếp, mỗi cái kèm một câu hỏi để đoán trước kết quả. Phần nhiều ăn được, vài cái thì tốt nhất chỉ nên ngửi.'),
  ('ngua-co-xem-sao', 'Ngửa cổ xem sao', 'BookWorld biên soạn', 'khoa-hoc', 'ngam-doi', 155000, 5, '{"background":"#14162b","foreground":"#e3ff3b","layout":"circle"}', true,
    'Không cần kính thiên văn, chỉ cần một khoảng sân tối và mười lăm phút cho mắt quen dần. Sách đi theo bầu trời Việt Nam từng tháng, kể ánh sáng bạn đang nhìn đã lên đường từ bao giờ và vì sao nó đến muộn.'),
  ('coc-go-cua-nha-troi', 'Cóc gõ cửa nhà trời', 'BookWorld biên soạn', 'thieu-nhi', 'cuoi-cho-nhe', 59000, 12, '{"background":"#0f5c55","foreground":"#e3ff3b","layout":"circle"}', true,
    'Trời quên mưa đã ba năm, thế là Cóc lên đường đi hỏi cho ra lẽ, dọc đường rủ thêm mấy người bạn cũng khát như mình. Chuyện cổ quen thuộc được kể lại bằng những câu ngắn, có chỗ để bé làm tiếng trống.'),
  ('meo-mun-so-bong-minh', 'Mèo Mun sợ bóng mình', 'BookWorld biên soạn', 'thieu-nhi', 'cuoi-cho-nhe', 55000, 9, '{"background":"#f7c6d9","foreground":"#14162b","layout":"title"}', true,
    'Mèo Mun không sợ chó, không sợ mưa, chỉ sợ cái con đen sì cứ chạy theo mình mỗi tối. Một câu chuyện nhỏ về nỗi sợ, một cái đèn pin và trò làm hình bằng tay mà cả nhà chơi được trước giờ ngủ.')
-- A book that an admin has already added under the same id stays as it is.
on conflict (id) do nothing;
