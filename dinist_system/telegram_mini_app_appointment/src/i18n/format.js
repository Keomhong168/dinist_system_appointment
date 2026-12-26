export function clinicDate(value, language) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(value + 'T00:00:00Z'))
}

export function clinicTime(value, language) {
  return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: 'numeric', timeZone: 'UTC' })
    .format(new Date('2000-01-01T' + value.slice(0, 5) + ':00Z'))
}

export function currency(cents, code, language) {
  return new Intl.NumberFormat(language, { style: 'currency', currency: code }).format(Number(cents) / 100)
}
