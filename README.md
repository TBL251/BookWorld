# BookWorld

Website tiếng Việt giúp người đọc tìm sách theo tâm trạng, xem chi tiết và đặt mua **mô phỏng**. Không bán hàng thật, không giao hàng, không thu tiền.

React 19, TypeScript, Vite, Tailwind CSS 4, GSAP và Lenis. Kế hoạch và quyết định thiết kế nằm trong [docs/BOOKWORLD_PLAN.md](docs/BOOKWORLD_PLAN.md).

## Phát triển

Cần Node 26.

```powershell
npm ci
npm run dev
```

| Lệnh | Việc |
| :--- | :--- |
| `npm run lint` | Kiểm tra mã |
| `npm test` | Unit test cho giá, tồn kho, tìm kiếm, lưu trữ |
| `npm run build` | Kiểm tra kiểu và build vào `dist` |
| `npm run test:e2e` | Test trình duyệt trên bản build, cần chạy `npm run build` trước và có Google Chrome. Nếu có `.env.local` thì đặt `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` rỗng khi build; test từ chối chạy trên bản nối cơ sở dữ liệu thật |
| `sh docker/check.sh` | Chạy thử nginx với bản build và kiểm mã trả về, thời hạn cache của từng loại đường dẫn; cần `npm run build` trước và có Docker. Trên Windows chạy bằng Git Bash |
| `npm run preview` | Xem bản build |

## Tài khoản thật và kho chung (Supabase)

Có hai cách chạy, chọn lúc build:

- **Không có biến môi trường:** dữ liệu nằm trong trình duyệt, dùng tài khoản demo. Test ở trên chạy theo cách này.
- **Có `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY`:** đăng ký, đăng nhập, giỏ, đơn, điểm và tồn kho nằm trên Supabase.

Cấu hình project thật: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md). Thử ở máy này, cần Docker:

| Lệnh | Việc |
| :--- | :--- |
| `npm run supabase:dev` | Tạo mới một Supabase thu nhỏ; xem email và mã OTP tại `http://localhost:14324` |
| `npm run test:db` | Test phân quyền, giá, tồn kho qua API |
| `npm run test:e2e:supabase` | Test trình duyệt; tắt `npm run preview` trước khi chạy |
| `npm run demo:local` | Mở cả cửa hàng trên máy với dữ liệu trình diễn, không cần mạng; xem [04-trinh-dien.md](docs/do-an/04-trinh-dien.md) |
| `docker compose -f supabase/dev/docker-compose.yml down -v` | Tắt và xóa bản thu nhỏ |

## Chạy bằng Docker ở local

```powershell
docker build -t bookworld:local .
```

```powershell
docker run --rm -p 127.0.0.1:18095:80 bookworld:local
```

Mở `http://127.0.0.1:18095`. (Cổng 18090 là của website đang chạy trên máy này.)

## Phát hành trên máy Windows này

Trạng thái: **đang chạy** tại https://techcommerce.id.vn từ ngày 28/12/2026. Các bước chuẩn bị bên dưới đã làm xong trên máy này.

Mỗi lần push code vào `main`, GitHub chạy test, đạt thì build image rồi đẩy lên GHCR. Push chỉ sửa tài liệu (`docs/` hoặc file `.md`) thì không tạo bản mới. `deploy.ps1` trên máy này tự kéo image về, nên không cần mở cổng hay cho GitHub truy cập máy.

### Chuẩn bị một lần

1. Domain `techcommerce.id.vn` phân giải được và do Cloudflare quản lý.
2. Tạo tunnel riêng cho BookWorld trong Cloudflare, hostname `techcommerce.id.vn` trỏ tới `http://bookworld-web:80`. Không dùng chung tunnel của TechCommerce (`techcommerce.store`).
3. Tạo thư mục `E:\BookWorld\deploy`, chép `docker-compose.yml` và `scripts\deploy.ps1` vào đó.
4. Tạo `E:\BookWorld\deploy\.env`:

   ```text
   IMAGE_NAME=ghcr.io/tbl251/bookworld
   IMAGE_TAG=
   APP_PORT=18090
   COMPOSE_PROFILES=public
   ```

5. Tạo `E:\BookWorld\deploy\tunnel.env` có một dòng `TUNNEL_TOKEN=...`. Không commit và không gửi token cho ai.
6. Nếu image để private, chạy `docker login ghcr.io` bằng token chỉ có quyền `read:packages`.
7. Tạo tác vụ Task Scheduler tên `BookWorld deploy` chạy `deploy.ps1` mỗi 5 phút khi đã đăng nhập Windows.

Khi `docker-compose.yml` hoặc `deploy.ps1` thay đổi trong repo, chép lại vào thư mục deploy. Trước khi chép `deploy.ps1`, chạy `scripts\deploy.check.ps1`: file này thử nó với Docker giả, không đụng website.

### Vận hành

Cập nhật ngay, không chờ 5 phút:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File E:\BookWorld\deploy\deploy.ps1
```

| Tình huống | Cách làm |
| :--- | :--- |
| Xem lịch sử deploy | Mở `deploy.log` |
| Bản mới bị lỗi | Script tự quay về bản cũ và ghi SHA lỗi vào `failed.txt` |
| Thử lại bản đã lỗi | Xóa `failed.txt` rồi chạy script |
| Tạm dừng cập nhật | Tạo file trống tên `PAUSE` |
| Lùi về bản cũ | Tạo `PAUSE`, sửa `IMAGE_TAG` trong `.env`, chạy `docker compose up -d --wait` trong thư mục deploy |

Máy này còn chạy TechCommerce. Không chạy `docker system prune` hay `docker image prune`, và không dùng cổng `18080`, `18081`.

## Giới hạn của bản demo

- Khi không dùng Supabase, giỏ hàng, tồn kho và đơn chỉ lưu trong trình duyệt của từng người.
- Khi dùng Supabase, kho là chung: một người có thể đặt hết sách. Cách thêm hàng nằm trong hướng dẫn Supabase.
- Website ngừng khi máy tắt, ngủ, mất mạng hoặc Docker Desktop chưa chạy.
- Toàn site đặt `noindex` để không xuất hiện trên công cụ tìm kiếm.
