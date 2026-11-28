export function formatPrice(price: number): string {
  if (price >= 10_000_000) {
    const c = price / 10_000_000
    return `PKR ${c % 1 === 0 ? c : c.toFixed(2)} Crore`
  }
  if (price >= 100_000) {
    const l = price / 100_000
    return `PKR ${l % 1 === 0 ? l : l.toFixed(2)} Lakh`
  }
  return `PKR ${price.toLocaleString()}`
}

export function formatAreaUnit(unit: string): string {
  const map: Record<string, string> = { marla: 'Marla', kanal: 'Kanal', sqft: 'Sq. Ft.', sqyard: 'Sq. Yard' }
  return map[unit] ?? unit
}

export function formatArea(area: number, unit: string): string {
  return `${area} ${formatAreaUnit(unit)}`
}

export function getPropertyImage(images: string[]): string {
  if (images?.length > 0 && images[0]) return images[0]
  return ''
}

export const PAKISTAN_CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad',
  'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala',
  'Hyderabad', 'Sukkur', 'Bahawalpur', 'Sargodha', 'Abbottabad',
  'Mardan', 'Larkana', 'Sheikhupura', 'Gujrat', 'Rahim Yar Khan',
]

export const PROPERTY_FEATURES = [
  'Air Conditioning','Generator Backup','Car Parking','Security Guard',
  'CCTV Cameras','Boundary Wall','Swimming Pool','Gym','Servant Quarter',
  'Store Room','Marble Flooring','Modular Kitchen','Natural Gas','Sui Gas',
  'Electricity','Water Supply','Near Main Road','Near School','Near Hospital',
  'Near Mosque','Gated Community','Society Property',
]
