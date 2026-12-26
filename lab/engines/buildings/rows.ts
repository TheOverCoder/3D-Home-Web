import type { Row, Values } from '../base/rows'
import { PALETTES } from './palettes'

// What a building can be told. Its kind says what it is for; its shape, walls, roof and the rest go with any of them.

const is = (...k: string[]) => (v: Values) => k.includes(v.kind as string) // prettier-ignore
const not = (...k: string[]) => (v: Values) => !k.includes(v.kind as string) // prettier-ignore
export const ROUND = ['tower', 'mill', 'light', 'silo', 'dove']
/** Kinds with a plan to choose, with windows, with a front. */
const planned = is('house', 'shop', 'barn', 'hall', 'water')
const lived = is('house', 'shop', 'row', 'water', 'hall', 'tower', 'shed', 'mill', 'barn', 'light')
const boxed = not(...ROUND)
const plain = not('green', 'pav')
const pitched = (v: Values) => !['flat', 'dome'].includes(v.roof as string) && !['light', 'mill', 'silo'].includes(v.kind as string)
const own = (v: Values) => v.palette === 'own'
const colour = (key: string, label: string, pick: (p: (typeof PALETTES)[number]) => string): Row => {
  const from = [...new Set(PALETTES.map(pick))]
  return { key, label, group: 'צבעים', kind: 'colour', from, usual: from[0], when: own }
}

export const ROWS: Row[] = [
  { key: 'kind', label: 'סוג', group: 'הבניין', kind: 'choice', usual: 'house', options: [['house', 'בית'], ['shop', 'חנות'], ['row', 'בתים צמודים'], ['barn', 'אסם'], ['shed', 'מחסן קטן'], ['hall', 'אולם'], ['tower', 'מגדל'], ['mill', 'טחנת רוח'], ['water', 'טחנת מים'], ['light', 'מגדלור'], ['dove', 'שובך'], ['silo', 'סילו'], ['green', 'חממה'], ['pav', 'ביתן']] }, // prettier-ignore
  { key: 'plan', label: 'צורה', group: 'הבניין', kind: 'choice', usual: 'box', when: planned, options: [['box', 'מלבן'], ['ell', 'ר׳'], ['tee', 'חזית בולטת'], ['pair', 'שתי כנפיים'], ['wing', 'אגף נמוך'], ['lean', 'סככה בצד'], ['back', 'חלק אחורי'], ['turret', 'צריח בפינה']] }, // prettier-ignore
  { key: 'mirror', label: 'להפוך צד', group: 'הבניין', kind: 'toggle', usual: false, odds: 0.5 },
  { key: 'wide', label: 'רוחב', group: 'הבניין', kind: 'range', min: 2.4, max: 12, usual: 7, as: 'm' },
  { key: 'deep', label: 'עומק', group: 'הבניין', kind: 'range', min: 2, max: 8, usual: 5, as: 'm', when: boxed },
  { key: 'floors', label: 'קומות', group: 'הבניין', kind: 'range', min: 1, max: 5, usual: 1, step: 1, as: 'n', when: not('green', 'pav', 'shed', 'hall', 'silo', 'barn', 'dove') },
  { key: 'high', label: 'גובה קומה', group: 'הבניין', kind: 'range', min: 2.4, max: 3.4, usual: 2.75, as: 'm' },
  { key: 'base', label: 'גובה הסף', group: 'הבניין', kind: 'range', min: 0, max: 0.9, usual: 0.18, as: 'm', when: not('green', 'silo', 'pav') },
  { key: 'stilts', label: 'גובה העמודים', group: 'הבניין', kind: 'range', min: 0, max: 2.2, usual: 0, as: 'm', when: is('house', 'shed') },
  { key: 'crook', label: 'עקמומיות', group: 'הבניין', kind: 'range', min: 0, max: 1, usual: 0, as: '%' },

  { key: 'roof', label: 'סוג הגג', group: 'גג', kind: 'choice', usual: 'gable', when: not('light', 'silo', 'mill'), options: [['gable', 'שני שיפועים'], ['hip', 'ארבעה שיפועים'], ['half', 'קצה קטום'], ['gambrel', 'גג אסם'], ['mansard', 'גג צרפתי'], ['shed', 'שיפוע אחד'], ['flat', 'שטוח'], ['dome', 'כיפה'], ['steps', 'גמלון מדורג'], ['cone', 'חרוט']] }, // prettier-ignore
  { key: 'cover', label: 'כיסוי', group: 'גג', kind: 'choice', usual: 'slate', when: pitched, options: [['tile', 'רעפים'], ['slate', 'צפחה'], ['shake', 'רעפי עץ'], ['thatch', 'קש'], ['metal', 'פח'], ['boards', 'קרשים'], ['turf', 'עשב']] }, // prettier-ignore
  { key: 'pitch', label: 'שיפוע', group: 'גג', kind: 'range', min: 12, max: 62, usual: 38, as: 'n', when: pitched },
  { key: 'over', label: 'בליטת הגג', group: 'גג', kind: 'range', min: 0.08, max: 1, usual: 0.35, as: 'm', when: (v) => pitched(v) || v.roof === 'flat' },
  {
    key: 'face',
    label: 'גמלון לחזית',
    group: 'גג',
    kind: 'toggle',
    usual: false,
    odds: 0.25,
    when: (v) => is('house', 'shop', 'barn', 'shed', 'row', 'water', 'green')(v) && ['gable', 'half', 'gambrel', 'steps'].includes(v.roof as string),
  },
  { key: 'flare', label: 'שוליים מתרוממים', group: 'גג', kind: 'toggle', usual: false, odds: 0.15, when: pitched },
  { key: 'lace', label: 'תחרה בגמלון', group: 'גג', kind: 'toggle', usual: false, odds: 0.12, when: (v) => boxed(v) && ['gable', 'half', 'gambrel'].includes(v.roof as string) },
  {
    key: 'dormers',
    label: 'חלונות בגג',
    group: 'גג',
    kind: 'range',
    min: 0,
    max: 3,
    usual: 0,
    step: 1,
    as: 'n',
    when: (v) => planned(v) && ['gable', 'hip', 'half', 'gambrel', 'mansard'].includes(v.roof as string),
  },
  { key: 'chimneys', label: 'ארובות', group: 'גג', kind: 'range', min: 0, max: 2, usual: 1, step: 1, as: 'n', when: is('house', 'shop', 'row', 'water', 'shed') },
  { key: 'gutter', label: 'מרזב', group: 'גג', kind: 'toggle', usual: false, odds: 0.3, when: (v) => pitched(v) && boxed(v) },

  { key: 'wall', label: 'קירות', group: 'קירות', kind: 'choice', usual: 'plaster', options: [['plaster', 'טיח'], ['stone', 'אבן'], ['brick', 'לבנים'], ['timber', 'קורות וטיח'], ['boards', 'קרשים עומדים'], ['siding', 'קרשים שוכבים'], ['logs', 'בולי עץ'], ['clay', 'חימר']] }, // prettier-ignore
  { key: 'second', label: 'הקומה השנייה', group: 'קירות', kind: 'choice', usual: 'same', when: (v) => plain(v) && boxed(v), options: [['same', 'אותו דבר'], ['plaster', 'טיח'], ['stone', 'אבן'], ['brick', 'לבנים'], ['timber', 'קורות וטיח'], ['boards', 'קרשים עומדים'], ['siding', 'קרשים שוכבים']] }, // prettier-ignore
  { key: 'jetty', label: 'קומה בולטת', group: 'קירות', kind: 'range', min: 0, max: 0.4, usual: 0, as: 'm', when: (v) => is('house', 'shop', 'water')(v) && (v.floors as number) > 1 },
  { key: 'plinth', label: 'בסיס אבן', group: 'קירות', kind: 'range', min: 0, max: 1, usual: 0.35, as: 'm', when: plain },
  {
    key: 'corners',
    label: 'פינות',
    group: 'קירות',
    kind: 'choice',
    usual: 'none',
    when: (v) => boxed(v) && plain(v),
    options: [
      ['none', 'בלי'],
      ['stones', 'אבנים'],
      ['boards', 'קרשים'],
    ],
  },

  { key: 'gap', label: 'מרווח בין חלונות', group: 'חלונות', kind: 'range', min: 1.4, max: 3.4, usual: 2, as: 'm', when: (v) => lived(v) && boxed(v) },
  { key: 'winW', label: 'רוחב חלון', group: 'חלונות', kind: 'range', min: 0.5, max: 1.6, usual: 0.9, as: 'm', when: lived },
  { key: 'winH', label: 'גובה חלון', group: 'חלונות', kind: 'range', min: 0.6, max: 1.7, usual: 1.2, as: 'm', when: lived },
  { key: 'arch', label: 'קשתות', group: 'חלונות', kind: 'toggle', usual: false, odds: 0.18, when: lived },
  {
    key: 'panes',
    label: 'חלוקה',
    group: 'חלונות',
    kind: 'choice',
    usual: 'four',
    when: lived,
    options: [
      ['one', 'שמשה אחת'],
      ['two', 'שתיים'],
      ['four', 'ארבע'],
      ['six', 'שש'],
      ['nine', 'הרבה קטנות'],
    ],
  },
  {
    key: 'round',
    label: 'מסגרת',
    group: 'חלונות',
    kind: 'choice',
    usual: 'boards',
    when: lived,
    options: [
      ['boards', 'קרשים'],
      ['stone', 'אבן'],
      ['lintel', 'קורה'],
      ['sill', 'אדן בלבד'],
      ['none', 'בלי'],
    ],
  },
  {
    key: 'shutters',
    label: 'תריסים',
    group: 'חלונות',
    kind: 'choice',
    usual: 'none',
    when: (v) => lived(v) && boxed(v),
    options: [
      ['none', 'בלי'],
      ['planks', 'קרשים'],
      ['slats', 'שלבים'],
      ['panel', 'חלקים'],
    ],
  },
  { key: 'boxes', label: 'אדניות', group: 'חלונות', kind: 'toggle', usual: false, odds: 0.3, when: (v) => lived(v) && boxed(v) },
  { key: 'eye', label: 'חלון בגמלון', group: 'חלונות', kind: 'choice', usual: 'win', when: (v) => boxed(v) && plain(v) && ['gable', 'half', 'gambrel'].includes(v.roof as string), options: [['none', 'בלי'], ['win', 'חלון'], ['round', 'עגול'], ['hatch', 'פתח לעליית הגג']] }, // prettier-ignore

  {
    key: 'door',
    label: 'דלת',
    group: 'חזית',
    kind: 'choice',
    usual: 'planks',
    when: not('green', 'silo', 'pav', 'dove'),
    options: [
      ['planks', 'קרשים'],
      ['panel', 'חלקים'],
      ['glass', 'חלון בדלת'],
      ['double', 'כפולה'],
      ['barn', 'שער אסם'],
    ],
  },
  { key: 'doorArch', label: 'קשת בדלת', group: 'חזית', kind: 'range', min: 0, max: 1, usual: 0, as: '%', when: not('green', 'silo', 'pav', 'dove') },
  { key: 'doorAt', label: 'מקום הדלת', group: 'חזית', kind: 'range', min: -1, max: 1, usual: 0, as: 'n', when: (v) => is('house', 'shop', 'barn', 'shed', 'water')(v) },
  {
    key: 'porch',
    label: 'כניסה',
    group: 'חזית',
    kind: 'choice',
    usual: 'none',
    when: (v) => is('house', 'shop', 'shed', 'water', 'hall')(v),
    options: [
      ['none', 'פתוחה'],
      ['hood', 'גגון'],
      ['porch', 'מרפסת כניסה'],
      ['veranda', 'מרפסת לכל הרוחב'],
    ],
  },
  { key: 'rail', label: 'מעקה', group: 'חזית', kind: 'choice', usual: 'pickets', when: (v) => ['porch', 'veranda'].includes(v.porch as string) || !!v.balcony || (v.stilts as number) > 0.3 || v.kind === 'pav', options: [['pickets', 'שלבים'], ['cross', 'איקסים'], ['bars', 'קורות'], ['boards', 'קרשים']] }, // prettier-ignore
  { key: 'balcony', label: 'מרפסת למעלה', group: 'חזית', kind: 'toggle', usual: false, odds: 0.2, when: (v) => is('house', 'shop', 'row')(v) && (v.floors as number) > 1 },
  { key: 'awning', label: 'סוכך', group: 'חזית', kind: 'toggle', usual: true, odds: 0.7, when: is('shop') },
  { key: 'sign', label: 'שלט', group: 'חזית', kind: 'toggle', usual: true, odds: 0.8, when: is('shop') },
  { key: 'lamp', label: 'מנורה ליד הדלת', group: 'חזית', kind: 'toggle', usual: true, odds: 0.7, when: not('green', 'silo', 'pav', 'dove') },

  {
    key: 'climb',
    label: 'צמח מטפס',
    group: 'מסביב',
    kind: 'choice',
    usual: 'none',
    when: plain,
    options: [
      ['none', 'בלי'],
      ['ivy', 'קיסוס'],
      ['flowers', 'פורח'],
    ],
  },
  { key: 'grown', label: 'כמה הוא גדל', group: 'מסביב', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%', when: (v) => plain(v) && v.climb !== 'none' },
  { key: 'yard', label: 'חפצים ליד הקיר', group: 'מסביב', kind: 'range', min: 0, max: 1, usual: 0.4, as: '%', when: plain },

  { key: 'palette', label: 'ערכת צבעים', group: 'צבעים', kind: 'choice', usual: 'honey', options: [...PALETTES.map((q): [string, string] => [q.id, q.label]), ['own', 'בחירה שלי']] },
  colour('cWall', 'קירות', (q) => q.wall),
  colour('cUpper', 'קיר שני', (q) => q.upper),
  colour('cTrim', 'מסגרות', (q) => q.trim),
  colour('cRoof', 'גג', (q) => q.roof),
  colour('cDoor', 'דלת', (q) => q.door),
  colour('cAccent', 'תריסים ובד', (q) => q.accent),
  colour('cStone', 'אבן', (q) => q.stone),
  colour('cWood', 'עץ', (q) => q.wood),
  colour('cFlower', 'פרחים', (q) => q.flower),
]
