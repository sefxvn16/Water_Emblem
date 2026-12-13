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

## Phần 3. Đăng nhập Darkoi để lưu game lên mây (PLAN mục 184, 214, 215)

Game mở công khai: ai vào `https://we.darkoi.com` cũng chơi được, không cần đăng nhập (chủ dự án 2026-12-13). Đăng nhập Darkoi là tùy chọn, chỉ để lưu 3 file save lên mây và chơi tiếp ở máy khác. Mọi tài khoản Darkoi đều đăng nhập được ("ai có tài khoản Darkoi cũng đăng nhập được"). Trang quản trị vẫn chỉ admin vào được (Phần 4).

Code: `Water-Emblem/functions/_middleware.ts` chuyển `/auth/*` và `/api/saves/*` sang `server/playerAccount.ts`, rồi `server/cloudSavesD1.ts` (D1, mục 216) hoặc `server/cloudSaves.ts` (KV, khi chưa gắn D1); mọi đường dẫn khác của game đi thẳng, không qua đăng nhập. Thiếu cấu hình thì game vẫn chạy và lưu trên máy, màn hình tiêu đề báo "Cloud saves are not set up".

Các bước để bật lưu trên mây:

1. Dịch vụ tài khoản phải chạy bản có OIDC (Master-site nhánh `cs/game-oidc`, kể cả migration `0005_game_oidc.sql`).
2. Ở dịch vụ tài khoản, thêm nguồn `https://we.darkoi.com` với game `water-emblem` vào danh sách được phép, và đăng ký client theo lệnh mẫu trong `Darkoi/accounts/README.md` của Master-site, với:
   - `clientId` và `id`: `water-emblem`; tên: `Water Emblem`
   - `redirectUris`: `["https://we.darkoi.com/auth/callback"]`
   Spec accounts R15, R22 yêu cầu game qua kiểm an ninh trước khi thêm (D-79).
3. Cloudflare: **Workers & Pages** > `water-emblem` > **Settings** > **Variables and Secrets**, cho môi trường Production thêm `SESSION_SECRET` (kiểu Secret): một chuỗi ngẫu nhiên dài ít nhất 32 ký tự, ví dụ kết quả của `openssl rand -base64 48`. Đổi chuỗi này thì mọi người phải đăng nhập lại. `ALLOWED_PLAYER_IDS` không còn dùng.
4. Chỗ lưu save trên mây là một cơ sở dữ liệu D1 riêng (mục 216):
   - **Storage & databases** > **D1 SQL database** > **Create database**, đặt tên ví dụ `water-emblem-saves`, vị trí để mặc định.
   - **Workers & Pages** > `water-emblem` > **Settings** > **Bindings** > **Add** > **D1 database**. Tên biến: `WE_SAVES_DB`; chọn cơ sở dữ liệu vừa tạo. Làm cho môi trường Production.
   - Không cần chạy lệnh SQL nào: máy chủ tự tạo hai bảng `cloud_saves` và `cloud_save_versions` (4 bản cũ gần nhất của mỗi file, mục 217) ở lần dùng đầu.
   Chưa gắn D1 thì máy chủ dùng tạm namespace KV của trang quản trị (`WE_ADMIN_KV`, khóa `save:`) như bản mục 215; chưa gắn cả hai thì đăng nhập được nhưng báo không lưu lên mây được. Save đã nằm trong KV không tự chuyển sang D1 (mục 215 mới gộp vài giờ trước mục 216; tôi chưa kiểm được trong KV đã có save nào chưa).
5. Thử: mở `https://we.darkoi.com` trong cửa sổ ẩn danh, game phải hiện ngay. Bấm "Sign in with Darkoi" ở màn hình tiêu đề, đăng nhập xong quay lại game; lưu một file rồi mở game ở máy khác, đăng nhập cùng tài khoản, file phải hiện ra.

Lưu ý:
- Vì sao D1 thay KV: KV chỉ nhất quán dần, chỗ khác trên mạng Cloudflare có thể thấy bản cũ 60 giây hoặc lâu hơn, và hai lần ghi cùng một khóa thì lần sau đè lần trước (developers.cloudflare.com/kv/concepts/how-kv-works). Lưu ở máy này rồi mở ngay máy kia thì máy kia có thể đọc bản cũ và đè mất bản mới trên mây. D1 đọc luôn bản mới nhất, và việc kiểm "bản trên mây vẫn là bản máy này đồng bộ lần trước" với việc ghi chạy trong một giao dịch (`batch`), nên hai máy ghi cùng lúc chỉ một máy được, máy kia được hỏi giữ bản nào. Hạn mức miễn phí của D1 là 100.000 dòng ghi và 5 triệu dòng đọc mỗi ngày, 5 GB dữ liệu, một dòng tối đa 2 MB (developers.cloudflare.com/d1/platform/limits); một lần lưu ghi 2 dòng (bản mới và bản vừa thay, giữ làm bản cũ). Mỗi file trên mây giữ bản hiện tại và 4 bản cũ; trên máy người chơi cũng giữ 5 bản gần nhất mỗi file kể cả khi chưa đăng nhập (mục 217). Khi chưa gắn D1, đường KV không giữ bản cũ trên mây.
- Hạn mức miễn phí của Workers KV là 1.000 lần ghi mỗi ngày cho cả tài khoản Cloudflare (chung với trang quản trị). Mỗi người chơi có 5 bản lưu (mục 218): 3 file trong trận, tải lên khi người chơi tự lưu; bản tự lưu khi thắng màn, tải lên một lần mỗi màn thắng; bản màn người chơi chọn, tải lên khi họ bấm giữ. Máy chủ nhận tối đa 1 lần ghi mỗi 20 giây và 20 lần mỗi ngày cho mỗi bản, tức tối đa 100 lần một người chơi; khi gắn D1 (`WE_SAVES_DB`) thì hạn là 100.000 dòng/ngày, không chung với trang quản trị. Hết lượt thì save vẫn nằm trên máy, lần mở game sau sẽ tải lên.
- Mỗi file trên mây giữ thêm bản nó vừa thay, để lấy lại nếu chọn nhầm. Khi cả máy và mây cùng đổi một file, game hỏi giữ bản nào (giống Steam Cloud).
- Đăng nhập chỉ chạy ở `we.darkoi.com` (địa chỉ trả về duy nhất đã đăng ký). Ở `water-emblem.pages.dev` vẫn chơi được, save chỉ nằm trên máy.
- **Settings** > **Runtime** > **Fail open / closed**: giờ game công khai nên để **Fail open** cũng an toàn: khi hết hạn mức Functions trong ngày, game vẫn tải được, chỉ đăng nhập, lưu trên mây và trang quản trị tạm không dùng được (API ghi nội dung chỉ có trong Functions nên lúc đó không ai ghi được; điều này suy ra từ code, chưa thử trên Cloudflare). **Fail closed** thì lúc đó cả game không tải được.

## Phần 4. Trang quản trị trên web (PLAN mục 210)

Trang `https://we.darkoi.com/admin` cho bạn tự sửa tên, ảnh, lời thoại và chỉ số (nhân vật, lớp, vũ khí, địa hình). Bản lưu nằm trên Cloudflare nên mọi máy chơi đều thấy. Trang này không qua đăng nhập Darkoi mà do Cloudflare Access giữ; máy chủ của game tự kiểm lại vé Access ở mỗi lần đọc và ghi, thiếu cấu hình thì từ chối (503).

Việc cần làm một lần, trên dashboard Cloudflare:

1. Tạo chỗ lưu: **Storage & databases** > **Workers KV** > **Create instance**, đặt tên ví dụ `water-emblem-admin`.
2. Gắn vào dự án: **Workers & Pages** > `water-emblem` > **Settings** > **Bindings** > **Add** > **KV namespace**. Tên biến: `WE_ADMIN_KV`; chọn namespace vừa tạo. Làm cho môi trường Production.
3. Tạo ứng dụng Access: **Zero Trust** > **Access controls** > **Applications** > **Create new application** > **Self-hosted and private**. Thêm hai địa chỉ (**Add public hostname**): `we.darkoi.com` với path `admin`, và `we.darkoi.com` với path `api/admin`. Path bao luôn các trang con của nó.
4. Policy: một policy **Allow**, rule **Emails** = email của bạn, không thêm gì khác.
5. Lấy mã AUD: mở ứng dụng vừa tạo > **Edit** > **Additional settings** > **Application Audience (AUD) Tag**, chép lại.
6. Lấy tên nhóm: địa chỉ dạng `https://<tên-nhóm>.cloudflareaccess.com`, xem trong **Zero Trust** > **Settings** (tôi chưa kiểm được vị trí chính xác trên dashboard).
7. **Workers & Pages** > `water-emblem` > **Settings** > **Variables and Secrets**, Production, thêm:
   - `TEAM_DOMAIN`: `https://<tên-nhóm>.cloudflareaccess.com`
   - `POLICY_AUD`: mã AUD ở bước 5
   - `ADMIN_EMAILS`: email được sửa, cách nhau bằng dấu phẩy; phải trùng email trong policy.
8. Giữ **Fail closed** như phần 3. Gộp nhánh và để Cloudflare dựng lại (binding và biến chỉ có tác dụng từ lần dựng sau).
9. Thử: mở `https://we.darkoi.com/admin` ở cửa sổ ẩn danh, phải gặp trang đăng nhập Access; vào xong, đổi một chỉ số, bấm **Lưu**, mở game ở máy khác thấy số mới. Mở `https://we.darkoi.com/api/admin/content` bằng một email khác phải bị chặn.

Lưu ý:
- Gói miễn phí của Workers KV cho 1.000 lần ghi mỗi ngày; mỗi lần bấm Lưu tốn 2 lần ghi (bản mới và bản trước). Một bản tối đa 20 MB.
- KV cần tới khoảng 60 giây để bản mới tới mọi nơi; lần mở game ngay sau khi lưu có thể còn thấy bản cũ.
- Nút **Quay về bản lưu trước** đổi chỗ bản hiện tại và bản lưu trước, chỉ giữ một bản trước.
- Chỉ số mới áp dụng cho quân vào trận từ đó; quân đã nằm trong bản lưu ván cũ giữ số cũ.
- Hai người cùng sửa: ai lưu sau sẽ được báo có bản mới hơn và phải tải lại trước khi lưu, không ghi đè lên nhau.
- Nếu trước đây đã sửa trong trình duyệt (bản cũ chỉ ở máy đó), nút **Nạp bản cũ trong trình duyệt** đưa bản đó lên trang để lưu lên Cloudflare.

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
- Kiểm vé Access (JWT) ở máy chủ: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- Path trong ứng dụng Access: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/
- Workers KV, binding cho Pages: https://developers.cloudflare.com/pages/functions/bindings/#kv-namespaces
- Hạn mức Workers KV: https://developers.cloudflare.com/kv/platform/limits/
