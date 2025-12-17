# Tax Invoice Downloader - Playwright Automation

Tự động tải hóa đơn điện tử từ https://hoadondientu.gdt.gov.vn bằng Playwright + TypeScript.

## ✨ Tính Năng

- ✅ **Headed Mode**: Chạy browser hiển thị để login thủ công
- ✅ **Auto Pause**: Tự động dừng để user login, nhấn Enter để tiếp tục
- ✅ **Smart Pagination**: Tự động xử lý nhiều trang kết quả
- ✅ **PDF Generation**: Tạo PDF trực tiếp không cần print dialog
- ✅ **Retry Logic**: Tự động retry khi lỗi (tối đa 2 lần)
- ✅ **Duplicate Prevention**: Không tải trùng hóa đơn
- ✅ **Detailed Logging**: Log chi tiết từng bước với timestamp
- ✅ **Auto Naming**: Đặt tên file theo format chuẩn
- ✅ **Final Report**: Báo cáo tổng kết sau khi hoàn thành

## 📋 Yêu Cầu

- Node.js >= 18
- pnpm (hoặc npm/yarn)
- macOS/Linux/Windows

## 🚀 Cài Đặt

### 1. Clone hoặc tải project

```bash
cd DownloadTaxBill
```

### 2. Cài đặt dependencies

```bash
pnpm install
# hoặc
npm install
```

### 3. Cài đặt Playwright browsers

```bash
pnpm run install:browsers
# hoặc
npx playwright install chromium
```

## 📖 Sử Dụng

### Chạy với cấu hình mặc định

```bash
pnpm start
```

Cấu hình mặc định:

- Từ ngày: 01/12/2025
- Đến ngày: 17/12/2025
- Loại: Hóa đơn mua vào

### Chạy với tùy chỉnh

```bash
# Tùy chỉnh khoảng thời gian
FROM_DATE=15/11/2025 TO_DATE=15/12/2025 pnpm start

# Chọn loại hóa đơn (buy hoặc sell)
INVOICE_TYPE=sell pnpm start

# Kết hợp
FROM_DATE=01/11/2025 TO_DATE=30/11/2025 INVOICE_TYPE=buy pnpm start
```

## 🎯 Quy Trình Hoạt Động

1. **Khởi động**: Script mở browser và truy cập trang tra cứu
2. **Login**: Nếu chưa login, script sẽ dừng và yêu cầu bạn login thủ công
3. **Nhấn Enter**: Sau khi login xong, nhấn Enter trong terminal để tiếp tục
4. **Tìm kiếm**: Script tự động điền ngày và tìm kiếm
5. **Xử lý**: Duyệt qua từng hóa đơn, click và tải PDF
6. **Phân trang**: Tự động chuyển trang nếu có nhiều trang
7. **Báo cáo**: In ra tổng kết và danh sách file đã tải

## 📁 Cấu Trúc File Output

```
HoaDon/
└── 2025-12/
    ├── 2025-12-17_C25TOA_43814_1200701283.pdf
    ├── 2025-12-17_C25TYY_35996_0317612876.pdf
    └── 2025-12-17_C25TTP_20400_1200510176.pdf
```

**Format tên file**: `<NgayLap>_<KyHieuHoaDon>_<SoHoaDon>_<MSTNguoiBan>.pdf`

## 🔧 Cấu Hình

### Environment Variables

| Biến           | Mô tả         | Mặc định   | Format     |
| -------------- | ------------- | ---------- | ---------- |
| `FROM_DATE`    | Ngày bắt đầu  | 01/12/2025 | dd/mm/yyyy |
| `TO_DATE`      | Ngày kết thúc | 17/12/2025 | dd/mm/yyyy |
| `INVOICE_TYPE` | Loại hóa đơn  | buy        | buy / sell |

### Chỉnh sửa trong code

Mở file `download-invoices.ts` và sửa phần config:

```typescript
const config: Config = {
  fromDate: "01/12/2025",
  toDate: "17/12/2025",
  invoiceType: "buy",
  outputDir: "./HoaDon",
};
```

## 📊 Log Output Mẫu

```
[22:20:15] 📝 Starting invoice download automation...
[22:20:15] 📝 Date range: 01/12/2025 - 17/12/2025
[22:20:15] 📝 Invoice type: Mua vào
[22:20:16] 📝 Navigating to https://hoadondientu.gdt.gov.vn/tra-cuu/tra-cuu-hoa-don...
[22:20:18] ⚠️  Login required!
================================================================================
⚠️  PLEASE LOGIN MANUALLY IN THE BROWSER WINDOW
================================================================================

Press Enter after you have logged in to continue...
[22:21:05] ✅ Login verified, continuing...
[22:21:05] 📝 Setting up search parameters...
[22:21:06] 📝 Selected tab: Tra cứu hóa đơn điện tử mua vào
[22:21:07] 📝 Set from date: 01/12/2025
[22:21:07] 📝 Set to date: 17/12/2025
[22:21:08] 📝 Clicked search button, waiting for results...
[22:21:10] ✅ Found 25 invoices
[22:21:10] 📝 Processing page 1...
[22:21:11] 📝 Found 15 rows on page 1
[22:21:11] 📝 Page 1, Row 1: Processing C25TOA-43814 (MST: 1200701283)
[22:21:15] ✅ Saved: ./HoaDon/2025-12/2025-12-17_C25TOA_43814_1200701283.pdf
...
[22:25:30] ✅ DOWNLOAD COMPLETE
================================================================================
Total invoices found: 25
Total invoices processed: 25
Total PDFs saved: 25

Saved files:
  1. ./HoaDon/2025-12/2025-12-17_C25TOA_43814_1200701283.pdf
  2. ./HoaDon/2025-12/2025-12-17_C25TYY_35996_0317612876.pdf
  ...
✅ All invoices downloaded successfully!
```

## 🐛 Xử Lý Sự Cố

### Script không tìm thấy nút "In hóa đơn"

- Đảm bảo đã click chọn row trước
- Kiểm tra selector trong code có đúng không
- Tăng timeout nếu trang load chậm

### PDF bị lỗi hoặc trống

- Kiểm tra trang hóa đơn có load đầy đủ không
- Tăng `waitForTimeout` trước khi generate PDF
- Thử chỉnh `preferCSSPageSize` hoặc margin

### Bị duplicate downloads

- Script tự động track bằng `uniqueKey`
- Nếu vẫn bị, xóa thư mục `HoaDon` và chạy lại

### Login timeout

- Đảm bảo login trong vòng vài phút
- Nếu timeout, restart script và login nhanh hơn

### Pagination không hoạt động

- Kiểm tra selector của nút "Next"
- Website có thể thay đổi cấu trúc HTML
- Cập nhật selector trong code

## 🔍 Debugging

### Chạy với slow motion

Sửa trong `download-invoices.ts`:

```typescript
const browser = await chromium.launch({
  headless: false,
  slowMo: 500, // Tăng lên để chạy chậm hơn
});
```

### Xem console log của browser

Thêm vào script:

```typescript
page.on("console", (msg) => console.log("Browser:", msg.text()));
```

### Chụp screenshot khi lỗi

Thêm vào catch block:

```typescript
await page.screenshot({ path: "error.png" });
```

## 📝 Cấu Trúc Code

```
download-invoices.ts
├── Types & Interfaces
│   ├── InvoiceData
│   └── Config
├── Configuration
├── Utility Functions
│   ├── waitForUserInput()
│   ├── log()
│   ├── convertDateFormat()
│   ├── ensureDir()
│   └── generateFilename()
├── Core Functions
│   ├── isLoggedIn()
│   ├── setupAndSearch()
│   ├── parseInvoiceFromRow()
│   ├── processInvoiceRow()
│   ├── processCurrentPage()
│   └── processAllPages()
├── Reporting
│   └── printReport()
└── Main Execution
    └── main()
```

## 🛠️ Tùy Chỉnh Nâng Cao

### Thay đổi format tên file

Sửa hàm `generateFilename()`:

```typescript
function generateFilename(invoice: InvoiceData): string {
  // Custom format của bạn
  return `invoice_${invoice.number}.pdf`;
}
```

### Thêm filter hóa đơn

Thêm logic vào `processInvoiceRow()`:

```typescript
// Chỉ tải hóa đơn > 1 triệu
if (parseInt(invoice.amount) < 1000000) {
  return false;
}
```

### Export danh sách ra CSV

Thêm vào cuối `printReport()`:

```typescript
const csv = savedFiles.map((f) => f).join("\n");
fs.writeFileSync("invoices.csv", csv);
```

## 📄 License

MIT

## 🤝 Đóng Góp

Mọi đóng góp đều được chào đón! Tạo issue hoặc pull request.

## ⚠️ Lưu Ý

- Script này chỉ dùng cho mục đích hợp pháp
- Không chia sẻ thông tin đăng nhập
- Tuân thủ quy định của website
- Sử dụng có trách nhiệm

---

**Phát triển bởi**: Senior Automation Engineer  
**Công nghệ**: Playwright + TypeScript  
**Phiên bản**: 1.0.0
