# Chiến dịch, màn chơi và chế độ

File này sở hữu thứ tự chương, mục tiêu, sự kiện, boss và các mode ngoài chiến dịch. Cốt truyện cơ bản và thứ tự chương tham chiếu FE3; danh sách chương, dữ liệu bản đồ và số chương phát hành chưa được kiểm hoặc chốt. Những con số 10+, 25+ và 40+ trong đề án cũ là các mức dự kiến khác nhau, không phải cam kết.

## Quy tắc tái hiện chiến dịch

Chủ dự án đã xác nhận ngày 2026-11-13: tất cả màn chiến dịch theo cốt truyện và diễn tiến **FE3: Mystery of the Emblem** đúng Book/chương, trừ khi có yêu cầu khác. Trước khi nhập dữ liệu chương, đối chiếu ít nhất mục tiêu, nhân vật/địch, thu phục, viện binh và chuẩn bị đội với nguồn FE3; không thay bằng dữ liệu FE1/FE11. Phần chưa xác minh giữ nhãn prototype, không tự điền để đủ tính năng.

Đối chiếu hiện có cho Book 1: chương 1–2 đều cần Marth chiếm cổng để thắng; Marth chết thì thua. Chương 2 có màn chuẩn bị. Wrys và Darros không có trong FE3; Ogma, Barst, Bord, Cord vào đội đầu chương 2, Castor có thể thu phục ở chương 2. Bảng địch chương 2 ghi một số hải tặc chưa hiện trong màn chuẩn bị nhưng xuất hiện khi vào trận; đây là sự kiện mở màn cần kiểm riêng, không tự biến thành viện binh giữa trận. Bảng quân Book 1 chưa ghi đợt viện binh giữa trận ở chương 1–2, nên không tạo đợt giả. Quy tắc B04 áp dụng tại chương FE3 có viện binh thật: báo trước để người chơi phản ứng và quân mới không hành động ngay lúc xuất hiện theo thiết kế đã chọn.

Đối chiếu ngày 2026-11-14: [bảng địch FE3 Book 1](https://serenesforest.net/mystery-of-the-emblem/characters/enemy-data/book-1/) ghi chương 1 có **14 địch** (11 Pirate, 1 Hunter, 1 Thief, Gazzak). JSON chương 1 hiện có 14 địch và bản đồ 30×13 với hai làng; làng phía đông thưởng 5.000G, phía tây thưởng Vulnerary theo [trang chương 1](https://fireemblemwiki.org/wiki/Marth_Embarks). Đây là mức khớp về số lượng và loại nội dung; tọa độ từng ô, vị trí quân và lời thoại chưa được xác nhận từ dữ liệu gốc. Bài chơi trọn từ mở màn vẫn chưa PASS trên trình duyệt, nên chưa coi là tái hiện đầy đủ FE3.

Đã tìm được [sơ đồ FE3 chương 1](https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/kouryaku_1_1.html) có ký hiệu ô và 14 vị trí địch, cùng vị trí 7 quân ta. Bản đồ chương 1 hiện đặt cổng tại `(4,4)` và chương 2 hiện là 30×15 theo [trang chương 2](https://fireemblemwiki.org/wiki/The_Pirates_of_Galder). Cần đối chiếu trực tiếp từng ô với sơ đồ và kiểm bài chơi trọn chương trước khi xác nhận độ chính xác.

[Hướng dẫn chương 1 FE3](https://fireemblemwiki.org/wiki/Marth_Embarks) ghi Gazzak chuyển lên Gate ở lượt đầu rồi đứng yên; hai Pirate gần Gate cũng chuyển tới cạnh Gate và dừng; Thief hướng tới làng để cướp, không ưu tiên giao tranh. Code hiện cho Thief ưu tiên làng còn nguyên, nhưng Gazzak đang đặt sẵn trên Gate và sự kiện di chuyển đầu lượt của các Pirate chưa có. Tọa độ ký hiệu trên sơ đồ chưa đủ chứng minh vị trí ROM chính xác, nên chưa xác nhận mức khớp của từng quân.

Nguồn đối chiếu: [sổ tay Nintendo](https://www.nintendo.co.jp/data/software/manual/man_jahj.pdf), [danh sách chương FE3](https://fireemblemwiki.org/wiki/List_of_chapters_in_Fire_Emblem:_Mystery_of_the_Emblem), [dữ liệu địch FE3 Book 1](https://serenesforest.net/mystery-of-the-emblem/characters/enemy-data/book-1/). Dữ liệu vị trí ô, chỉ số và lời thoại trong prototype vẫn cần kiểm riêng; các nguồn này không xác nhận toàn bộ JSON hiện có.

### Quy trình đối chiếu bản đồ FE3 cho các chương tiếp theo (2026-11-16)

Nguồn đã mở và dùng để đối chiếu:

| Nguồn | Nội dung dùng được | Giới hạn |
|---|---|---|
| `Original/01_Maps/Book_1/Cm_fe03_b1_<chương>.png` (kho gốc ở gốc repo, ngoài mã game, đã gitignore) và `Book_2/` cùng cấu trúc | Hình dạng bờ biển, núi, công trình và vị trí sprite trên ảnh FE3; có bản phóng 4x trong `Upscaled_PixelSharp/4x/` | Sprite và chú thích che địa hình; `Original/README.md` chưa ghi URL hoặc quyền sử dụng của từng ảnh. Kích thước PNG có thể gồm phần mép, không tự coi là kích thước map chơi được. |
| [Sơ đồ Book 1 chương 1–10](https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/kouryaku_1_1.html), [11–20](https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/kouryaku_1_2.html) | Lưới có chú giải loại địa hình, công trình và ký hiệu quân; ảnh chương 1–3 đã mở trực tiếp tại `MAP/map1_01.png`, `map1_02.png`, `map1_03.png`. | Sơ đồ do người viết hướng dẫn lập, không phải dữ liệu ROM; ký hiệu có thể che màu ô hoặc được dời để dễ đọc. Chỉ dùng làm nguồn tham chiếu, không chép ảnh vào game. |
| [Sơ đồ Book 2 chương 1–12](https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/kouryaku_2_1.html), [13–Endgame](https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/kouryaku_2_2.html) | Điểm bắt đầu tra chương Book 2 về sau. | Chưa kiểm trực tiếp từng ảnh; không suy URL ảnh hoặc độ chính xác từ ba chương Book 1. |
| [Bảng địch FE3 Book 1](https://serenesforest.net/mystery-of-the-emblem/characters/enemy-data/book-1/), trang chương tương ứng trên Fire Emblem Wiki | Kiểm số lượng, class, nhân vật xuất hiện, sự kiện và mục tiêu. | Không thay thế được tọa độ từng ô. |

Các bước khi thêm hoặc sửa một chương (quy trình có script, bắt buộc dùng: `Water-Emblem/tools/fe3_map_reference/README.md`; lưới tham chiếu lưu ở `Water-Emblem/data/reference/fe3/`):

1. Xác nhận đúng **FE3, Book và chương**. Mở ảnh `Original/01_Maps/` và sơ đồ chương tương ứng; ghi URL, ngày kiểm, kích thước ảnh, kích thước lưới và quy ước tọa độ `x=0` bên trái, `y=0` phía trên vào hồ sơ đối chiếu của chương.
2. Đếm cột/hàng theo **vạch lưới của sơ đồ**. Ba sơ đồ đầu có bước cột 17 px, bước hàng 15 px (kể cả nét lưới), bắt đầu tại `(8,29)`, `(4,30)`, `(4,29)`; hàng và cột cuối là nét viền, không phải ô chơi. Lưới thực là 30×13, 30×15, 30×20. Ảnh chương 1–3 trong repo tương ứng 32×15, 32×17, 32×22 khối 16 px; chênh lệch này chưa được phép tự động cắt một ô mỗi mép, phải đối chiếu điểm gốc bằng cổng, làng, đường bờ và vị trí quân.
3. Đọc **chú giải của đúng ảnh chương** rồi nhập `grid[y][x]` vào `Water-Emblem/data/maps/<map-id>.json` và kiểm trực quan với ảnh FE3. Cùng màu be xám là `がれき` (rubble) ở Chương 1 nhưng là `橋` (bridge) ở Chương 2; không dùng một bảng màu chung cho mọi chương. `elevations[y][x]` chỉ ghi mức có căn cứ; màu ảnh phẳng không đủ chứng minh độ cao gameplay. Ô bị ký hiệu che hoặc hai nguồn khác nhau phải ghi `chưa xác minh` trong hồ sơ, không đoán bằng ô lân cận.
4. Ghi vị trí quân, phe, điểm thắng và vật thể vào `Water-Emblem/data/chapters/<chapter-id>.json`. Dùng tâm sprite trên ảnh FE3 và ký hiệu sơ đồ để đối chiếu; nếu chúng khác nhau, tìm ảnh chụp gameplay hoặc nguồn dữ liệu FE3 khác trước khi chốt. Không dùng tọa độ FE1, FE11 hoặc FE12 để lấp chỗ trống.
5. Kiểm từng vị trí nằm trong lưới, không chồng sai, loại địa hình cho phép class đó đứng/di chuyển, cổng/làng/cầu nằm ở đúng ô, và đường đi tới mục tiêu thực sự chơi được. Đối chiếu số quân và sự kiện theo nguồn FE3; chạy test logic, build, rồi mở từng map trong Chromium để so ảnh ở trạng thái bắt đầu trận.
6. Hồ sơ đối chiếu phải ghi **tọa độ hoặc ô chưa chắc, nguồn nào xác nhận, kết quả test và ảnh kiểm thực tế**. Chỉ ghi PASS khi mọi ô và vị trí thuộc phạm vi chương đã được xác nhận; test/build PASS riêng không chứng minh map khớp FE3. Ảnh tham khảo bên ngoài và asset FE3 chưa rõ quyền không được tự động thêm vào bản phát hành.

### Atlas bản đồ FE3 và bảng tra nguồn (2026-11-17)

Khi làm chương mới, mở atlas trước; chỉ quay lại nguồn gốc khi atlas thiếu hoặc nghi sai.

- **Atlas:** `D:\OneDrive\AI Relax\projects\FE3_map_atlas\` (git riêng, ngoài repo này). Mỗi bản đồ một file văn bản: lưới ký tự, quân ta/địch/NPC kèm tọa độ bắt đầu, boss, nhân vật gia nhập và điều kiện, tiệm, làng, rương. Đọc `README.md` của atlas để hiểu mã ký tự; `INDEX.md` liệt kê mọi bản đồ. File: `book1/b1cNN.md`, `book2/b2cNN.md`, Endgame `b2c22a/b/c`.
- **Trạng thái kiểm:** `b1c01` do Claude lập và kiểm. Các file còn lại do Antigravity lập theo cùng script; Claude kiểm theo mẫu (so lưới với tham chiếu, đếm quân), xem ghi chú trong `INDEX.md` của atlas. Atlas là bản tra cứu: khi đưa một chương vào game, lưới vẫn phải đi qua quy trình ở `Water-Emblem/tools/fe3_map_reference/README.md` và lưu tham chiếu trong `Water-Emblem/data/reference/fe3/`.
- **Sơ đồ ô (địa hình + ký hiệu quân):** `https://chirimenzeyo.ari-jigoku.com/fire_emblem/03_monsyou/MAP/` với `map1_01.png`…`map1_20.png` (Book 1), `map2_01.png`…`map2_21.png` (Book 2), `map2_22_1/2/3.png` (Endgame 3 đoạn).
- **Dữ kiện chữ theo chương** (nhân vật gia nhập, boss, tiệm, làng): trang `kouryaku_1_1.html` (Book 1 ch1–10), `kouryaku_1_2.html` (ch11–20), `kouryaku_2_1.html` (Book 2 ch1–12), `kouryaku_2_2.html` (ch13–Endgame) cùng thư mục trên.
- **Tên tiếng Anh, mục tiêu, boss:** Fire Emblem Wiki, "List of chapters in Fire Emblem: Mystery of the Emblem".
- **Ảnh gốc:** `Original/01_Maps/Book_1/Cm_fe03_b1_<N>.png` và `Book_2/` (gốc repo, gitignore).

Đặc điểm nguồn đã kiểm, không cần dò lại:

- Lưới trên sơ đồ đúng bằng vùng chơi, không có viền. Ảnh gốc 16 px/ô có viền 1 ô mỗi phía: kích thước chơi = (rộng/16 − 2) × (cao/16 − 2); ô `(x,y)` nằm ở pixel `((x+1)*16, (y+1)*16)`.
- Màu ô theo chú giải từng sơ đồ; phần lớn màu giống nhau giữa các chương, nhưng có màu đổi nghĩa: `cfbda5` là がれき (rubble) ở Book 1 Ch1, là 橋 (bridge) ở Ch2 và Ch4. Luôn đọc chú giải của chính sơ đồ đó.
- Ký hiệu quân là chữ kana/kanji trong ô: xanh `0070c0` là quân ta; đỏ `963634` và đỏ sẫm `632523` là địch (Ch1 dùng đỏ sẫm cho 3 Pirate hàng trên cùng, chú giải không nói ý nghĩa); đen là nhãn bản đồ (武 tiệm, A/B làng). Hai chữ chỉ khác dấu dakuten (シ/ジ) dễ bị gộp nhầm khi so ảnh.
- Chữ trên sơ đồ được khử răng cưa: so khớp ký hiệu phải lấy điểm gần màu chữ, không lấy mọi điểm khác nền.
- Tọa độ quân là vị trí bắt đầu. Viện binh và di chuyển theo kịch bản chỉ có trong phần chữ của trang hướng dẫn, nằm trong đoạn chiến thuật; atlas không chép đoạn đó.
- Book 1 Ch1 đã đối chiếu đầy đủ: 7 quân ta, 14 địch (11 Pirate, Hunter, Thief, Gazzak ở 6,4), cổng 4,4, làng 25,3 (5000G) và 3,8 (Vulnerary), tiệm 24,1.

### Chi tiết các chương đã chuẩn hóa (2026-11-15)

Ngôn ngữ mặc định cho tên chương, mục tiêu, thoại và phần thưởng là **tiếng Anh (English)**:

- **Chapter 1: Marth Embarks (Talys)**:
  - Bản đồ: 30×13 (`talys_map`), Cổng thành tại `(4,4)`.
  - Quân ta (7): Marth, Jagen, Caeda, Abel, Cain, Gordin, Draug.
  - Quân địch (14): Gazzak (Boss, Pirate Lv5 tại `4,4`), 1 Pirate Lv3, 10 Pirate Lv1, 1 Hunter Lv1, 1 Thief Lv1.
  - Làng: Làng Tây `(3,9)` tặng Vulnerary; Làng Đông `(24,11)` tặng 5.000G.
  - Mục tiêu: Seize gate tại `(4,4)` sau khi hạ boss Gazzak.

- **Chapter 2: The Pirates of Galder**:
  - Bản đồ: 30×15 (`galder_map`), Cổng thành tại `(1,1)`.
  - Quân ta (11 + 1 chiêu mộ): 7 quân từ Ch1 + nhóm Talys (Ogma, Barst, Bord, Cord). Chiêu mộ Castor (Hunter Lv3) bằng Caeda.
  - Quân địch (17): Gomer (Boss, Pirate Lv7 tại `1,1`, rơi `steel_sword`), Castor, 2 Grust Cavalier Lv3, 2 Thief Lv1, 2 Hunter Lv1, 9 Pirate (1 Lv3, 8 Lv1).
  - Làng: Làng Galder `(20,5)` tặng 3.000G và cảnh báo về Navarre ở Núi Quỷ.
  - Mục tiêu: Seize gate tại `(1,1)` sau khi hạ boss Gomer.

- **Chapter 3: The Devil Mountain**:
  - Bản đồ: 30×20 (`devil_mountain_map`), Cổng thành tại `(1,2)`.
  - Quân ta (13 cố định + Castor tùy chọn + 1 chiêu mộ): Marth + quân carryover từ Ch2, gồm Julian (Thief Lv3 mang Iron Sword & Door Key) và Lena (Cleric Lv3 mang Mend Staff & Warp Staff) khởi đầu tại thung lũng `(21,10)` & `(22,10)`. Chiêu mộ Navarre (Mercenary Lv3 mang Killing Edge) bằng Caeda.
  - Quân địch (15): Hyman (Boss, Fighter Lv8 tại `1,2`, rơi `mend_staff`), Navarre, 8 Fighter (trong đó `samsoian_fighter_6` rơi `vulnerary`), 3 Hunter, 2 Thief.
  - Làng: Làng Núi Quỷ `(2,16)` tặng Devil Axe (`devil_axe`).
  - Thưởng chiếm cổng: 15.000G khi Marth chiếm cổng thành (`seizeReward`).
  - Mục tiêu: Seize gate tại `(1,2)` sau khi hạ boss Hyman.

## Cấu trúc một chương

Mỗi chương cần ID, tên, map, đơn vị người chơi/địch, vị trí xuất phát, điều kiện thắng/thua, sự kiện hội thoại, thời điểm viện binh, nhạc và những nhân vật có thể chiêu mộ. Cấu trúc dữ liệu cụ thể thuộc `implementation_spec.md`; chương nào có nội dung gì sẽ được điền sau khi đối chiếu nguồn FE3 và quyết định của chủ dự án. Không lấy dữ liệu FE11 mặc nhiên làm dữ liệu FE3 Book 2.

Các loại mục tiêu từng có trong đề án: chiếm ô, tiêu diệt tất cả, hạ boss, phòng thủ và thoát. B05 chọn bảo vệ một đơn vị/công trình; B06 chọn thoát bản đồ. Cần chốt mục tiêu nào dùng ở chương nào, ô đích, số lượt, đơn vị phải sống, ai phải thoát và điều gì xảy ra nếu hết lượt. Mục tiêu phụ như cứu dân hoặc lấy vật phẩm chỉ thêm khi được duyệt cho chương cụ thể.

## Sự kiện, viện binh và boss

B04: viện binh phải có cảnh báo đủ sớm để người chơi phản ứng, và không hành động ngay lúc xuất hiện. Đề án cũ gợi ý cảnh báo trước một lượt, xuất hiện cuối lượt địch, hành động ở lượt sau; thời điểm chính xác của từng event cần được chốt cùng thứ tự pha ở `battle.md`. Viện binh cần spawn tile hợp lệ và có cách xử lý khi ô đã bị chiếm.

B09: một số đơn vị có thể được thu phục trong trận. Mỗi trường hợp phải ghi người nói chuyện, mục tiêu, điều kiện, lời thoại và hệ quả nếu bỏ lỡ. Quy tắc chung và trạng thái đơn vị sau khi gia nhập thuộc `characters.md`.

B11: boss nhiều pha hoặc nhiều lớp phòng thủ. Chờ chốt số pha, điều kiện chuyển pha, thông tin báo trước, phần thưởng và tính nhất quán với dự báo chiến đấu. Không dùng mặc định quy tắc boss cần hai đòn để Break của đề án cũ vì Break chưa được chọn.

B10 (vai trò AI) được gán theo từng đơn vị/nhóm ở chương; `battle.md` sở hữu hành vi chung. B02–B03 phải hiển thị các ý định hoặc đòn đã khóa tương ứng với event của chương.

## Độ khó và các mode khác

Q04 chọn nhiều độ khó. Cần chốt số mức, thông số nào đổi giữa các mức (quân số, trang bị, AI, mức cảnh báo, tài nguyên), cùng tiêu chí để không tạo thông tin ẩn bất công. Đề án cũ dùng Normal/Hard/Maddening và gắn growth mode theo độ khó, nhưng các quy tắc đó chưa được duyệt.

Q10 là bản đồ giải đố: đội hình và tài nguyên định trước, mục tiêu rõ, có thể kiểm nghiệm lời giải. Q12 là bản đồ ngẫu nhiên: cần chốt bộ tile, thuật toán tạo map, điều kiện kết nối, vị trí xuất phát, mục tiêu và cách kiểm bản đồ luôn chơi được. Hai mode này tách dữ liệu khỏi chiến dịch FE3. Tháp 50 tầng, skirmish cày cấp và Ironman trong đề án cũ chưa được chọn.

## Dữ liệu và quyền nội dung

Đề án cũ đề xuất trích bản đồ/chỉ số từ `fe11-us` và chân dung/SFX từ `Super-Lex-Talionis`. Đây chỉ là hướng tham khảo. `fe11-us` là dự án về FE11 Shadow Dragon; việc dùng cho FE3 Book 2 cần đối chiếu riêng. Trước khi nhập bất kỳ map, portrait, icon, nhạc hoặc SFX nào, kiểm nguồn gốc, quyền sử dụng và dữ liệu có khớp chương dự kiến hay không. Ghi kết quả ở dữ liệu chương hoặc hồ sơ asset, không tự coi tuyên bố trong báo cáo repository là bằng chứng.

## Đối chiếu lực lượng FE3 Book 1 Chương 1–3 (đầu vào cho PLAN mục 53)

Chuyển từ file bàn giao cũ `ANTIGRAVITY_HANDOFF.md` ngày 2026-11-17. Bảng ghi kết quả kiểm chéo ngày 2026-11-15; cột JSON phản ánh dữ liệu lúc đó, phải kiểm lại khi làm mục 53.


| Chương | Nguồn FE3 đã xác nhận | JSON/code hiện tại | Việc còn phải kiểm |
|---|---|---|---|
| 1 | 30×13; 7 quân ta; 11 Pirate (1 cấp 3), 1 Hunter, 1 Thief, Gazzak; làng phía đông 5.000G và phía tây Vulnerary. Gazzak cùng hai Pirate chuyển về Gate trong lượt đầu. | Số lượng quân và thưởng làng khớp; chưa phân biệt Pirate cấp 3. Gazzak được đặt sẵn trên Gate `(4,4)`, `mov:0`, `aiRole:stationary`; chưa có sự kiện mở màn tương ứng. | Đối chiếu vị trí bắt đầu và thời điểm di chuyển trên ảnh/trận FE3. |
| 2 | 30×15; 9 Pirate thường (1 cấp 3), 2 Thief, 2 Hunter, 2 Social Knight Grust, Gomer và Castor = 17; Caeda thu phục Castor; làng 3.000G; Gomer rơi Steel Sword. | Tổng 17 địch nhưng thành phần là 12 Pirate, 1 Thief, 2 Hunter, Gomer và Castor; thiếu hai kỵ binh và một Thief. Hội thoại làng bỏ lời nhờ cứu Lena; cảnh báo Navarre bị chuyển từ kết chương sang làng. | Đối chiếu vị trí, trang bị từng quân; sửa diễn tiến lời thoại bằng văn bản tự viết, không chép bản dịch tham khảo. |
| 3 | 30×20; **15 địch** gồm 8 Bandit, 3 Hunter, 2 Thief, Hyman và Navarre; Julian/Lena ở phe ta từ lượt 1, Caeda thu phục Navarre; làng cho Devil Axe, Hyman rơi Mend, một Bandit rơi Vulnerary, chiếm cổng nhận 10.000G. | JSON có 16 địch: 10 Fighter, 3 Hunter, 1 Thief, Hyman, Navarre. Julian/Lena đã ở phe ta từ đầu nhưng lời kết lại kể họ mới gia nhập. Lena chưa có Warp, Julian chưa có Door Key; chưa có thưởng 10.000G hay vật phẩm rơi từ Bandit. | Xác minh tọa độ/địa hình; ánh xạ Bandit FE3 vào class Water Emblem đã chọn, không tự tạo class mới; kiểm vật phẩm và sự kiện với gameplay hiện đại đã chốt. |

Nguồn độc lập để kiểm số lượng/trang bị/sự kiện: [GCGX Ch1](https://gcgx.games/fe3/01_01.html), [Ch2](https://gcgx.games/fe3/01_02.html), [Ch3](https://gcgx.games/fe3/01_03.html); [Serenes Forest bảng địch Book 1](https://serenesforest.net/mystery-of-the-emblem/characters/enemy-data/book-1/); [Fire Emblem Wiki Ch1](https://fireemblemwiki.org/wiki/Marth_Embarks), [Ch2](https://fireemblemwiki.org/wiki/The_Pirates_of_Galder), [Ch3, đúng cột Mystery of the Emblem](https://fireemblemwiki.org/wiki/A_Brush_in_the_Teeth). Diễn tiến hội thoại kiểm theo [script Ch1](https://serenesforest.net/mystery-of-the-emblem/scripts/book-1-war-of-darkness/chapter-1-marths-journey/), [Ch2](https://serenesforest.net/mystery-of-the-emblem/scripts/book-1-war-of-darkness/chapter-2-pirates-of-garda/), [Ch3](https://serenesforest.net/mystery-of-the-emblem/scripts/book-1-war-of-darkness/chapter-3-devil-mountain/). Mỗi trang wiki có các cột FE1/FE3/FE11; chỉ lấy cột FE3 cho nội dung chiến dịch.

**Giới hạn nguồn:** Các kết luận trên được hai hoặc ba nguồn cộng đồng độc lập xác nhận; chưa so trực tiếp ROM. Ba ảnh nền bản đồ được liệt kê ở [The Spriters Resource](https://www.spriters-resource.com/snes/fireemblemmysteryoftheemblem/) mục Backgrounds và có thể dùng **để đối chiếu**, không nhập ảnh vào game khi chưa kiểm quyền. Ảnh nền không chứng minh vị trí quân và hành vi lượt đầu. Hướng dẫn Nhật `chirimenzeyo` có sơ đồ quân nhưng ký hiệu có thể lệch ô; một hướng dẫn khác còn gọi nhầm Navarre là Ogma, nên không dùng riêng các hướng dẫn đó làm căn cứ tọa độ. [Video chơi FE3 Book 1 Ch1–7](https://www.youtube.com/watch?v=TszKTQOHwIk) có mốc Ch1 03:45, Ch2 10:33, Ch3 24:12 để đối chiếu vị trí/sự kiện trong phiên sau. Không ghi tọa độ nào là chính xác nếu chưa kiểm khung hình hoặc dữ liệu game.

### Bảng đối chiếu PLAN mục 53 (2026-12-12)

Nguồn FE3 đọc ngày 2026-12-12: [Serenes Forest bảng địch Book 1](https://serenesforest.net/mystery-of-the-emblem/characters/enemy-data/book-1/) (class, cấp, chỉ số FE3, trang bị, số lượng) và GCGX [Ch1](https://gcgx.games/fe3/01_01.html), [Ch2](https://gcgx.games/fe3/01_02.html), [Ch3](https://gcgx.games/fe3/01_03.html) (class, cấp, trang bị, chia quân phía tây/đông, thưởng làng, mục tiêu, thu phục). Không nguồn nào cho tọa độ từng quân. Test giữ bảng này: `Water-Emblem/tests/core/fe3ChapterAudit.test.ts`. Bảng cũ ngày 2026-11-15 phía trên đã lỗi thời ở cột JSON (Chương 2 nay đủ hai Social Knight và hai Thief, Chương 3 nay đủ 15 địch).

**Chương 1** (mục tiêu: Marth chiếm cổng; JSON khớp)

| Hạng mục | FE3 | JSON | Kết quả |
|---|---|---|---|
| Gazzak | Pirate cấp 5, Iron Axe | `gazzak` pirate cấp 5, Iron Axe; mở màn di chuyển lên Gate | Khớp |
| Pirate cấp 1 | 10, đều Iron Axe | 9 Iron Axe, `enemy_pirate_5` Hand Axe | Lệch 1. Đã sửa `enemy_pirate_11` về Iron Axe; `enemy_pirate_5` giữ Hand Axe vì `tests/core/batchA.test.ts` (test có sẵn, không được sửa) tính tỉ lệ trúng theo Hand Axe. Đổi cần chủ dự án duyệt sửa test. |
| Pirate cấp 3 | 1, Iron Axe | `enemy_pirate_4` | Khớp |
| Hunter, Thief | 1 Hunter cấp 1 Iron Bow, 1 Thief cấp 1 Iron Sword | khớp | Khớp |
| Làng | Đông 5.000G, tây Vulnerary | khớp | Khớp |
| Quân ta | 7 người | 7 người | Khớp về danh sách; tọa độ chưa xác minh |

**Chương 2** (mục tiêu: Marth chiếm cổng; Caeda thu phục Castor)

| Hạng mục | FE3 | JSON | Kết quả |
|---|---|---|---|
| Gomer | Pirate cấp 7, Hand Axe, rơi Steel Sword | khớp | Khớp |
| Castor | Hunter cấp 3, phía tây, Caeda nói chuyện thì gia nhập | khớp | Khớp |
| Hunter | Tây cấp 1, đông cấp 3 | `enemy_hunter_2` tây cấp 1; `enemy_hunter_1` đông | Đã sửa `enemy_hunter_1` lên cấp 3 |
| Pirate cấp 1 | GCGX: 7 Iron Axe + 1 Hand Axe (tây 4 Iron Axe, đông 3 Iron Axe + 1 Hand Axe). Serenes Forest ghi 6 Iron Axe + 2 Hand Axe | 7 Iron Axe + 1 Hand Axe, nhưng Hand Axe nằm ở `galder_pirate_9` phía tây | Khớp số theo GCGX; hai nguồn lệch nhau về số Hand Axe; vị trí Hand Axe chưa xác minh nên chưa đổi |
| Pirate cấp 3 | 1, Iron Axe, phía đông | `galder_pirate_1` Hand Axe | Lệch; `tests/core/chapterData.test.ts` khóa Hand Axe |
| Social Knight | 2, cấp 1, Iron Lance | `grust_cavalier` cấp 3 | Lệch; `tests/core/chapterData.test.ts` khóa cấp 3 |
| Thief | 2, cấp 1 | khớp | Khớp |
| Làng | 3.000G | khớp | Khớp |

**Chương 3** (mục tiêu: Marth chiếm cổng, thưởng 10.000G; Caeda thu phục Navarre)

| Hạng mục | FE3 | JSON | Kết quả |
|---|---|---|---|
| Hyman | Bandit cấp 8, Hand Axe, rơi Mend (FE3 gọi Relive) | `fighter` cấp 8, Hand Axe, rơi `mend_staff` | Khớp; Bandit FE3 ánh xạ vào class `fighter` của Water Emblem |
| Navarre | Mercenary cấp 3, Killing Edge, phía đông | khớp | Khớp |
| Bandit | Tây: 3 cấp 1, 2 cấp 3 (một con mang Vulnerary). Đông: 3 cấp 1 | Tây: `samsoian_guard_1/2` cấp 3, 3 cấp 1; đông 3 cấp 1 | Khớp cấp và vị trí tây/đông. Lệch: Vulnerary đang ở `samsoian_fighter_6` cấp 1, FE3 ở một Bandit cấp 3; `tests/core/chapterData.test.ts` khóa |
| Hunter | Tây cấp 1 và cấp 3, đông cấp 1 | khớp | Khớp |
| Thief | 2 cấp 1, phía đông | khớp | Khớp |
| Julian, Lena | Phe ta từ đầu; Julian Thief cấp 3 có Door Key, Lena Sister cấp 3 có Warp | Lena khớp; Julian mang `master_key` (FE11) | Lệch; `items.json` chưa có Door Key, thêm vật phẩm mới cần chủ dự án quyết |
| Làng, cổng | Làng cho Devil Axe; chiếm cổng 10.000G | khớp | Khớp |

**Không đổi theo FE3, có lý do:** chỉ số quân địch theo base class FE11 (quyết định 2026-11-14 trong `decisions.md` và `characters.md`), nên HP/Str/Spd khác bảng FE3. Lưới địa hình ba chương trùng lưới tham chiếu `data/reference/fe3/` trừ ô rương `(22,2)` và cửa `(1,7)` ở Chương 3. Pirate đứng trên ô biển ở Chương 1 là hợp lệ vì Pirate đi được trên biển (chi phí 2).

**Chưa kiểm được:** tọa độ từng quân (không nguồn nào ghi tọa độ; cần khung hình video hoặc dữ liệu game), và phần chơi kiểm trên 2D kèm ảnh. Bài phát lại Chương 1–3 trên 2D (`tests/browser/chapterReplay.spec.ts`) chạy trên CI, nhưng ảnh chụp và ghi thao tác cần chủ dự án chơi.

## Đợt C cơ chế đã chốt (2026-11-19, PLAN mục 108/109/115/118/119)

- **B05 Bảo vệ mục tiêu (mục 108):** mục tiêu chương `protect` (`protectUnitId` + `surviveTurns`): quân được bảo vệ chết thì thua; sống sót qua số lượt quy định hoặc diệt hết địch thì thắng.
- **B06 Thoát bản đồ (mục 109):** mục tiêu chương `escape` (`escapeTiles`): quân đứng trên ô thoát có lệnh Escape rời bản đồ; Marth (lord) thoát thì thắng. Quân đã thoát không còn trên bản đồ, không bị địch nhắm, không chắn đường.
- **Q04 Độ khó (mục 115):** 3 mức Normal/Hard/Lunatic chọn ở màn hình tiêu đề, lưu trong save. Địch được cộng chỉ số khi nạp chương [Giả định]: Hard +4 HP/+2 mọi chỉ số khác, Lunatic +8 HP/+4.
- **Q10 Bản đồ giải đố (mục 118):** mục tiêu chương `puzzle` với 2 dạng [Giả định]: `reach_tile` (quân ta tới ô đích trong `maxTurns` lượt) và `defeat_targets` (hạ các quân đích trong `maxTurns` lượt); quá hạn thì thua.
- **Q12 Bản đồ ngẫu nhiên (mục 119):** mode Random Skirmish ở màn hình tiêu đề: sinh bản đồ 12×10 theo seed (cùng seed cùng bản đồ) — đồng bằng/rừng/núi/đỉnh, sông ngang giữa với 1 cầu, fort + gate phía địch, 2 hàng dưới là bãi triển khai. Quân lấy từ chương test đặt lại vị trí, mục tiêu rout. Save của skirmish chỉ nạp lại được trong cùng phiên [Giả định] (chương sinh lúc chạy).
