// Words on screens that are written into the code rather than the game data
// (PLAN item 183). A content pack can replace each one by its id; screens read
// them from here, so the admin page can change them without touching code.

/** Default text for each id, as the game ships it. Changed in place by the content pack. */
export const UI_TEXTS: Record<string, string> = {
  title_subtitle: 'Tactical RPG Engine • Tribute to Fire Emblem: Mystery of the Emblem',
  book_select_intro: 'Experience the two legendary sagas across the continent of Archanea.',
  book1_title: 'Book 1: The Dark Dragon and the Blade of Light',
  book1_story: 'With his homeland of Altea fallen to the Dolhr Empire, Prince Marth and his loyal knights seek refuge on the island kingdom of Talys. Two years later, when pirates strike the island, Marth embarks on an epic campaign to liberate Archanea from the Shadow Dragon Medeus.',
  book2_title: 'Book 2: The Mystery of the Emblem',
  book2_story: 'One year after peace is restored, Hardin is crowned Emperor of Archanea but gradually succumbs to a sinister darkness. Marth is forced to take up arms once more, collecting the twelve Starsphere shards to restore the legendary Shield of Seals.',
  title_world_map_button: 'CONTINENT OF ARCHANEA (WORLD MAP)',
  world_map_title: 'The Continent of Archanea',
  world_map_subtitle: 'Fire Emblem: Mystery of the Emblem — The War of Shadows',
  world_map_button: 'View Continent of Archanea World Map',
  world_map_pixel_button: '🎮 FE3 Pixel Map',
  world_map_pixel_hint: 'SNES Fire Emblem 3 In-Game Pixel Map',
  world_map_illustrated_hint: 'Detailed Archanea Illustrated Lore Map',
  world_map_legend_current: 'Current Marth Campaign Theater',
  game_over_line1: 'Prince Marth has fallen in battle...',
  game_over_line2: 'The kingdom of Altea has lost all hope.',
  settings_chapter_01: '🗺️ Chapter 1: Marth Embarks (30x13)',
  settings_chapter_02: '🗺️ Chapter 2: The Pirates of Galder (30x15)',
  settings_chapter_03: '🗺️ Chapter 3: The Devil Mountain (30x20)',
  forecast_attack: 'Attack',
  forecast_cancel: 'Cancel',
  phase_player: 'Player Phase',
  phase_enemy: 'Enemy Phase',
};

/** Where each text shows, for the admin page. */
export const UI_TEXT_PLACES: Record<string, string> = {
  title_subtitle: 'Màn hình tiêu đề: dòng nhỏ dưới tên game',
  book_select_intro: 'Chọn sách: dòng giới thiệu',
  book1_title: 'Chọn sách: tên Sách 1',
  book1_story: 'Chọn sách: tóm tắt Sách 1',
  book2_title: 'Chọn sách: tên Sách 2',
  book2_story: 'Chọn sách: tóm tắt Sách 2',
  title_world_map_button: 'Màn hình tiêu đề: nút mở bản đồ thế giới',
  world_map_title: 'Bản đồ thế giới: tiêu đề (tên lục địa)',
  world_map_subtitle: 'Bản đồ thế giới: dòng phụ',
  world_map_button: 'Cài đặt: chữ gợi ý ở nút Bản đồ thế giới',
  world_map_pixel_button: 'Bản đồ thế giới: nút chọn bản đồ điểm ảnh',
  world_map_pixel_hint: 'Bản đồ thế giới: chữ gợi ý nút bản đồ điểm ảnh',
  world_map_illustrated_hint: 'Bản đồ thế giới: chữ gợi ý nút bản đồ vẽ tay',
  world_map_legend_current: 'Bản đồ thế giới: chú thích ngôi sao vàng',
  game_over_line1: 'Thua trận: dòng 1',
  game_over_line2: 'Thua trận: dòng 2',
  settings_chapter_01: 'Cài đặt: tên lựa chọn Chương 1',
  settings_chapter_02: 'Cài đặt: tên lựa chọn Chương 2',
  settings_chapter_03: 'Cài đặt: tên lựa chọn Chương 3',
  forecast_attack: 'Bảng dự báo: nút Tấn công',
  forecast_cancel: 'Bảng dự báo: nút Huỷ',
  phase_player: 'Dải chuyển lượt: lượt quân ta',
  phase_enemy: 'Dải chuyển lượt: lượt địch',
};
