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
  const isDecimal = /^\d+\.\d+$/u.test(pending.text)
  const replacement = isDecimal
    ? pending.text + (boundary.includes('.')
      ? convertAvroPhonetic(boundary)
      : boundary)
    : boundary.includes('.')
      ? convertAvroPhonetic(pending.text + boundary)
      : convertAvroPhonetic(pending.text) + boundary
  const tr = closeHistory(view.state.tr)
    .insertText(replacement, pending.from, pending.to)

  tr.setSelection(
    TextSelection.create(tr.doc, pending.from + replacement.length),
  )
  const periodCandidate = boundary === '.' && !isDecimal
    ? {
        from: pending.from,
        to: pending.from + replacement.length,
        text: pending.text,
        rendered: replacement,
        dots: 1,
      }
    : null
  tr.setMeta(bengaliInputKey, { pending: periodCandidate })
  view.dispatch(tr)
}

function extendPeriodCandidate(view, candidate) {
  const dots = candidate.dots + 1
  const rendered = convertAvroPhonetic(
    candidate.text + '.'.repeat(dots),
  )
  const tr = view.state.tr.insertText(
    rendered,
    candidate.from,
    candidate.to,
  )
  const nextTo = candidate.from + rendered.length

  tr.setSelection(TextSelection.create(tr.doc, nextTo))
  tr.setMeta(bengaliInputKey, {
    pending: dots < 3
      ? {
          ...candidate,
          to: nextTo,
          rendered,
          dots,
        }
      : null,
  })
  view.dispatch(tr)
}

function matchesPeriodCandidate(state, candidate, from, to) {
  return Boolean(
    candidate?.rendered &&
    state.selection.empty &&
    state.selection.head === candidate.to &&
    from === candidate.to &&
    to === candidate.to &&
    textInRange(state, candidate.from, candidate.to) === candidate.rendered,
  )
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
        if (matchesPeriodCandidate(view.state, pending, from, to)) {
          if (text === '.' && pending.dots < 3) {
            extendPeriodCandidate(view, pending)
            return true
          }
        }

        const canExtend = pendingMatchesSelection(
          view.state,
          pending,
          from,
          to,
        )

        // Keep a period after digits in the pending buffer until the next
        // character tells us whether it is a decimal point. A complete
        // decimal is inserted verbatim by commitPending.
        if (
          text === '.' &&
          canExtend &&
          /^\d+$/u.test(pending.text)
        ) {
          insertAtSelection(view, text, {
            from: pending.from,
            to: from + text.length,
            text: pending.text + text,
          })
          return true
        }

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

        if (!pending && /^\.{1,3}$/u.test(text)) {
          const before = view.state.doc.textBetween(
            Math.max(0, from - 1),
            from,
          )
          const after = view.state.doc.textBetween(
            to,
            Math.min(view.state.doc.content.size, to + 1),
          )

          if (text === '.' && /^\d$/u.test(before) && /^\d$/u.test(after)) {
            return false
          }

          const converted = convertAvroPhonetic(text)
          const periodCandidate = text === '.'
            ? {
                from,
                to: from + converted.length,
                text: '',
                rendered: converted,
                dots: 1,
              }
            : null
          insertAtSelection(view, converted, periodCandidate)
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
