import { OmicronLab } from './avro-lib.js'

/**
 * Convert an Avro phonetic Latin string to Bengali Unicode.
 *
 * @param {string} input
 * @returns {string}
 */
export function convertAvroPhonetic(input) {
  return OmicronLab.Avro.Phonetic.parse(input)
}
