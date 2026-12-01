import assert from 'node:assert/strict'
import { test } from 'node:test'

import { convertAvroPhonetic } from '../src/engine/avro/avro.js'

const conversions = [
  ['ami', 'আমি'],
  ['tumi', 'তুমি'],
  ['bangladesh', 'বাংলাদেশ'],
  ['shikkha', 'শিক্ষা'],
  ['biggan', 'বিজ্ঞান'],
  ['computer', 'চম্পুতের'],
  ['Dhaka', 'ঢাকা'],
  ['dhaka', 'ধাকা'],
  ['bondhu', 'বন্ধু'],
  ['bhalobasha', 'ভালবাশা'],
]

for (const [input, expected] of conversions) {
  test(`${input} converts to ${expected}`, () => {
    assert.equal(convertAvroPhonetic(input), expected)
  })
}

test('preserves punctuation and maps a single full stop to Bangla dari', () => {
  assert.equal(convertAvroPhonetic('ami, tumi!'), 'আমি, তুমি!')
  assert.equal(convertAvroPhonetic('ami.'), 'আমি।')
})

test('converts Avro conjunct patterns', () => {
  assert.equal(convertAvroPhonetic('kkh'), 'ক্ষ')
  assert.equal(convertAvroPhonetic('gg'), 'জ্ঞ')
})

test('converts ASCII numerals to Bengali numerals', () => {
  assert.equal(convertAvroPhonetic('123'), '১২৩')
})
