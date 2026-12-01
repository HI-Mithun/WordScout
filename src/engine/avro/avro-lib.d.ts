export interface AvroPhoneticParser {
  parse(input: string): string
}

export const OmicronLab: {
  Avro: {
    Phonetic: AvroPhoneticParser
  }
}
