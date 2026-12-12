import assert from 'node:assert/strict'

// The registry is data. Verification must also work on a staged snapshot
// without executing any code from that snapshot.
export function registry(json) {
  const entries=JSON.parse(json)
  const files=new Map()
  assert(Array.isArray(entries),'Model registry must contain an array')
  for(const item of entries) {
    assert(Array.isArray(item) && item.length===2,'Expected a model and digest')
    const [id,sha256]=item
    assert(Number.isSafeInteger(id) && id>0 && !files.has(id),'Invalid or duplicate model')
    assert(typeof sha256==='string' && /^[a-f0-9]{64}$/.test(sha256),'Invalid SHA-256')
    files.set(id,sha256)
  }
  return files
}
