// Show one actionable mismatch. Only traverse the trusted, bounded contract.
function summary(value) {
  if (value === undefined) return 'missing'
  if (Array.isArray(value)) return 'array of length ' + value.length
  if (value && typeof value === 'object') return 'object'
  return JSON.stringify(value).slice(0, 100)
}

export class StreetRepair extends Error {}

export function requireMatch(expected, actual, path) {
  if (expected === actual) return
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object' &&
      Array.isArray(expected) === Array.isArray(actual)) {
    for (const key of Object.keys(expected)) {
      requireMatch(expected[key], Object.hasOwn(actual, key) ? actual[key] : undefined, path + '.' + key)
    }
    const extra = Object.keys(actual).find(key => !Object.hasOwn(expected, key))
    if (extra === undefined) return
    throw new StreetRepair(path + ' contains unexpected field ' + extra.slice(0, 60) + '. Remove it and re-export.')
  }
  throw new StreetRepair(path + ' expected ' + summary(expected) + ', received ' + summary(actual) + '. Re-export with the current Build Kit.')
}
