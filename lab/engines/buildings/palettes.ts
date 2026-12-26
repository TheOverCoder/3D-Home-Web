// Colours chosen to stand together, one set a building: walls, the second wall, what is painted round the openings, the
// roof, the door, the shutters, the stone at its foot and the flowers. Hebrew names.

export type Palette = { id: string; label: string; wall: string; upper: string; trim: string; roof: string; door: string; accent: string; stone: string; wood: string; flower: string }
const p = (id: string, label: string, wall: string, upper: string, trim: string, roof: string, door: string, accent: string, stone: string, wood: string, flower: string): Palette =>
  ({ id, label, wall, upper, trim, roof, door, accent, stone, wood, flower }) // prettier-ignore

export const PALETTES: Palette[] = [
  // the south: warm plaster, round tiles
  p('honey', 'דבש ותכלת', '#f0dcae', '#e9c98d', '#f7efdc', '#c4683c', '#4c86a0', '#5b93a6', '#c2ae8c', '#7a5636', '#d8453c'),
  p('rose', 'ורוד וירוק', '#e9b496', '#f0d3b4', '#f7ead6', '#b9583a', '#4f6d4c', '#5c7f58', '#bba88b', '#74502f', '#f2efe6'),
  p('ochre', 'אוקר ובורדו', '#e3b365', '#efd39c', '#f5e6c6', '#b05a35', '#7a3230', '#8f4038', '#b7a482', '#6d4a2d', '#e2557f'),
  p('whiteblue', 'לבן וכחול', '#f6f1e6', '#f6f1e6', '#3f7fae', '#3f7fae', '#2f6c9e', '#3f7fae', '#d6cdbd', '#8a6a4a', '#d6337a'),
  p('coral', 'אלמוג', '#e58a6b', '#f1c3a0', '#fbeedb', '#a94e33', '#2f7a78', '#3f8f8a', '#c4b295', '#6f4c30', '#f6e27a'),
  // stone and brick
  p('cotswold', 'אבן חמה', '#d3bb8b', '#e7d8b6', '#f3ead5', '#8f7a5c', '#5d7f86', '#7d9a92', '#b7a076', '#6a4b30', '#d66a8f'),
  p('slate', 'אבן אפורה', '#a7a398', '#d9d3c4', '#f2ede0', '#59636d', '#8a3b36', '#6d8596', '#8d8a82', '#5b4431', '#e6a13c'),
  p('brick', 'לבנים ולבן', '#b4573f', '#efe5d2', '#f5eee0', '#5a4f52', '#2f5a4d', '#35614f', '#a99a86', '#5a3d2a', '#f3ede0'),
  p('oldbrick', 'לבנים וקרם', '#a8604a', '#dcc49c', '#ead9b8', '#75503f', '#3d5a78', '#4d6d8a', '#9c8d78', '#523826', '#e9b53c'),
  // the north: painted boards
  p('falun', 'אדום ולבן', '#a63d30', '#a63d30', '#f7f1e4', '#4d4b4e', '#f0e6cf', '#f7f1e4', '#8b8a86', '#6b4a32', '#f3ede0'),
  p('mustard', 'חרדל ולבן', '#dda93f', '#dda93f', '#fbf5e6', '#4a4f57', '#3f6a63', '#fbf5e6', '#908d86', '#6b4a32', '#c8405a'),
  p('fjord', 'כחול ולבן', '#3f6e8c', '#3f6e8c', '#f6f2e8', '#3f4247', '#c96a3a', '#f6f2e8', '#8c8d8d', '#63452f', '#f0c24a'),
  p('sage', 'מרווה', '#93a888', '#e6e0cb', '#f8f3e6', '#6a5a52', '#a3513c', '#5f7a62', '#9d968a', '#6a4a32', '#efb6c2'),
  p('mint', 'מנטה וקרם', '#a9cfbe', '#f3ecd8', '#fbf7ec', '#8a5a4c', '#d2694a', '#e0795a', '#b5ada0', '#7a5a3c', '#e2557f'),
  p('butter', 'חמאה', '#f2dc9a', '#f6ecd0', '#fdf8ea', '#6f7f74', '#3f7268', '#7ba596', '#b8ae9c', '#7a5a3c', '#e0523f'),
  p('lilac', 'לילך', '#b9a6cc', '#efe6ee', '#fbf6f4', '#5d5470', '#7a4a78', '#8d6ca6', '#a9a2a4', '#6a5044', '#f4d35e'),
  p('sea', 'ים', '#8fbccb', '#f4efe2', '#ffffff', '#5b7687', '#e0644a', '#e8efe8', '#b9b4a8', '#9b8263', '#f3ede0'),
  p('shell', 'צדף', '#f3e9de', '#e9d3c3', '#ffffff', '#7fa0a6', '#4f8fa0', '#79b0b4', '#c7bfb0', '#a48a69', '#ee7f8c'),
  // farms
  p('barnred', 'אסם אדום', '#a8362b', '#8f2e26', '#f4ecdc', '#6b7076', '#8f2e26', '#f4ecdc', '#9a948a', '#6b4a32', '#f0c24a'),
  p('barnwhite', 'אסם לבן', '#efeae0', '#efeae0', '#5b4a3c', '#8c3a30', '#8c3a30', '#8c3a30', '#a19a8e', '#6b4a32', '#d8453c'),
  p('barngreen', 'אסם ירוק', '#5d7a5a', '#4e6a4d', '#f1ead8', '#5b534e', '#f1ead8', '#f1ead8', '#9a948a', '#6b4a32', '#e8b23c'),
  p('oldwood', 'עץ ישן', '#8d7a66', '#a48f77', '#d8c9b0', '#5f5a58', '#6a5442', '#7c6a58', '#928b80', '#5e4a38', '#c98a3a'),
  // the mountains and the woods
  p('alp', 'הרים', '#f3ead8', '#8a5a34', '#6a4226', '#6b4d3a', '#6a4226', '#4d6e4a', '#a39c90', '#6a4226', '#dc3b34'),
  p('chalet', 'בקתה בהרים', '#efe2c6', '#a56f3d', '#7b4c28', '#59524e', '#7b4c28', '#a23b32', '#9b9488', '#7b4c28', '#e2446a'),
  p('logs', 'בולי עץ', '#a4713f', '#8a5c34', '#e6d3ad', '#5a6b4f', '#7a3a2a', '#4f6d4c', '#938b7e', '#6e4727', '#e8a23c'),
  p('darklogs', 'עץ כהה', '#73492b', '#85593a', '#d9b98a', '#4a4543', '#3f5f62', '#a8562f', '#85807a', '#55361f', '#d8453c'),
  // beams
  p('beam', 'קורות וקרם', '#f3e7cc', '#f3e7cc', '#efe3c8', '#a4553a', '#5a3a24', '#4c6a55', '#b0a48f', '#5a3a24', '#d8405a'),
  p('beamrose', 'קורות וורוד', '#e7b7a2', '#f0dcc4', '#f6ead6', '#7a5a4a', '#48617a', '#5d7f8a', '#ab9f8c', '#4e3322', '#f3ede0'),
  p('beamgreen', 'קורות וירוק', '#cfd6b0', '#f1ead0', '#f6f0dc', '#8f4a34', '#6d3f2a', '#7f9a62', '#a99e8a', '#5b3c26', '#e86a5a'),
  // tales
  p('tale', 'אגדה', '#f4e3c0', '#e9c9a4', '#7c4d2e', '#6d5a94', '#3f8a78', '#d2573f', '#b3a78f', '#6a4128', '#f06a9a'),
  p('mushroom', 'פטרייה', '#f7ecd6', '#f1dcc0', '#8a5a38', '#c03f34', '#5a7a3c', '#7c9a4a', '#b8ac96', '#7a4f30', '#f3ede0'),
  p('moss', 'טחב', '#dccfa6', '#c9b98a', '#6d4a2e', '#5f7d46', '#a8512f', '#c98a3a', '#9d957f', '#5e4028', '#e8d25a'),
  // the desert
  p('sand', 'חול', '#dfb27c', '#d6a56c', '#9a6a40', '#c8935c', '#3f8f92', '#3f8f92', '#c39a6a', '#7a5232', '#d6337a'),
  p('terracotta', 'אדמה', '#c98459', '#d99a6c', '#7f4d2e', '#b4703f', '#2f6f86', '#e6c27a', '#b08862', '#6a4228', '#e0523f'),
  p('chalk', 'סיד ומדבר', '#f2e6cf', '#ecd9b8', '#8a6444', '#dcc49c', '#2f7d8c', '#2f7d8c', '#cbb591', '#7a5638', '#d6337a'),
  // the town today
  p('modern', 'היום: לבן ועץ', '#f1eee7', '#b07f4f', '#3a3d42', '#3f4247', '#b5702f', '#3a3d42', '#9d9b97', '#a1703f', '#7f9a62'),
  p('graphite', 'היום: גרפיט', '#53585d', '#c49a68', '#24272b', '#33363a', '#d08a3c', '#24272b', '#8d8c8a', '#a67b4c', '#f0c24a'),
]
export const paletteOf = (id: string) => PALETTES.find((q) => q.id === id)
