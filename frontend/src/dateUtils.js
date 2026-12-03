export function formatClaimDate(value, locale) {
  return new Date(value).toLocaleDateString(locale, { timeZone: 'UTC' })
}
