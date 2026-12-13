# Growth rate tạm theo FE12 (PLAN mục 224)

> **TẠM THỜI.** Chủ dự án chốt ngày 2026-12-13: "cứ lấy tạm của từng nhân vật trong FE12, để tôi tham khảo cách cân bằng game trước đã". Đây là số tham khảo, sẽ được thay bằng số riêng của game. Sửa trong `data/characters.json` (`personalGrowths`) hoặc trên trang quản trị ở ô "Tăng trưởng riêng (%)" của nhân vật.

Cách tính trong game giống FE11/FE12: tỉ lệ tăng khi lên cấp = tăng trưởng riêng + tăng trưởng của lớp hiện tại (thấp nhất 0). Tăng trưởng riêng ở đây = **tổng FE12** của nhân vật trừ tăng trưởng lớp khởi đầu trong game, nên ở lớp khởi đầu tổng khớp đúng FE12. Khi thăng hoặc đổi lớp, tổng đổi theo lớp mới.

Thứ tự cột: HP/Str/Mag/Skl/Spd/Lck/Def/Res.

| Nhân vật | Lớp khởi đầu | Tổng (FE12) | Riêng (trong data) | Nguồn |
|---|---|---|---|---|
| Marth (`marth`) | lord | 90/60/0/65/65/80/30/5 | 50/45/10/45/45/80/25/10 | [Marth](https://fireemblemwiki.org/wiki/Marth) |
| Caeda (`caeda`) | pegasus_knight | 60/30/0/80/95/80/25/10 | 30/20/15/60/70/80/15/10 | [Caeda](https://fireemblemwiki.org/wiki/Caeda) |
| Cain (`cain`) | cavalier | 90/40/0/70/70/70/35/5 | 50/25/10/45/60/70/20/10 | [Cain](https://fireemblemwiki.org/wiki/Cain) |
| Abel (`abel`) | cavalier | 100/60/0/60/60/40/40/5 | 60/45/10/35/50/40/25/10 | [Abel](https://fireemblemwiki.org/wiki/Abel) |
| Draug (`draug`) | knight | 80/40/0/50/50/40/55/0 | 20/25/15/30/50/40/25/10 | [Draug](https://fireemblemwiki.org/wiki/Draug) |
| Gordin (`gordin`) | archer | 70/40/0/40/40/50/30/0 | 30/30/10/20/10/50/20/10 | [Gordin](https://fireemblemwiki.org/wiki/Gordin) |
| Ogma (`ogma`) | mercenary | 100/60/0/55/50/60/25/5 | 50/40/20/30/30/60/15/15 | [Ogma](https://fireemblemwiki.org/wiki/Ogma) |
| Barst (`barst`) | fighter | 100/70/0/60/40/50/25/0 | 30/30/20/35/30/50/20/15 | [Barst](https://fireemblemwiki.org/wiki/Barst) |
| Bord (`bord`) | fighter | 100/65/0/65/30/45/20/0 | 30/25/20/40/20/45/15/15 | [Bord](https://fireemblemwiki.org/wiki/Bord) |
| Cord (`cord`) | fighter | 100/60/0/40/50/50/20/0 | 30/20/20/15/40/50/15/15 | [Cord](https://fireemblemwiki.org/wiki/Cord) |
| Castor (`castor`) | hunter | 70/50/0/50/50/30/15/0 | 30/30/15/35/25/30/10/15 | [Castor](https://fireemblemwiki.org/wiki/Castor) |
| Darros (`darros`) | pirate | 100/65/0/40/50/40/30/0 | 30/35/20/25/20/40/30/15 | [Darros](https://fireemblemwiki.org/wiki/Darros) |
| Wrys (`wrys`) | curate | 30/0/30/30/30/50/5/50 | 10/15/20/15/10/50/15/20 | [Wrys](https://fireemblemwiki.org/wiki/Wrys) |
| Navarre (`navarre`) | mercenary | 90/45/0/50/70/70/20/5 | 40/25/20/25/50/70/10/15 | [Navarre](https://fireemblemwiki.org/wiki/Navarre) |
| Julian (`julian`) | thief | 80/70/0/60/70/80/40/0 | 50/60/20/30/30/80/35/10 | [Julian](https://fireemblemwiki.org/wiki/Julian) |
| Lena (`lena`) | sister | 35/0/35/35/30/60/15/50 | 15/15/25/20/10/60/25/20 | [Lena](https://fireemblemwiki.org/wiki/Lena) |
| Tiki (`tiki`) | manakete | 90/50/20/80/80/90/20/5 | 40/30/10/50/60/90/10/15 | [Tiki](https://fireemblemwiki.org/wiki/Tiki) |
| Feena (`feena`) | dancer | 60/60/0/80/90/80/15/5 | 30/50/20/50/50/80/10/15 | [Phina](https://fireemblemwiki.org/wiki/Phina) |
| Xane (`xane`) | chameleon | 60/40/0/20/50/40/30/5 | 20/10/20/-10/20/40/15/20 | [Xane](https://fireemblemwiki.org/wiki/Xane) |

Ghi chú:
- **Jagen** không có trong FE12 (không chơi được), giữ số FE11 cũ.
- **Lena:** dùng hàng Cleric của FE12 (35/0/35/35/30/60/15/50) vì trong game Lena là Sister; FE12 còn hàng Bishop khi gia nhập ở Endgame.
- **Abel:** FE12 gia nhập là Paladin; growth lớp Cavalier và Paladin của FE12 bằng nhau nên tổng không đổi.
- Quân địch không có tăng trưởng riêng, vẫn dùng `growths` của từng mục.

Tăng trưởng lớp chỉnh theo FE12 ở mục 224: Fighter, Marauder (đối ứng Warrior), Pirate, Berserker, Mercenary, Hero, Blade Dancer (đối ứng Swordmaster), Dragon Knight (HP 30), Dancer, Enchantress. Mỗi lớp ghi nguồn ở trường `growthSource` trong `data/classes.json`.
