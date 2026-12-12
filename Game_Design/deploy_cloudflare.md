# Đưa Water Emblem lên web bằng Cloudflare Pages (PLAN mục 9)

Gói miễn phí, nối thẳng với repo GitHub riêng tư; trang để công khai. Mỗi lần đẩy code lên `main`, Cloudflare tự dựng lại và đưa bản mới lên. Menu dưới đây ghi theo tài liệu chính thức của Cloudflare, đọc ngày 2026-12-12. Nếu giao diện đổi tên nút, tìm theo ý nghĩa tương tự.

## Phần 1. Kiểm tra dự án Pages đã có

Tài khoản Cloudflare của chủ dự án đã có sẵn dự án Pages tên `water-emblem` (chủ dự án xác nhận ngày 2026-12-12). Không cần tạo mới, chỉ cần kiểm tra:

1. Đăng nhập dashboard, vào **Workers & Pages**, mở dự án `water-emblem`.
2. Xem tab **Deployments**: bản mới nhất có trạng thái thành công không, dựng từ nhánh nào, commit nào. Địa chỉ thật của trang (dạng `....pages.dev`) hiện ở đầu trang dự án; Cloudflare có thể thêm đuôi vào tên nên hãy lấy đúng địa chỉ hiện ở đó.
3. Vào **Settings** > **Build** (hoặc **Builds & deployments**), so với cấu hình repo cần hiện nay:
   - **Production branch**: `main`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `Water-Emblem`
   - Phiên bản Node lấy từ file `Water-Emblem/.node-version` (Node 20); không cần biến môi trường.
4. Nếu dự án chưa nối GitHub (chỉ là bản tải lên tay) thì nó sẽ không tự dựng lại khi `main` đổi. Khi đó nên tạo dự án mới theo cách dưới đây, rồi xoá dự án cũ khi bản mới chạy được.
5. Sửa xong cấu hình, vào **Deployments**, chọn bản mới nhất và bấm **Retry deployment** để dựng lại với `main` hiện tại.

Cách tạo dự án mới (chỉ khi cần): **Workers & Pages** > **Create application** > sang Pages (**Get started** hoặc **Continue to Pages**) > **Import an existing Git repository** > **GitHub** > chọn repo `Water_Emblem` (cho phép **Only select repositories**) > **Begin setup**, điền như bước 3, rồi **Save and Deploy**.

## Trang để công khai

Chủ dự án quyết định ngày 2026-12-12: trang `....pages.dev` để công khai, không bật Cloudflare Access. Ai có địa chỉ đều mở được. Muốn khoá sau này thì xem hai nguồn về Access ở dưới.

## Nguồn

- Tạo dự án Pages từ Git: https://developers.cloudflare.com/pages/get-started/git-integration/
- (Nếu sau này muốn khoá) Khoá bản preview bằng Access: https://developers.cloudflare.com/pages/configuration/preview-deployments/
- (Nếu sau này muốn khoá) Khoá địa chỉ `*.pages.dev`: https://developers.cloudflare.com/pages/platform/known-issues/
- Rule Emails trong Access policy: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- One-time PIN: https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
