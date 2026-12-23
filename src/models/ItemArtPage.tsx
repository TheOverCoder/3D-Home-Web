import { useEffect, useState, type CSSProperties } from 'react'
import { PRODUCE, type ProduceId } from '../farm/data'
import type { PictureId } from '../farm/icons'
import { GARMENTS } from '../farm/outfit'
import { SHOP } from '../farm/decor'
import { SKINS } from '../farm/skins'
import { loadSolids } from '../lib/sculpt'
import { ITEM_IDS, SHOP_ART_KINDS, SKIN_ART, renderGarmentArt, renderItemArt, renderShopArt, renderSkinArt } from './itemArt'

// The item pictures drawn from the models (open the site with ?items): each at the size the panels show it, on
// the paper, on the dark chip, and small, as in a chip — the sizes a picture has to read at.
// `scripts/render-item-art.mjs` saves them from here (`window.__itemArt`). `?items=plum_cake,garden-bell` draws only
// those named (goods and the shop's kinds; no garment, no skin).

const page: CSSProperties = { position: 'fixed', inset: 0, overflow: 'auto', padding: 16, background: 'var(--paper)', color: 'var(--ink)', font: '500 15px var(--font-text)' }
const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }
const card: CSSProperties = { margin: 0, padding: 10, display: 'grid', justifyItems: 'center', gap: 6, borderRadius: 'var(--r-card)', background: 'var(--paper-2)' }
const dark: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 10px', borderRadius: 999, background: 'var(--night)' }

export function ItemArtPage() {
  const [items, setItems] = useState<[PictureId, string][]>([])
  const [clothes, setClothes] = useState<[string, string][]>([])
  const [shop, setShop] = useState<[string, string][]>([])
  const [skins, setSkins] = useState<[string, string][]>([])
  useEffect(() => {
    const size = Number(new URLSearchParams(location.search).get('size')) || 256
    const only = (new URLSearchParams(location.search).get('items') ?? '').split(',').filter(Boolean)
    const wanted = (id: string) => !only.length || only.includes(id)
    const out = {} as Record<PictureId, string>
    for (const id of ITEM_IDS.filter(wanted)) out[id] = renderItemArt(id, size)
    // the wardrobe's garments, smaller (a tile in its sheet)
    const worn: Record<string, string> = {}
    for (const g of only.length ? [] : GARMENTS) worn[g.id] = renderGarmentArt(g)
    // the farm shop's decoration and fruit plants (the edit mode's shop)
    const sold: Record<string, string> = {}
    for (const k of SHOP_ART_KINDS.filter(wanted)) sold[k] = renderShopArt(k)
    // the animals' tools' skins (the coops are cut with the solid engine: once it has loaded); the pictures are handed
    // to the script all together, last
    void loadSolids().then(() => {
      const skin: Record<string, string> = {}
      for (const [k, s] of only.length ? [] : SKIN_ART) skin[`${k}-${s}`] = renderSkinArt(k, s)
      const w = window as unknown as { __itemArt: Record<string, string>; __garmentArt: Record<string, string>; __shopArt: Record<string, string>; __skinArt: Record<string, string> }
      w.__garmentArt = worn
      w.__shopArt = sold
      w.__skinArt = skin
      w.__itemArt = out
      setItems(Object.entries(out) as [PictureId, string][])
      setClothes(Object.entries(worn))
      setShop(Object.entries(sold))
      setSkins(Object.entries(skin))
    })
  }, [])
  return (
    <main style={page}>
      <h1 style={{ margin: '0 0 12px', font: '600 26px var(--font-display)' }}>Item pictures</h1>
      <div style={grid}>
        {items.map(([id, url]) => (
          <figure key={id} style={card}>
            <img src={url} alt="" width={128} height={128} />
            <span style={dark}>
              <img src={url} alt="" width={40} height={40} />
              <img src={url} alt="" width={24} height={24} />
            </span>
            <figcaption>{PRODUCE.find((p) => p.id === (id as ProduceId))?.name ?? id}</figcaption>
          </figure>
        ))}
      </div>
      <h1 style={{ margin: '20px 0 12px', font: '600 26px var(--font-display)' }}>The farm shop</h1>
      <div style={grid}>
        {shop.map(([id, url]) => (
          <figure key={id} style={card}>
            <img src={url} alt="" width={96} height={96} />
            <figcaption>{SHOP[id as keyof typeof SHOP]?.name ?? id}</figcaption>
          </figure>
        ))}
      </div>
      <h1 style={{ margin: '20px 0 12px', font: '600 26px var(--font-display)' }}>The tools' skins</h1>
      <div style={grid}>
        {skins.map(([id, url]) => {
          const [kind, style] = id.split('-') as [keyof typeof SKINS, 'a' | 'b' | 'c']
          return (
            <figure key={id} style={card}>
              <img src={url} alt="" width={96} height={96} />
              <figcaption>{SKINS[kind]?.[style]?.name ?? id}</figcaption>
            </figure>
          )
        })}
      </div>
      <h1 style={{ margin: '20px 0 12px', font: '600 26px var(--font-display)' }}>Garments</h1>
      <div style={grid}>
        {clothes.map(([id, url]) => (
          <figure key={id} style={card}>
            <img src={url} alt="" width={96} height={96} />
            <figcaption>
              {GARMENTS.find((g) => g.id === id)?.name} · {GARMENTS.find((g) => g.id === id)?.level}
            </figcaption>
          </figure>
        ))}
      </div>
    </main>
  )
}
