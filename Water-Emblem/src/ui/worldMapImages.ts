// World map pictures. A content pack can swap them (PLAN item 183).
export const WORLD_MAP_IMAGES: Record<string, string> = {
  world_map: '/maps/world_map_archanea_4x.png',
  world_map_illustrated: '/maps/world_map_archanea_illustrated.jpg',
};

/** Portrait and caption shown for a region's ruler or key figure. A content pack can change both. */
export const REGION_PORTRAITS: Record<string, { image: string; title: string }> = {
  talys: { image: '/avatars/marth.png', title: 'Prince Marth (Exiled in Talys)' },
  galder: { image: '/avatars/gomer.png', title: 'Gomer (Galder Pirate Chieftain)' },
  devil_mountain: { image: '/avatars/hyman.png', title: 'Hyman (Samsoian Bandit Leader)' },
  aurelis: { image: '/avatars/hardin.png', title: 'Prince Hardin (Leader of the Wolfguard)' },
  altea: { image: '/avatars/marth.png', title: 'Prince Marth (Rightful Heir of Altea)' },
  gra: { image: '/avatars/jiol.png', title: 'King Jiol (Traitor King of Gra)' },
  grust: { image: '/avatars/camus.png', title: 'General Camus (The Sable Knight)' },
  macedon: { image: '/avatars/michalis.png', title: 'King Michalis (The Dracoknight King)' },
  khadein: { image: '/avatars/gotoh.png', title: 'Archsage Gotoh (The White Sage)' },
  archanea: { image: '/avatars/nyna.png', title: 'Princess Nyna (Heiress of Archanea)' },
  dolhr: { image: '/avatars/medeus.png', title: 'Shadow Dragon Medeus (Emperor of Dolhr)' },
};
