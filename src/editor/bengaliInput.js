import { Extension } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import {
  Plugin,
  PluginKey,
  TextSelection,
} from '@tiptap/pm/state'

import { convertAvroPhonetic } from '../engine/avro/avro.js'

const AVRO_INPUT = /^[A-Za-z0-9^$:`]+$/u
const PUNCTUATION_BOUNDARY = /^[ \t.,;:!?()[\]{}'"“”‘’…—–/-]+$/u

export const bengaliInputKey = new PluginKey('bengaliInput')

function textInRange(state, from, to) {
  return state.doc.textBetween(from, to, '\n', '\n')
}

function pendingMatchesSelection(state, pending, from, to) {
  return Boolean(
    pending &&
    state.selection.empty &&
    state.selection.head === pending.to &&
    from === pending.to &&
    to === pending.to &&
    textInRange(state, pending.from, pending.to) === pending.text,
  )
}

function isTailBackspace(tr, pending, oldState, newState) {
  if (
    !oldState.selection.empty ||
    oldState.selection.head !== pending.to ||
    !newState.selection.empty
  ) {
    return null
  }

  let changesStayInPending = true

  tr.mapping.maps.forEach((stepMap) => {
    stepMap.forEach((oldStart, oldEnd) => {
      if (oldStart < pending.from || oldEnd > pending.to) {
        changesStayInPending = false
      }
    })
  })

  if (!changesStayInPending) {
    return null
  }

  const from = tr.mapping.map(pending.from, -1)
  const to = tr.mapping.map(pending.to, -1)
  const text = textInRange(newState, from, to)

  if (
    newState.selection.head !== to ||
    !AVRO_INPUT.test(text) ||
    text.length >= pending.text.length ||
    !pending.text.startsWith(text)
  ) {
    return null
  }

  return { from, to, text }
}

function insertAtSelection(view, text, pending) {
  const { from, to } = view.state.selection
  const nextTo = from + text.length
  const tr = view.state.tr.insertText(text, from, to)

  tr.setSelection(TextSelection.create(tr.doc, nextTo))
  tr.setMeta(bengaliInputKey, { pending })
  view.dispatch(tr)
}

function commitPending(view, pending, boundary = '') {
  const converted = convertAvroPhonetic(pending.text)
  const replacement = converted + boundary
  const tr = closeHistory(view.state.tr)
    .insertText(replacement, pending.from, pending.to)

  tr.setSelection(
    TextSelection.create(tr.doc, pending.from + replacement.length),
  )
  tr.setMeta(bengaliInputKey, { pending: null })
  view.dispatch(tr)
}

export function createBengaliInputPlugin(options) {
  return new Plugin({
    key: bengaliInputKey,

    state: {
      init() {
        return null
      },

      apply(tr, pending, oldState, newState) {
        const meta = tr.getMeta(bengaliInputKey)

        if (meta) {
          return meta.pending
        }

        if (!pending) {
          return null
        }

        if (tr.docChanged) {
          return isTailBackspace(tr, pending, oldState, newState)
        }

        if (
          !newState.selection.empty ||
          newState.selection.head !== pending.to
        ) {
          return null
        }

        return pending
      },
    },

    props: {
      handleTextInput(view, from, to, text) {
        if (!options.isBengaliMode() || view.composing) {
          return false
        }

        const pending = bengaliInputKey.getState(view.state)
        const canExtend = pendingMatchesSelection(
          view.state,
          pending,
          from,
          to,
        )

        if (AVRO_INPUT.test(text)) {
          const nextPending = canExtend
            ? {
                from: pending.from,
                to: from + text.length,
                text: pending.text + text,
              }
            : {
                from,
                to: from + text.length,
                text,
              }

          insertAtSelection(view, text, nextPending)
          return true
        }

        if (
          canExtend &&
          PUNCTUATION_BOUNDARY.test(text)
        ) {
          commitPending(view, pending, text)
          return true
        }

        return false
      },

      handleKeyDown(view, event) {
        if (
          !event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          event.metaKey ||
          (event.code !== 'Space' && event.key !== ' ') ||
          view.composing ||
          event.isComposing
        ) {
          return false
        }

        event.preventDefault()

        if (!event.repeat) {
          options.onToggleLanguage()
        }

        return true
      },
    },
  })
}

export const BengaliInput = Extension.create({
  name: 'bengaliInput',

  addOptions() {
    return {
      isBengaliMode: () => false,
      onToggleLanguage: () => {},
    }
  },

  addProseMirrorPlugins() {
    return [createBengaliInputPlugin(this.options)]
  },
})
