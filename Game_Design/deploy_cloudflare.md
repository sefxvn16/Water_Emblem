# Đưa Water Emblem lên web bằng Cloudflare Pages (PLAN mục 9)

Gói miễn phí, nối thẳng với repo GitHub riêng tư. Mỗi lần đẩy code lên `main`, Cloudflare tự dựng lại và đưa bản mới lên. Menu dưới đây ghi theo tài liệu chính thức của Cloudflare, đọc ngày 2026-12-12. Nếu giao diện đổi tên nút, tìm theo ý nghĩa tương tự.

## Phần 1. Tạo trang web từ repo

1. Đăng ký tài khoản tại cloudflare.com bằng `<email của bạn>`, rồi đăng nhập dashboard.
2. Vào **Workers & Pages**, bấm **Create application**.
3. Ở cuối trang, bấm đường dẫn sang Cloudflare Pages (**Get started** hoặc **Continue to Pages**), chọn **Import an existing Git repository**.
4. Chọn **GitHub** và đăng nhập GitHub nếu được hỏi. GitHub sẽ hỏi cho Cloudflare đọc repo nào: chọn **Only select repositories**, chọn `Water_Emblem`.
5. Chọn repo `Water_Emblem`, bấm **Begin setup**.
6. Điền:
   - **Project name**: tên tuỳ ý, ví dụ `water-emblem`. Đây sẽ là địa chỉ `water-emblem.pages.dev`.
   - **Production branch**: `main`
   - **Framework preset**: `Vite` (hoặc để trống)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory (advanced)** > **Path**: `Water-Emblem`
   - Không cần thêm biến môi trường. Phiên bản Node lấy từ file `Water-Emblem/.node-version` (Node 20).
7. Bấm **Save and Deploy**. Lần dựng đầu mất vài phút; xong sẽ có địa chỉ `<tên dự án>.pages.dev`.

Lưu ý: trang chỉ có các phần đã gộp vào `main`. Trang quản trị và công cụ nhập màn chỉ hiện sau khi các nhánh đó được gộp.

## Phần 2. Chỉ cho email của bạn vào (Cloudflare Access)

Mặc định ai có địa chỉ cũng mở được. Cloudflare Access thêm một màn hình đăng nhập do Cloudflare quản lý trước khi vào trang.

1. Vào **Workers & Pages**, chọn dự án vừa tạo.
2. Vào **Settings** > **General**, bấm **Enable access policy**. Bước này mới chỉ khoá các bản xem trước (preview), chưa khoá địa chỉ chính `*.pages.dev`.
3. Lần đầu dùng Access, Cloudflare có thể bắt bật **Zero Trust**: đặt một tên nhóm (team name) bất kỳ và chọn gói **Free**. Nếu Cloudflare đòi thẻ thanh toán ở bước này thì dừng lại và báo mình. Mình chưa kiểm được điều này trong tài liệu.
4. Khoá cả địa chỉ chính:
   1. Quay lại dự án, ở chỗ Access policy vừa tạo bấm **Manage**.
   2. Trong **Access** > **Applications**, chọn dự án, bấm **Configure**.
   3. Ở **Public hostname**, ô **Subdomain**, xoá dấu `*` rồi bấm **Save**.
   4. Quay lại dự án, vào **Settings** > **General**, bấm **Enable access policy** lần nữa.
   5. Kiểm lại: phải có hai Access policy, một cho địa chỉ `*.pages.dev` và một cho các bản preview.
5. Chỉ cho email của bạn: vào **Zero Trust** > **Access controls** > **Applications**. Với từng application của dự án (cả hai cái), mở policy và kiểm:
   - **Action**: `Allow`
   - Rule **Include**, selector **Emails**, giá trị `<email của bạn>`
   - Xoá mọi rule Include khác, nếu có. Ví dụ: cho mọi thành viên tài khoản, hoặc cho cả một tên miền email.
6. Cách đăng nhập: mặc định Cloudflare dùng đăng nhập tài khoản Cloudflare. Muốn nhận mã qua email thì vào **Zero Trust** > **Integrations** > **Identity providers**, bấm **Add new identity provider**, chọn **One-time PIN**.
7. Thử: mở `<tên dự án>.pages.dev` trong cửa sổ ẩn danh. Phải thấy màn hình đăng nhập Cloudflare; chỉ `<email của bạn>` vào được.

Nếu sau này gắn tên miền riêng, cần tạo thêm một application cho tên miền đó trong **Zero Trust** > **Access controls** > **Applications**. Nếu không tạo, màn hình đăng nhập vẫn hiện nhưng không đăng nhập được.

## Nguồn

- Tạo dự án Pages từ Git: https://developers.cloudflare.com/pages/get-started/git-integration/
- Khoá bản preview bằng Access: https://developers.cloudflare.com/pages/configuration/preview-deployments/
- Khoá địa chỉ `*.pages.dev`: https://developers.cloudflare.com/pages/platform/known-issues/
- Rule Emails trong Access policy: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- One-time PIN: https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
