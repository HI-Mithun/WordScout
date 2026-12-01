import assert from 'node:assert/strict'
import { test } from 'node:test'

import { history, redo, undo } from '@tiptap/pm/history'
import { Schema } from '@tiptap/pm/model'
import { EditorState, TextSelection } from '@tiptap/pm/state'

import {
  bengaliInputKey,
  createBengaliInputPlugin,
} from '../src/editor/bengaliInput.js'

const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: { content: 'text*', group: 'block' },
    text: {},
  },
})

function documentWithText(text) {
  return schema.node('doc', null, [
    schema.node('paragraph', null, text ? schema.text(text) : null),
  ])
}

function createHarness({ text = '', bengali = true } = {}) {
  let isBengali = bengali
  let toggleCount = 0
  const plugin = createBengaliInputPlugin({
    isBengaliMode: () => isBengali,
    onToggleLanguage: () => {
      isBengali = !isBengali
      toggleCount += 1
    },
  })
  const doc = documentWithText(text)
  const selection = TextSelection.create(doc, doc.content.size - 1)
  const state = EditorState.create({
    schema,
    doc,
    selection,
    plugins: [history(), plugin],
  })
  const view = {
    state,
    composing: false,
    dispatch(transaction) {
      this.state = this.state.apply(transaction)
    },
  }

  return {
    plugin,
    view,
    isBengali: () => isBengali,
    toggleCount: () => toggleCount,
    setBengali: (value) => {
      isBengali = value
    },
  }
}

function typeText(harness, text) {
  const { view, plugin } = harness
  const { from, to } = view.state.selection
  const handled = plugin.props.handleTextInput(view, from, to, text)

  if (!handled) {
    view.dispatch(view.state.tr.insertText(text, from, to))
  }

  return handled
}

function pressCtrlSpace(harness, overrides = {}) {
  let prevented = false
  const event = {
    key: ' ',
    code: 'Space',
    ctrlKey: true,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    repeat: false,
    isComposing: false,
    preventDefault() {
      prevented = true
    },
    ...overrides,
  }
  const handled = harness.plugin.props.handleKeyDown(
    harness.view,
    event,
  )

  return { handled, prevented }
}

function moveCursor(view, position) {
  view.dispatch(
    view.state.tr.setSelection(
      TextSelection.create(view.state.doc, position),
    ),
  )
}

test('English mode leaves phonetic input unchanged', () => {
  const harness = createHarness({ bengali: false })

  for (const letter of 'ami ') typeText(harness, letter)

  assert.equal(harness.view.state.doc.textContent, 'ami ')
})

test('Bengali mode buffers Latin input and converts ami at Space', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  assert.equal(harness.view.state.doc.textContent, 'ami')

  typeText(harness, ' ')
  assert.equal(harness.view.state.doc.textContent, 'আমি ')
  assert.equal(
    harness.view.state.selection.head,
    harness.view.state.doc.content.size - 1,
  )
})

test('Bengali mode converts Avro conjunct input', () => {
  const harness = createHarness()

  for (const letter of 'shikkha') typeText(harness, letter)
  typeText(harness, ' ')

  assert.equal(harness.view.state.doc.textContent, 'শিক্ষা ')
})

test('punctuation commits the pending word and remains unchanged', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, ',')

  assert.equal(harness.view.state.doc.textContent, 'আমি,')
})

test('period stays unchanged in English mode', () => {
  const harness = createHarness({ bengali: false })

  for (const letter of 'Hello.') typeText(harness, letter)

  assert.equal(harness.view.state.doc.textContent, 'Hello.')
})

test('period after a pending Bengali word becomes Avro dari', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, '.')

  assert.equal(harness.view.state.doc.textContent, 'আমি।')
})

test('decimal numbers keep the ASCII period in Bengali mode', () => {
  const harness = createHarness()

  for (const letter of '12.5') typeText(harness, letter)
  typeText(harness, ' ')

  assert.equal(harness.view.state.doc.textContent, '12.5 ')
})

test('a period inserted between existing digits remains a decimal point', () => {
  const harness = createHarness({ text: '125' })

  moveCursor(harness.view, 3)
  typeText(harness, '.')

  assert.equal(harness.view.state.doc.textContent, '12.5')
})

test('Avro ellipsis is preserved when typed as a punctuation sequence', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, '...')

  assert.equal(harness.view.state.doc.textContent, 'আমি...')
})

test('three separate period key presses preserve an Avro ellipsis', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, '.')
  typeText(harness, '.')
  typeText(harness, '.')

  assert.equal(harness.view.state.doc.textContent, 'আমি...')
  assert.equal(undo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'ami')
  assert.equal(redo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'আমি...')
})

test('Ctrl + Space toggles mode once and prevents the browser default', () => {
  const harness = createHarness({ bengali: false })
  const result = pressCtrlSpace(harness)

  assert.equal(result.handled, true)
  assert.equal(result.prevented, true)
  assert.equal(harness.isBengali(), true)
  assert.equal(harness.toggleCount(), 1)
})

test('modified, repeated, or composing Ctrl + Space does not toggle twice', () => {
  const harness = createHarness({ bengali: false })

  assert.equal(pressCtrlSpace(harness, { shiftKey: true }).handled, false)
  assert.equal(pressCtrlSpace(harness, { repeat: true }).handled, true)
  assert.equal(pressCtrlSpace(harness, { isComposing: true }).handled, false)
  assert.equal(harness.toggleCount(), 0)
})

test('composition text is left to the browser input method', () => {
  const harness = createHarness()
  harness.view.composing = true

  assert.equal(typeText(harness, 'ami'), false)
  assert.equal(harness.view.state.doc.textContent, 'ami')
})

test('backspace updates the pending Latin buffer before conversion', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  const cursor = harness.view.state.selection.head
  harness.view.dispatch(harness.view.state.tr.delete(cursor - 1, cursor))

  assert.equal(
    bengaliInputKey.getState(harness.view.state).text,
    'am',
  )

  typeText(harness, 'i')
  typeText(harness, ' ')
  assert.equal(harness.view.state.doc.textContent, 'আমি ')
})

test('moving the cursor clears pending input without converting existing text', () => {
  const harness = createHarness({ text: 'old ami' })

  moveCursor(harness.view, 2)
  assert.equal(bengaliInputKey.getState(harness.view.state), null)
  typeText(harness, ' ')

  assert.equal(harness.view.state.doc.textContent, 'o ld ami')
})

test('loaded document text is not converted unless typed in Bengali mode', () => {
  const harness = createHarness({ text: 'ami' })

  typeText(harness, ' ')
  assert.equal(harness.view.state.doc.textContent, 'ami ')
})

test('existing Bengali text is not transliterated when adding punctuation', () => {
  const harness = createHarness({ text: 'বাংলা লেখা' })

  typeText(harness, '.')

  assert.equal(harness.view.state.doc.textContent, 'বাংলা লেখা।')
})

test('undo restores the Latin buffer and redo restores the conversion', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, ' ')

  assert.equal(undo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'ami')
  assert.equal(redo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'আমি ')
})

test('period conversion participates in undo and redo', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  typeText(harness, '.')

  assert.equal(harness.view.state.doc.textContent, 'আমি।')
  assert.equal(undo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'ami')
  assert.equal(redo(harness.view.state, harness.view.dispatch.bind(harness.view)), true)
  assert.equal(harness.view.state.doc.textContent, 'আমি।')
})

test('replacing a document clears the old pending buffer', () => {
  const harness = createHarness()

  for (const letter of 'ami') typeText(harness, letter)
  const nextDoc = documentWithText('second document')
  const tr = harness.view.state.tr.replaceWith(
    0,
    harness.view.state.doc.content.size,
    nextDoc.content,
  )
  tr.setSelection(
    TextSelection.create(tr.doc, tr.doc.content.size - 1),
  )
  harness.view.dispatch(tr)

  assert.equal(bengaliInputKey.getState(harness.view.state), null)
  typeText(harness, ' ')
  assert.equal(harness.view.state.doc.textContent, 'second document ')
})
