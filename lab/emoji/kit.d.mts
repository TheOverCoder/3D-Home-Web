type Row = { id: string; to: 'look' | 'art' | 'page' | 'maker'; group: string; label: string }
export type Setting = Row &
  (
    | { kind: 'range'; min: number; max: number; step: number; usual: number; as?: '%' }
    | { kind: 'colour'; from: string[]; usual: string }
    | { kind: 'toggle'; usual: boolean }
    | { kind: 'choice'; options: [id: string, label: string][]; usual: string }
    | { kind: 'text'; most: number; usual: string }
  )
export type Style = Record<string, number | string | boolean>
export type Pictures = { art: HTMLImageElement; ground: HTMLImageElement | null }
export const SETTINGS: Setting[]
export const USUAL: Style
export function settled(kept: unknown): Style
export function lookKey(style: Style, to?: Setting['to'][]): string
/** where a drawing is, in its own units */
export type Box = { x: number; y: number; w: number; h: number }
export function roomRound(style: Style): { side: number; top: number; bottom: number }
export function fitOf(box: Box, style: Style): { k: number; x: number; y: number }
export function boxOf(drawing: string): Promise<Box>
export function stickerOf(drawing: string, style: Style, size: number): Promise<HTMLCanvasElement>
export function artOf(drawing: string, style: Style, size: number, box: Box): { art: string; ground: string }
/** shapes, as the text inside an svg */
export type Shapes = { art: string; ground: string }
export function litOf(shapes: Shapes, style: Style, size: number, wide?: number): Shapes
export function placed(drawing: string, at: { k: number; x: number; y: number }): Shapes
export function pictureOf(svg: string): Promise<HTMLImageElement | null>
export function paint(from: Pictures, style: Style, size: number, across?: number): HTMLCanvasElement
export function sheetOf(drawings: string[], style: Style, at: { cell: number; cols: number }, resting?: () => Promise<void>): Promise<HTMLCanvasElement>
