export const horizon = 'https://horizon-testnet.stellar.org'
export const recent = horizon + '/ledgers?order=desc&limit=101'
const validInt = (v, low = 0, high = 1e7) => Number.isSafeInteger(v) && v >= low && v <= high
export const count = n => n.toLocaleString('en-US')
export function validate(input) {
  if (!Array.isArray(input) || input.length !== 101) throw Error('A complete window needs 101 closes.')
  const rows = input.map(r => {
    if (!validInt(r.sequence, 1, 4294967295) ||
        !validInt(r.operation_count) || !validInt(r.successful_transaction_count) ||
        !validInt(r.failed_transaction_count) || !validInt(r.protocol_version) ||
        typeof r.closed_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(r.closed_at) ||
        !Number.isFinite(Date.parse(r.closed_at)) ||
        new Date(r.closed_at).toISOString().replace('.000Z', 'Z') !== r.closed_at)
      throw Error('Unexpected ledger fields.')
    return {
      sequence: r.sequence, time: r.closed_at, incoming: r.operation_count,
      successful: r.successful_transaction_count, failed: r.failed_transaction_count, protocol: r.protocol_version
    }
  }).sort((a,b) => a.sequence - b.sequence)
  return rows.slice(0, -1).map((r, i) => {
    const end = rows[i + 1]
    const seconds = (Date.parse(end.time) - Date.parse(r.time)) / 1000
    if (r.sequence + 1 !== end.sequence || seconds < 1 || seconds > 86400)
      throw Error('Discontinuous ledger history.')
    return {...r, end: end.time, seconds}
  })
}

// One operation is one unit of worker time. Unused capacity expires at every close.
export function replay(rows, rate) {
  if (!validInt(rate, 1)) throw Error('Use a positive whole-number rate.')
  let queued = 0, peak = 0, peakIndex = 0, total = 0, late = 0, clear = 1, largest = 0
  const trace = rows.map((r, i) => {
    const carry = queued
    const processed = Math.min(carry + r.incoming, r.seconds * rate)
    queued = carry + r.incoming - processed
    total += r.incoming
    if (queued > 0) late++
    if (queued > peak) { peak = queued; peakIndex = i }
    if (r.incoming > rows[largest].incoming) largest = i
    clear = Math.max(clear, Math.ceil(r.incoming / r.seconds))
    return {...r, carry, processed, queued}
  })
  return {trace, peak, peakIndex: peak ? peakIndex : largest, late, clear, total, rate}
}

export function reconcile(txs, row, rate) {
  if (!Array.isArray(txs) || txs.length !== row.successful) throw Error('Incomplete transactions.')
  const seen = new Set()
  let done = row.carry
  const result = txs.map(t => {
    if (!(t.successful === true && t.ledger === row.sequence && t.created_at === row.time &&
          validInt(t.operation_count, 1) && typeof t.hash === 'string' && /^[0-9a-f]{64}$/.test(t.hash)) ||
        seen.has(t.hash)) throw Error('Unexpected transaction fields.')
    seen.add(t.hash)
    const start = done + 1
    done += t.operation_count
    return {hash: t.hash, ops: t.operation_count, start, end: done, finish: done / rate}
  })
  if (done - row.carry !== row.incoming) throw Error('Operation totals disagree.')
  return result
}

export async function fetchRows(url, signal) {
  const response = await fetch(url, {signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'})
  if (!response.ok) throw Error('Horizon did not return a result.')
  return (await response.json())._embedded.records
}
export async function loadReceipts(row, signal, read = fetchRows) {
  const results = []
  // Build the next URL ourselves from Horizon's public paging token.
  let after = ''
  if (row.successful > 2000) throw Error('Receipt window too large.')
  do {
    const batch = await read(horizon + '/ledgers/' + row.sequence + '/transactions?limit=200&order=asc' + after, signal)
    if (!Array.isArray(batch) || batch.length > 200) throw Error('Unexpected page.')
    results.push(...batch)
    if (results.length >= row.successful) break
    if (batch.length !== 200 || !/^\d{1,24}$/.test(batch.at(-1).paging_token)) throw Error('Missing transaction page.')
    after = '&cursor=' + batch.at(-1).paging_token
  } while (results.length < row.successful)
  return results
}

export function csv(result) {
  const fields = ['sequence','time','end','seconds','incoming','successful','failed','protocol','carry','processed','queued']
  return ['ledger,closed_utc,next_close_utc,seconds,applied_ops,successful_txs,failed_txs,protocol,carry_in,processed,backlog,ops_per_second',
    ...result.trace.map(r => [...fields.map(k => r[k]), result.rate].join(','))].join('\r\n') + '\r\n'
}
export function scaleTop(peak) {
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(1, peak) / 4)))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(x => Math.ceil(x * power)).find(x => x * 4 >= peak)
  return Math.max(4, step * 4)
}
