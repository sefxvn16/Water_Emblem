# Định dạng màn chơi tự nhập (PLAN mục 179)

Một màn chơi là **một file JSON** đuôi `.stage.json`. File này chứa bản đồ, dữ liệu chương và các nhân vật chỉ dùng trong màn đó. Game kiểm file bằng chính bộ kiểm đang dùng cho các chương có sẵn (`parseStagePackage` trong `Water-Emblem/src/core/data/stagePackage.ts`), nên file nào nạp được thì đúng luật của game. Bộ kiểm dừng ở lỗi đầu tiên và báo rõ trường bị sai, ví dụ `chapter.units[0].position is outside map`.

Màn mẫu: `Water-Emblem/data/stages/sample_ben_do.stage.json` (Bến đò Thanh Khê, 10×8, nội dung tự đặt). Cách nhanh nhất để làm màn mới là chép file này rồi sửa.

## Khung file

```json
{
  "format": "water-emblem-stage",
  "version": 1,
  "map": { },
  "chapter": { },
  "characters": [ ],
  "dialogues": { }
}
```

## `map`: bản đồ

| Trường | Bắt buộc | Ý nghĩa |
|---|---|---|
| `id` | có | Mã bản đồ, phải trùng `chapter.mapId` |
| `name` | có | Tên hiển thị |
| `width`, `height` | có | Số cột, số hàng (số nguyên dương) |
| `grid` | có | Mảng `height` hàng, mỗi hàng `width` ô. Ô ghi mã địa hình trong `data/terrains.json`: `plains`, `road`, `bridge`, `rubble`, `forest`, `mountain`, `sand`, `river`, `sea`, `peak`, `cliff`, `wall`, `gate`, `castle`, `fort`, `village`, `house`, `shop`, `chest`, `door`, `arena`, `ballista` |
| `elevations` | không | Bảng cao độ cùng kích thước `grid`, chỉ dùng để vẽ khối trong bản 3D (đang gác). Không ảnh hưởng chiến đấu: luật lợi thế cao độ (V07) đã bỏ 2026-12-12. Bỏ trống thì bản đồ phẳng |

Tọa độ tính từ góc trên trái: `x` là cột (0 ở bên trái), `y` là hàng (0 ở trên cùng).

## `chapter`: dữ liệu chương

| Trường | Bắt buộc | Ý nghĩa |
|---|---|---|
| `id`, `name` | có | Mã và tên chương |
| `mapId` | có | Mã bản đồ ở trên |
| `lordUnitId` | có | Mã quân chủ tướng phe ta; quân này chết là thua |
| `objective` | có | Điều kiện thắng. `type` là một trong: `defeat_boss` (kèm `bossUnitId`), `rout` (hạ hết địch), `seize` (chủ tướng chiếm ô thành), `protect` (kèm `protectUnitId`, `surviveTurns`), `escape` (kèm `escapeTiles`). Thêm `description` để hiện cho người chơi |
| `units` | có | Danh sách quân, ít nhất một quân (xem dưới) |
| `villages` | không | `{ id, name, position, reward }`; ô phải là `village`. `reward` là `{ "type": "gold", "amount": 500 }` hoặc `{ "type": "item", "itemId": "vulnerary" }` |
| `chests` | không | `{ id, position, reward }`; ô phải là `chest` |
| `doors` | không | `{ id, position }`; ô phải là `door` |
| `reinforcements` | không | `{ id, turn, units }`: viện binh hiện ở cuối pha địch của lượt `turn` |
| `recruitments` | không | `{ speakerUnitId, targetUnitId, maxDistance }`: quân ta nói chuyện để chiêu mộ quân địch |
| `seizeReward` | không | Phần thưởng khi chiếm thành |

Mỗi quân trong `units`:

| Trường | Bắt buộc | Ý nghĩa |
|---|---|---|
| `id` | có | Mã quân, không trùng trong chương |
| `characterId` | có | Mã nhân vật trong `data/characters.json` hoặc trong `characters` của file màn |
| `faction` | có | `player`, `enemy` hoặc `ally` |
| `position` | có | `{ "x": 0, "y": 0 }`, không hai quân chung một ô |
| `weaponId` | có | Vũ khí đang cầm, mã trong `data/items.json`; nhân vật phải đủ hạng vũ khí |
| `name` | không | Tên riêng cho quân này (mặc định lấy tên nhân vật) |
| `level`, `mov` | không | Ghi đè cấp và tầm đi |
| `aiRole` | không | Cho quân địch: `stationary` (đứng yên), `pursue` (truy đuổi), `pillage`, `patrol` (kèm `patrolPoints`), `retreat`, `thief` (cướp làng/rương), `flee` |
| `dropItemId` | không | Vật phẩm rơi khi bị hạ |
| `bossPhases` | không | `[{ "hpPercent": 50, "aiRole": "pursue" }]`: đổi vũ khí hoặc vai trò AI khi máu xuống ngưỡng |

## `characters`: nhân vật riêng của màn

Mỗi dòng có cùng dạng với một dòng trong `data/characters.json`: `id`, `name`, `nameVi`, `title`, `classId` (mã trong `data/classes.json`), `level`, `weaponRanks` (ví dụ `{ "sword": "D" }`), `baseStats` (`hp`, `str`, `mag`, `skill`, `spd`, `lck`, `def`, `res`), `growths` (cùng tám chỉ số, tính theo %), `startingWeapons`, `avatarUrl` (ảnh trong `public/avatars/`, có sẵn các ảnh `generic_*.png`), `isBoss` (không bắt buộc). Mã nhân vật riêng không được trùng mã đã có trong `data/characters.json`; nên đặt tiền tố `stage_`.

## `dialogues`: lời thoại (không bắt buộc)

Cùng dạng với `data/dialogues/*.json`: `chapterId`, `opening` và `ending` (mỗi câu là `{ "speaker": "Trần An", "text": "..." }`, có thể thêm `avatarUrl`), `villages` (lời thoại khi thăm làng, theo mã làng), `recruit_<mã quân>` và `boss_<mã quân>`. Bỏ trống thì game tự tạo một câu mở đầu từ mô tả điều kiện thắng.

## Chơi thử

Trong trình sửa (`/?editor`), khi khung trạng thái báo hợp lệ, bấm **Chơi thử**: game mở màn đang sửa ở thẻ mới. Màn chỉ sống trong thẻ đó, không ghi vào dữ liệu game.

## Giới hạn hiện tại

- Bộ kiểm báo từng lỗi một; sửa xong lỗi đầu thì chạy lại để thấy lỗi tiếp.
- Lưu game khi đang chơi màn tự nhập không nạp lại được ở phiên sau, vì màn không nằm trong dữ liệu game.
- Màn tự nhập không tự vào chuỗi chương của game; thắng xong chỉ có nút chơi lại.
