import { Invalid } from '../src/quay-profile.js'

const check = (ok, code = 'zip') => {
  if (!ok) throw new Invalid(code)
}
export const maxSize = 24576
export async function bounded(stream, limit) {
  check(stream, 'file')
  const reader = stream.getReader(),
    bytes = new Uint8Array(limit)
  let len = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return bytes.subarray(0, len)
    if (len + value.length > limit) {
      reader.cancel().catch(() => {})
      throw new Invalid('size')
    }
    bytes.set(value, len)
    len += value.length
  }
}
const decoder = () => new TextDecoder('utf-8', { fatal: true })
async function unzip(bytes,limit) {
  // Single, ordered ZIP32 member, no comment, extras, preamble, flags, links or trailing data.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const u16 = (i) => view.getUint16(i, true),
    u32 = (i) => view.getUint32(i, true)
  const end = bytes.length - 22,
    cd = end - 56
  check(
    cd > 40 &&
      u32(end) === 0x06054b50 &&
      !u32(end + 4) &&
      u16(end + 8) === 1 &&
      u16(end + 10) === 1 &&
      u32(end + 12) === 56 &&
      u32(end + 16) === cd &&
      !u16(end + 20),
  )
  check(
    u32(0) === 0x04034b50 &&
      u32(cd) === 0x02014b50 &&
      u16(4) <= 20 &&
      [0, 2048].includes(u16(6)) &&
      [0, 8].includes(u16(8)),
  )
  for (let i = 4; i < 30; i += 2) check(u16(i) === u16(cd + i + 2))
  check(u16(26) === 10 && !u16(28) && !u16(cd + 32) && !u16(cd + 34) && !u32(cd + 42))
  const mode = u16(cd + 40) & 0xf000
  check(!(u16(cd + 38) & 0x18) && (!mode || mode === 0x8000))
  for (const i of [30, cd + 46]) check(decoder().decode(bytes.subarray(i, i + 10)) === 'scene.json')
  const compressed = u32(18),
    size = u32(22)
  check(compressed === cd - 40 && size > 0 && size <= limit && size <= compressed * (limit===maxSize?60:500), 'size')
  let out = bytes.subarray(40, cd)
  if (u16(8) === 8)
    out = await bounded(new Blob([out]).stream().pipeThrough(new DecompressionStream('deflate-raw')), size)
  check(out.length === size)
  let crc = -1
  for (const b of out) {
    crc ^= b
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  check(~crc >>> 0 === u32(14))
  return out
}
export async function readScene(request,art=false) {
  const limit=art?8388608:maxSize
  const type = request.headers.get('Content-Type')
  check(['application/json', 'application/zip'].includes(type), 'file')
  const length = request.headers.get('Content-Length')
  const len = Number(length)
  check(length===null || (Number.isSafeInteger(len) && len > 0 && len <= limit), 'size')
  const raw = await bounded(request.body, limit)
  check(raw.length > 0 && (length===null || raw.length === len), 'size')
  let bytes = raw
  if (type === 'application/zip') {
    try {
      bytes = await unzip(raw,art?16777216:maxSize)
    } catch (e) {
      throw e instanceof Invalid ? e : new Invalid('zip')
    }
  }
  return strictJSON(bytes)
}
export function strictJSON(bytes) {
  try {
    const text = decoder().decode(bytes)
    // JSON.parse otherwise silently keeps only the last duplicate, even for escaped keys.
    const stack = []
    for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/g)) {
      const s = token[0]
      if (s === '{' || s === '[') {
        stack.push(new Set())
        check(stack.length <= 12, 'file')
      } else if (s === '}' || s === ']') stack.pop()
      else if (s.endsWith(':')) {
        const key = JSON.parse(s.slice(0, -1)),
          keys = stack.at(-1)
        check(keys && !keys.has(key), 'file')
        keys.add(key)
      }
    }
    return JSON.parse(text)
  } catch {
    throw new Invalid('file')
  }
}
