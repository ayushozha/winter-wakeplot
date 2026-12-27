import {scaleTop, count} from './replay.mjs'
const ns = 'http://www.w3.org/2000/svg'
function draw(parent, tag, attrs, value) {
  const el = document.createElementNS(ns, tag)
  for (const [key, v] of Object.entries(attrs)) el.setAttribute(key, v)
  if (value !== undefined) el.textContent = value
  parent.append(el)
  return el
}

export function plot(element, result) {
  const {trace, peak} = result
  const rect = element.getBoundingClientRect()
  // Detached tabs report no geometry. ResizeObserver redraws on display.
  const width = Math.max(180, rect.width)
  const height = Math.max(100, rect.height)
  const top = scaleTop(Math.max(peak, ...trace.map(r => r.incoming)))
  const compact = width < 700
  const left = Math.max(compact ? 39 : 64, 10 + count(top).length * (compact ? 6.6 : 9.3))
  const right = width - (compact ? 16 : 27)
  const bottom = height - (compact ? 36 : 49)
  const step = (right - left) / trace.length
  const x = i => left + (i + .5) * step
  const y = v => bottom - (bottom - 17) * v / top
  element.replaceChildren()
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4
    draw(element, 'path', {d: 'M' + left + ' ' + y(v) + 'H' + right, class: i ? 'grid' : 'axis'})
    draw(element, 'text', {x: left - 8, y: y(v) + (compact ? 4 : 5), 'text-anchor': 'end'}, count(v))
  }
  draw(element, 'path', {d: 'M' + left + ' 17V' + bottom, class: 'axis'})
  for (const i of (compact ? [0, 50, 99] : [0, 25, 50, 75, 99])) {
    const position = i === 0 ? (compact ? 8 : 23) : i === 99 ? width - (compact ? 8 : 23) : x(i)
    const anchor = i === 0 ? 'start' : i === 99 ? 'end' : 'middle'
    draw(element, 'text', {x:position, y: bottom + (compact ? 23 : 28), 'text-anchor':anchor}, trace[i].time.slice(11,19) + ' UTC')
  }
  const barWidth = .63 * step
  trace.forEach((r,i) => {
    draw(element, 'rect', {class:'bar', x:x(i) - barWidth / 2, y:y(r.incoming), width:barWidth, height:bottom - y(r.incoming)})
  })
  const points = trace.map((r,i) => [x(i), y(r.queued)].join(',')).join(' ')
  draw(element, 'polyline', {points, stroke: '#faf8f3', 'stroke-width':compact ? 3.4 : 5.5, fill:'none', 'stroke-linejoin':'round'})
  draw(element, 'polyline', {class:'back', points})
  const marker = draw(element, 'g', {id:'cursor'})
  const line = draw(marker, 'line', {class:'axis', y1:17, y2:bottom})
  const dot = draw(marker, 'circle', {r:compact ? 5.4 : 8, fill:'var(--rust)', stroke:'var(--paper)', 'stroke-width':2.6})
  const value = draw(marker, 'text', {})
  return {
    index(clientX) {
      return Math.min(trace.length - 1, Math.max(0, Math.floor((clientX - element.getBoundingClientRect().left - left) / step)))
    },
    select(i) {
      const current = trace[i]
      const at = x(i), level = y(current.queued)
      const reverse = at > right - 12 - count(current.queued).length * (compact ? 10 : 12)
      line.setAttribute('x1', at)
      line.setAttribute('x2', at)
      dot.setAttribute('cx', at)
      dot.setAttribute('cy', level)
      value.setAttribute('text-anchor',reverse ? 'end' : 'start')
      value.setAttribute('x', at + (reverse ? -1 : 1) * (compact ? 8 : 12))
      value.setAttribute('y', Math.max(compact ? 12 : 16, level - (compact ? 8 : 13)))
      value.textContent = count(current.queued)
    }
  }
}
