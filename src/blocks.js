// Private fixture review only. Proposed names never become live through the editor.
export function displayName(value = '') {
  if (typeof value !== 'string' || value.length > 128 || /[\p{C}\p{Zl}\p{Zp}]/u.test(value))
    throw Error('Enter a plain name only.')
  const name = value.trim()
  if (!name) return ''
  if ([...name].length > 40 || !/^\p{L}[\p{L}\p{M} '\u2019\u2010-]*$/u.test(name))
    throw Error('Use up to 40 letters, spaces, apostrophes or hyphens. Leave off @.')
  return name
}
export const previewCredit = (value) => (displayName(value) ? '@' + displayName(value) : '')
export function propose(id, version, contributorDisplayName) {
  if (
    !/^[A-Za-z0-9_-]{1,64}$/.test(id) ||
    typeof id !== 'string' ||
    !Number.isSafeInteger(version) ||
    version < 1
  )
    throw Error('Invalid version')
  return Object.freeze({
    id,
    version,
    contributorDisplayName: displayName(contributorDisplayName),
    status: 'proposed',
  })
}
export function review(proposal, approved) {
  if (proposal.status !== 'proposed' || typeof approved !== 'boolean') throw Error('Invalid review')
  const clean = propose(proposal.id, proposal.version, proposal.contributorDisplayName)
  return Object.freeze({ ...clean, status: approved ? 'approved' : 'rejected' })
}
export const credit = (v) => (v.status === 'approved' ? previewCredit(v.contributorDisplayName) : '')
export const attachment = {
  id: 'MMA--943_-23_-535_871',
  ring: [
    [12.99761594427842, 55.60941143350615],
    [12.997794067164719, 55.60905916179462],
    [12.999157830010729, 55.60928002100361],
    [12.99897970712443, 55.60963229271515],
    [12.99761594427842, 55.60941143350615],
  ],
  bounds: [-94.2714853429068, -2.250215323300486, -53.5, 87.07724162784086],
  shared: [
    [12.99856012342763, 55.609183223379645],
    [12.999157830010729, 55.60928002100361],
  ],
}
export const station = review(propose('Skeppsbron', 1, 'Artin Entezarjou'), true)
export const junction = review(propose(attachment.id, 1, 'Artin Entezarjou'), true)
export const inJunction = (x, z) => {
  const [l, t, r, b] = attachment.bounds
  return x >= l && x < r && z >= t && z <= b
}
