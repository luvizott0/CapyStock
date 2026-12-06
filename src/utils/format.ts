export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'R$ 0,00'
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value)
}

export function formatQty(qty: number, unit: string, portionGrams?: number | null): string {
  const cleanQty = Number.isInteger(qty) ? String(qty) : qty.toFixed(1).replace('.', ',')

  if (unit === 'porção') {
    const plural = qty === 1 ? 'porção' : 'porções'
    if (portionGrams && portionGrams > 0) {
      return `${cleanQty} ${plural} (${portionGrams}g)`
    }
    return `${cleanQty} ${plural}`
  }

  return `${cleanQty} ${unit}`
}

export function formatWeight(grams: number | null | undefined): string {
  if (!grams || grams <= 0) return ''
  if (grams >= 1000) {
    const kg = grams / 1000
    return `${kg.toFixed(kg % 1 === 0 ? 0 : 2).replace('.', ',')} kg`
  }
  return `${Math.round(grams)}g`
}

export function formatGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia,'
  if (hour < 18) return 'Boa tarde,'
  return 'Boa noite,'
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Hoje'
  if (diffDays === 1) return 'Ontem'
  if (diffDays < 30) return `há ${diffDays}d`
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit'
  })
}
