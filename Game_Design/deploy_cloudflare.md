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

## Phần 3. Đăng nhập bằng tài khoản Darkoi (PLAN mục 184)

Thay cho Phần 2 (không cần bật cả hai). Code nằm ở `Water-Emblem/functions/_middleware.ts` và `Water-Emblem/server/`: Cloudflare Pages chạy nó trước mọi file của trang, nên chưa đăng nhập thì không tải được gì của game. Chỉ người chơi có mã trong danh sách mới vào được, vì ai cũng tự tạo được tài khoản Darkoi.

Làm theo đúng thứ tự, trước khi gộp nhánh `cs/darkoi-login` vào `main` (gộp trước thì trang báo "Sign-in is not set up" và không ai vào được):

1. Dịch vụ tài khoản phải chạy bản có OIDC (Master-site nhánh `cs/game-oidc`, kể cả migration `0005_game_oidc.sql`).
2. Ở dịch vụ tài khoản, thêm nguồn `https://we.darkoi.com` với game `water-emblem` vào danh sách được phép, và đăng ký client theo lệnh mẫu trong `Darkoi/accounts/README.md` của Master-site, với:
   - `clientId` và `id`: `water-emblem`; tên: `Water Emblem`
   - `redirectUris`: `["https://we.darkoi.com/auth/callback"]`
   Spec accounts R15, R22 yêu cầu game qua kiểm an ninh trước khi thêm (D-79).
3. Tạo tài khoản Darkoi của bạn ở accounts.darkoi.com (chọn tên người chơi, đồng ý điều khoản), rồi lấy mã người chơi của bạn (`player_id` trong bảng `player_profile`).
4. Cloudflare: **Workers & Pages** > `water-emblem` > **Settings** > **Variables and Secrets**, cho môi trường Production thêm:
   - `SESSION_SECRET` (kiểu Secret): một chuỗi ngẫu nhiên dài ít nhất 32 ký tự, ví dụ kết quả của `openssl rand -base64 48`. Đổi chuỗi này thì mọi người phải đăng nhập lại.
   - `ALLOWED_PLAYER_IDS`: mã người chơi được vào, cách nhau bằng dấu phẩy. Bỏ một mã ra thì người đó mất quyền vào ngay ở lần tải file kế tiếp.
5. Cùng trang **Settings** > **Runtime** > **Fail open / closed**: chọn **Fail closed**. Nếu để mặc định "Fail open", khi hết hạn mức Functions miễn phí trong ngày, Cloudflare bỏ qua cổng và trả file game cho bất kỳ ai.
6. Gộp nhánh vào `main`; Cloudflare tự dựng lại.
7. Thử: mở `https://we.darkoi.com` trong cửa sổ ẩn danh, phải được chuyển sang accounts.darkoi.com; đăng nhập xong quay lại đúng trang. Mở `https://water-emblem.pages.dev` phải bị chuyển về `we.darkoi.com`. Đăng xuất khỏi game: `https://we.darkoi.com/auth/logout`.

Lưu ý:
- Mọi lần tải file đều qua Functions, tính vào hạn mức miễn phí 100.000 yêu cầu/ngày của Workers. Một người chơi dùng rất ít so với hạn mức.
- Cổng chỉ bảo vệ bản chạy trên Cloudflare. Ai đọc được repo GitHub vẫn tự dựng và chạy game trên máy mình.
- Các bản preview của nhánh khác cũng bị chuyển về `we.darkoi.com` (địa chỉ trả về duy nhất đã đăng ký), nên không xem riêng được bản preview khi bật cổng.

## Nguồn

- Fail open / closed và `_routes.json`: https://developers.cloudflare.com/pages/functions/routing/
- Pages Functions middleware: https://developers.cloudflare.com/pages/functions/middleware/
- Biến môi trường và secret của Pages: https://developers.cloudflare.com/pages/functions/bindings/#environment-variables
- Hạn mức Functions trên gói miễn phí: https://developers.cloudflare.com/pages/functions/pricing/
- Tạo dự án Pages từ Git: https://developers.cloudflare.com/pages/get-started/git-integration/
- Khoá bản preview bằng Access: https://developers.cloudflare.com/pages/configuration/preview-deployments/
- Khoá địa chỉ `*.pages.dev`: https://developers.cloudflare.com/pages/platform/known-issues/
- Rule Emails trong Access policy: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- One-time PIN: https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
