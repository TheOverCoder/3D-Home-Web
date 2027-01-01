import type { Style } from './kit.mjs'
type Of = 'name' | 'sign' | 'mark'
export type Part =
  | { is: 'space'; wide: boolean }
  | { is: 'text'; of: Of; s: string }
  | { is: 'up' | 'low' | 'root'; as: string; of: Part[] }
  | { is: 'group'; open: string; close: string; of: Part[] }
  | { is: 'over'; as: string; top: Part[]; under: Part[]; topIn?: boolean; underIn?: boolean }
export type Shape = { of: Of; text?: string; x?: number; y?: number; size?: number; bar?: boolean; points?: number[][]; line?: number }
/** how wide, how far up and how far down a text is in the font, at size 1 */
export type Measure = (text: string) => { w: number; up: number; down: number }
export type Laid = { w: number; h: number; em: number; lines: number; wide: number; need: number; shapes: Shape[] }
export const LOOK: { font: string; weight: number; high: number; step: number; most: number; em: { most: number; least: number } }
export function partsOf(text: string): Part[]
export function saidOf(parts: Part[]): string
export function linesOf(parts: Part[]): Part[][]
export function setOf(math: string, measure: Measure, style: Style, pictured?: boolean): Laid
export function formulaSticker(math: string, drawing: string | null, style: Style, size: number): Promise<{ canvas: HTMLCanvasElement; em: number; lines: number }>
