# Đưa Water Emblem lên web bằng Cloudflare Pages (PLAN mục 9)

Gói miễn phí, nối thẳng với repo GitHub riêng tư. Mỗi lần đẩy code lên `main`, Cloudflare tự dựng lại và đưa bản mới lên. Menu dưới đây ghi theo tài liệu chính thức của Cloudflare, đọc ngày 2026-12-12. Nếu giao diện đổi tên nút, tìm theo ý nghĩa tương tự.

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
7. Thử: mở địa chỉ `....pages.dev` của dự án trong cửa sổ ẩn danh. Phải thấy màn hình đăng nhập Cloudflare; chỉ `<email của bạn>` vào được.

Nếu sau này gắn tên miền riêng, cần tạo thêm một application cho tên miền đó trong **Zero Trust** > **Access controls** > **Applications**. Nếu không tạo, màn hình đăng nhập vẫn hiện nhưng không đăng nhập được.

## Nguồn

- Tạo dự án Pages từ Git: https://developers.cloudflare.com/pages/get-started/git-integration/
- Khoá bản preview bằng Access: https://developers.cloudflare.com/pages/configuration/preview-deployments/
- Khoá địa chỉ `*.pages.dev`: https://developers.cloudflare.com/pages/platform/known-issues/
- Rule Emails trong Access policy: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- One-time PIN: https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
