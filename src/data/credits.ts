// Shown in the intro. Anything under CC-BY (e.g. a Sketchfab house) REQUIRES attribution — add it here.
export interface Credit {
  what: string
  by: string
  license: string
  url?: string
}

export const CREDITS: Credit[] = [
  {
    what: 'Glam Velvet Sofa (living-room sofa)',
    by: 'Wayfair, LLC — Khronos glTF Sample Assets',
    license: 'CC BY 4.0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa',
  },
  {
    what: 'Sheen Chair (living-room armchair)',
    by: 'Wayfair, LLC — Khronos glTF Sample Assets',
    license: 'CC0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair',
  },
  {
    what: 'Diffuse Transmission Plant (living-room plant)',
    by: 'Darmstadt Graphics Group GmbH — Khronos glTF Sample Assets',
    license: 'CC BY 4.0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/DiffuseTransmissionPlant',
  },
  {
    what: 'Chair Damask Purplegold (bedroom accent chair)',
    by: 'Wayfair, LLC (Eric Chadwick) — Khronos glTF Sample Assets',
    license: 'CC BY 4.0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChairDamaskPurplegold',
  },
  {
    what: 'Specular Silk Pouf (living-room footstool)',
    by: 'Wayfair, LLC (Eric Chadwick) — Khronos glTF Sample Assets',
    license: 'CC BY 4.0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SpecularSilkPouf',
  },
  {
    what: 'Teacup and saucer (coffee table)',
    by: 'Poly Haven, Eric Chadwick — Khronos glTF Sample Assets',
    license: 'CC0',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/DiffuseTransmissionTeacup',
  },
  { what: 'Water Bottle (studio desk)', by: 'Microsoft — Khronos glTF Sample Assets', license: 'CC0', url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/WaterBottle' },
  { what: 'Blouberg Sunrise 2 HDRI (lighting)', by: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/blouberg_sunrise_2' },
  { what: 'Fabric Pattern 07 normal map (woven fabrics)', by: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/fabric_pattern_07' },
  { what: 'Inter typeface (3D labels), via @pmndrs/assets', by: 'The Inter Project Authors', license: 'SIL OFL 1.1', url: 'https://rsms.me/inter/' },
  {
    what: 'Fluent Emoji 3D (interface art: coin, basket, shop and menu pictures, the orders clipboard, the tractor, the surprise gift, the XP crystal, the market, the manager and the contractor, the times of day, the car, the house for sale, its key and the estate agent, the farm news and its events (the newspaper, the clover, the corn, the lightning, the calendar), the calendar of the daily gift and the flame of its streak; the tools of the animals (the nest, the bucket, the scissors) and the premium crown; the farmer who walks a new farm through its first steps, a face for each of his moods (the Fluent farmer with a Fluent smiley for his face: grinning, beaming, star-struck, thinking, smiling, open-mouthed, laughing, winking, exhaling); the app icon; the dairy’s cheese wedge, the jam kettle’s pot and the beehive’s bee)',
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
  { what: 'Phosphor Icons (interface glyphs)', by: 'Phosphor Icons', license: 'MIT', url: 'https://phosphoricons.com' },
  {
    what: 'Fluent Emoji 3D (the neighbours: the mailbox, the love letter, the envelope, the red heart, the birthday cake)',
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
  { what: 'Fredoka and Nunito typefaces', by: 'The Fredoka Project Authors; The Nunito Project Authors', license: 'SIL OFL 1.1', url: 'https://fonts.google.com/specimen/Fredoka' },
  { what: 'three.js, react-three-fiber, drei, Rapier, ecctrl, three.quarks, meshoptimizer', by: 'their respective authors', license: 'MIT / Apache-2.0' },
  {
    what: 'Fluent Emoji 3D (the farm album’s open book, the season road’s flag, the daily gift’s welcome-back wave)',
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
  {
    what: "Fluent Emoji 3D (the farm's year: the cherry blossom, the snowflake and the rain cloud; paint's palette; the market's café cup and the car park's P)",
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
  {
    what: "Fluent Emoji 3D (the house's computer's apps: the rising chart, the light bulb, the ledger, the bar chart)",
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
  {
    what: 'Fluent Emoji 3D (the race in the farm album: the stopwatch of its best time and its three medals)',
    by: 'Microsoft Corporation',
    license: 'MIT',
    url: 'https://github.com/microsoft/fluentui-emoji',
  },
]
