import { Property } from '../types'

export interface ParsedSearch {
  words: string[]
  bedrooms: number | null
}

const BEDROOM_PATTERN = /(\d+)\s*-?\s*(?:bhk|bedrooms?|beds?)\b/i
const SEARCH_PUNCTUATION = /[^\p{L}\p{N}]/gu

function normalizeSearchValue(value: string | number | null | undefined): string {
  return String(value ?? '').toLowerCase().replace(SEARCH_PUNCTUATION, '')
}

export function matchesSearchFields(
  values: Array<string | number | null | undefined>,
  raw: string,
): boolean {
  const fields = values.map(normalizeSearchValue).filter(Boolean)
  const words = raw.split(/\s+/).map(normalizeSearchValue).filter(Boolean)
  return words.every((word) => fields.some((field) => field.includes(word)))
}

export function matchesSearchFieldsInSameField(
  values: Array<string | number | null | undefined>,
  raw: string,
): boolean {
  const fields = values.map(normalizeSearchValue).filter(Boolean)
  const words = raw.split(/\s+/).map(normalizeSearchValue).filter(Boolean)
  return fields.some((field) => words.every((word) => field.includes(word)))
}

export function parseSearchQuery(raw: string): ParsedSearch {
  const match = raw.match(BEDROOM_PATTERN)
  const bedrooms = match ? parseInt(match[1], 10) : null
  const rest = match ? raw.replace(BEDROOM_PATTERN, ' ') : raw
  const words = rest
    .replace(SEARCH_PUNCTUATION, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  return { words, bedrooms }
}

export function matchesPropertySearch(p: Property, raw: string): boolean {
  const { words, bedrooms } = parseSearchQuery(raw)
  if (bedrooms !== null && p.bedrooms !== bedrooms) return false
  return matchesSearchFieldsInSameField(
    [
      p.id,
      p.title,
      p.location,
      p.city,
      p.address,
      p.description,
      p.property_type,
      p.status,
      p.area,
      p.price,
      p.bedrooms,
      p.bathrooms,
      p.owner_name,
      p.owner_phone,
      p.assigned_staff?.full_name,
      p.assigned_staff?.phone,
      p.bank_loan ? 'Bank Loan Available' : '',
    ],
    words.join(' '),
  )
}
