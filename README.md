# plTestShop — Test Suite Độc Lập cho ShopOnline (shop-sdd)

Repo này chứa toàn bộ test tự động (UI + API) cho ứng dụng ShopOnline, tách
hoàn toàn khỏi repo phát triển
([`shop-sdd`](https://github.com/stevenNguyen9211/ShopOnline)). Repo dev chỉ
còn unit test tối thiểu chạy kèm build (xem
[constitution v3.0.0](../shop-sdd/.specify/memory/constitution.md) của repo
đó); mọi automation UI/API đầy đủ (happy path + error path, Page Object
Model, truy xuất FR) sống ở đây và chạy độc lập, không chặn deploy của repo
dev.

Repo này **không build hay khởi động app** — nó luôn nhắm test vào một URL
đã chạy sẵn: mặc định là bản production đã deploy (GitHub Pages), hoặc một
dev server bạn tự bật ở terminal khác nếu muốn.

## Cấu trúc

```text
pages/            Page Object Model — 1 file/trang, chứa locator + thao tác cấp thấp
tests/            Test spec theo user story (us1-login.spec.ts ... us10-order-detail.spec.ts)
tests/helpers/    Helper gọi thẳng Supabase REST API để seed/clear dữ liệu test
fixtures/         Re-export test/expect của Playwright (chỗ để thêm custom fixture sau này)
playwright.config.ts
```

Mỗi file test tương ứng một user story, và đã bao gồm cả bước kiểm tra ở
mức UI (click, điền form, xem kết quả trên trang) lẫn mức API (gọi thẳng
Edge Function bằng `fetch`, kiểm tra request header/response) khi story đó
có API liên quan — ví dụ `us8-cart-add-api.spec.ts`, `us9-orders-list.spec.ts`
đều có cả test UI và test gọi API trực tiếp trong cùng file.

## Cài đặt lần đầu

Yêu cầu Node.js >= 20.6 (dùng `--env-file`, không cần cài thêm `dotenv`).

```bash
npm ci
npx playwright install --with-deps chromium
```

## Biến môi trường

```bash
cp .env.example .env.local
```

Điền vào `.env.local` (xem chi tiết từng biến trong `.env.example`):

- `VITE_SUPABASE_URL` — URL project Supabase (NguyenProjectShop)
- `VITE_SUPABASE_ANON_KEY` — anon public key
- `SUPABASE_SERVICE_ROLE_KEY` — service role key, dùng để seed/clear dữ liệu
  test (cart_items, orders, order_items) bỏ qua RLS. **Không chia sẻ giá trị
  này ra ngoài.**
- `BASE_URL` (tuỳ chọn) — đổi target test, mặc định là bản production GitHub
  Pages đã khai báo trong `playwright.config.ts`.

Lấy 3 giá trị Supabase từ Supabase Dashboard của project `NguyenProjectShop`
(Project Settings → API), hoặc hỏi người giữ project.

## Chạy test

```bash
npm run test              # toàn bộ suite, nhắm vào BASE_URL (mặc định: production)
npm run test:headed       # chạy có hiển thị trình duyệt (debug)
npm run test:ui           # Playwright UI mode — chọn từng test, xem trace
npm run test:report       # mở lại HTML report của lần chạy gần nhất
```

Chạy một file/nhóm cụ thể:

```bash
npx playwright test tests/us1-login.spec.ts
npx playwright test tests/us9-orders-list.spec.ts tests/us10-order-detail.spec.ts
npx playwright test -g "ownership"   # lọc theo tên test
```

## Đổi target (production vs local dev server)

Mặc định `playwright.config.ts` nhắm vào bản production
(`https://stevennguyen9211.github.io/ShopOnline/`). Muốn chạy nhắm vào dev
server local của `shop-sdd` (ví dụ khi debug một thay đổi chưa deploy):

1. Ở terminal khác, chạy `npm run dev` trong repo `shop-sdd` (mặc định
   `http://localhost:5173`).
2. Thêm vào `.env.local` của repo này: `BASE_URL=http://localhost:5173`.
3. Chạy test bình thường (`npm run test`).

## Vì sao tách repo này khỏi shop-sdd

Trước đây toàn bộ E2E nằm chung trong `shop-sdd`, khiến vòng lặp "dev xong →
tự chạy full suite → chờ lâu" làm chậm tốc độ giao hàng. Quyết định
2026-07-04: chuyển toàn bộ E2E/API automation sang đây, để `shop-sdd` chỉ
cần unit test tối thiểu chạy kèm build (nhanh, luôn chạy trên CI); còn test
UI/API đầy đủ + manual test do người dùng tự quản lý ở repo này, không còn
là gate bắt buộc trước khi deploy `shop-sdd`.

## Ghi chú

- Test **KHÔNG** dùng tag `@ci` nữa (không còn khái niệm "chỉ chạy vài test
  trên CI") — toàn bộ suite chạy như nhau, tự quyết định lịch chạy (thủ
  công/CI riêng của repo này nếu bạn thiết lập sau này).
- Page Object Model dùng `data-testid` làm locator chính — hợp đồng này vẫn
  do `shop-sdd` duy trì (Nguyên tắc III trong constitution), đổi
  `data-testid` bên đó PHẢI cập nhật Page Object tương ứng ở đây trong cùng
  một thay đổi.
