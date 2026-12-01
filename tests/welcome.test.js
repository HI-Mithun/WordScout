import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  hasDismissedWelcome,
  rememberWelcomeDismissal,
  WELCOME_DISMISSED_KEY,
} from '../src/storage/welcome.js'

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial))

  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, String(value))
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

test('a first visit without a stored preference should show the guide', () => {
  assert.equal(hasDismissedWelcome(createStorage()), false)
})

test('acknowledging the guide stores a dismissal for later visits', () => {
  const storage = createStorage()

  rememberWelcomeDismissal(storage)

  assert.equal(storage.getItem(WELCOME_DISMISSED_KEY), 'true')
  assert.equal(hasDismissedWelcome(storage), true)
})

test('closing the guide uses the same persistent dismissal behavior', () => {
  const storage = createStorage()

  // Both the close control and acknowledgement button call this handler.
  rememberWelcomeDismissal(storage)

  assert.equal(hasDismissedWelcome(storage), true)
})

test('refreshes and later visits stay dismissed until storage is cleared', () => {
  const storage = createStorage()
  rememberWelcomeDismissal(storage)

  assert.equal(hasDismissedWelcome(storage), true)
  assert.equal(hasDismissedWelcome(storage), true)

  storage.removeItem(WELCOME_DISMISSED_KEY)
  assert.equal(hasDismissedWelcome(storage), false)
})

test('unavailable storage does not prevent opening or closing the guide', () => {
  const unavailableStorage = {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
  }

  assert.equal(hasDismissedWelcome(unavailableStorage), false)
  assert.doesNotThrow(() => rememberWelcomeDismissal(unavailableStorage))
})
