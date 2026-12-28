# BookWorld

Website tiếng Việt giúp người đọc tìm sách theo tâm trạng, xem chi tiết và đặt mua **mô phỏng**. Không bán hàng thật, không giao hàng, không thu tiền.

React 19, TypeScript, Vite, Tailwind CSS 4, GSAP và Lenis. Kế hoạch và quyết định thiết kế nằm trong [docs](docs/BOOKWORLD_OPUS_PLAN.v1.md).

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
| `npm run test:e2e` | Test trình duyệt trên bản build, cần chạy `npm run build` trước và có Google Chrome |
| `npm run preview` | Xem bản build |

## Chạy bằng Docker ở local

```powershell
docker build -t bookworld:local .
```

```powershell
docker run --rm -p 127.0.0.1:18090:80 bookworld:local
```

Mở `http://127.0.0.1:18090`.

## Phát hành trên máy Windows này

Trạng thái: **đang chạy** tại https://techcommerce.id.vn từ ngày 28/12/2026. Các bước chuẩn bị bên dưới đã làm xong trên máy này.

Mỗi lần push vào `main`, GitHub build image rồi đẩy lên GHCR. `deploy.ps1` trên máy này tự kéo image về, nên không cần mở cổng hay cho GitHub truy cập máy.

### Chuẩn bị một lần

1. Domain `techcommerce.id.vn` phân giải được và do Cloudflare quản lý.
2. Tạo tunnel riêng cho BookWorld trong Cloudflare, hostname `techcommerce.id.vn` trỏ tới `http://bookworld-web:80`. Không dùng chung tunnel của TechCommerce (`techcommerce.store`).
3. Tạo thư mục `E:\BookWorld-deploy`, chép `docker-compose.yml` và `scripts\deploy.ps1` vào đó.
4. Tạo `E:\BookWorld-deploy\.env`:

   ```text
   IMAGE_NAME=ghcr.io/tbl251/bookworld
   IMAGE_TAG=
   APP_PORT=18090
   COMPOSE_PROFILES=public
   ```

5. Tạo `E:\BookWorld-deploy\tunnel.env` có một dòng `TUNNEL_TOKEN=...`. Không commit và không gửi token cho ai.
6. Nếu image để private, chạy `docker login ghcr.io` bằng token chỉ có quyền `read:packages`.
7. Tạo tác vụ Task Scheduler tên `BookWorld deploy` chạy `deploy.ps1` mỗi 5 phút khi đã đăng nhập Windows.

Khi `docker-compose.yml` hoặc `deploy.ps1` thay đổi trong repo, chép lại vào thư mục deploy.

### Vận hành

Cập nhật ngay, không chờ 5 phút:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File E:\BookWorld-deploy\deploy.ps1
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

- Giỏ hàng, tồn kho và đơn chỉ lưu trong trình duyệt của từng người. Hai tab ghi đúng cùng một lúc vẫn có thể đè nhau.
- Website ngừng khi máy tắt, ngủ, mất mạng hoặc Docker Desktop chưa chạy.
- Toàn site đặt `noindex` để không xuất hiện trên công cụ tìm kiếm.
