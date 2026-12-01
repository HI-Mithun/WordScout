import type { Extension } from '@tiptap/core'
import type { Plugin, PluginKey } from '@tiptap/pm/state'

export interface BengaliInputOptions {
  isBengaliMode: () => boolean
  onToggleLanguage: () => void
}

export interface PendingLatinInput {
  from: number
  to: number
  text: string
  rendered?: string
  dots?: number
}

export const bengaliInputKey: PluginKey<PendingLatinInput | null>

export function createBengaliInputPlugin(
  options: BengaliInputOptions,
): Plugin<PendingLatinInput | null>

export const BengaliInput: Extension<BengaliInputOptions, Record<string, never>>
