# Download Tax Invoices

Tool tự động tải hóa đơn điện tử từ trang [hoadondientu.gdt.gov.vn](https://hoadondientu.gdt.gov.vn) sử dụng Playwright.

## Tính năng

- Tự động đăng nhập (hỗ trợ lưu trạng thái đăng nhập để không phải đăng nhập lại nhiều lần).
- Tùy chọn tải hóa đơn **Mua vào** hoặc **Bán ra**.
- Lọc theo khoảng thời gian tùy chỉnh.
- Tự động lưu file PDF hóa đơn được sắp xếp vào thư mục theo tháng.
- Xử lý phân trang và tải tất cả hóa đơn trong kết quả tìm kiếm.

## Cài đặt

Yêu cầu máy tính đã cài đặt [Node.js](https://nodejs.org/).

1. Clone project về máy.
2. Cài đặt các thư viện cần thiết:

```bash
npm install
# hoặc nếu dùng pnpm
pnpm install
```

3. Cài đặt trình duyệt cho Playwright (Chromium):

```bash
npx playwright install chromium
# hoặc chạy script đã cấu hình sẵn
npm run install:browsers
```

## Cách chạy (Run)

### Chạy

Sử dụng lệnh sau để chạy tool:

```bash
npm start
```

### Chạy với tùy chọn

Bạn có thể truyền tham số `mode` hoặc `headless`:

```bash
# Ví dụ: Tải hóa đơn bán ra
npx tsx download-invoices.ts --mode=ban-ra

# Ví dụ: Chạy ẩn (không hiện trình duyệt)
npx tsx download-invoices.ts --headless=true
```

## Hướng dẫn sử dụng chi tiết

1. Khi chạy tool lần đầu, trình duyệt sẽ mở ra trang đăng nhập.
2. Bạn cần **đăng nhập thủ công** vào tài khoản thuế của mình trên trình duyệt vừa mở.
3. Sau khi đăng nhập thành công, quay lại cửa sổ dòng lệnh (terminal), nhấn **Enter** nếu có yêu cầu.
4. Tool sẽ tự động chuyển đến trang tra cứu và thực hiện tìm kiếm ngay lập tức (với khoảng thời gian mặc định của trang web).
5. Sau khi xử lý xong (hoặc nếu muốn thay đổi điều kiện tìm kiếm), bạn có thể chỉnh sửa ngày tháng trên trình duyệt, sau đó nhấn **Enter** tại terminal để tool tìm kiếm và tải lại.
6. File PDF sẽ được lưu về thư mục `HoaDon`.

## Cấu trúc thư mục output

File hóa đơn sẽ được lưu theo cấu trúc:
`HoaDon/<YYYY-MM>/<YYYY-MM-DD>_<Ký hiệu>_<Số hóa đơn>_<MST bán>.pdf`
