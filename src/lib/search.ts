import { Property } from '../types'

export interface ParsedSearch {
  words: string[]
  bedrooms: number | null
}

const BEDROOM_PATTERN = /(\d+)\s*-?\s*(?:bhk|bedrooms?|beds?)\b/i

export function parseSearchQuery(raw: string): ParsedSearch {
  const match = raw.match(BEDROOM_PATTERN)
  const bedrooms = match ? parseInt(match[1], 10) : null
  const rest = match ? raw.replace(BEDROOM_PATTERN, ' ') : raw
  const words = rest
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  return { words, bedrooms }
}

export function matchesPropertySearch(p: Property, raw: string): boolean {
  const { words, bedrooms } = parseSearchQuery(raw)
  if (bedrooms !== null && p.bedrooms !== bedrooms) return false
  const fields = [p.title, p.location, p.city, p.address, p.description, p.property_type]
  return words.every(w => fields.some(field => field?.toLowerCase().includes(w)))
}
