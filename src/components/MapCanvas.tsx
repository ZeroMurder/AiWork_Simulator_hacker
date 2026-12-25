import { useEffect, useRef } from 'react'
import type { Game } from '../game/engine'
import { signalSource, type Job } from '../game/challenges'
import { random } from '../game/news'
import { places } from '../game/world'

export type Rect = { x: number; y: number; width: number; height: number }
type Point = { x: number; y: number }
interface Props {
  view: Rect
  width: number
  height: number
  game: Game
  planned: Job | null
  speed: number
  hover: number | null
  reduced: boolean
}

export function point(rect: Rect, id: number) {
  return { x: rect.x + places[id].x * rect.width, y: rect.y + places[id].y * rect.height }
}

const traffic = [
  // From, to, curvature and intensity of the ambient signal paths.
  [0, 8, 0.45, 0.75], [0, 4, 0.34, 1], [8, 1, 0.52, 1], [4, 10, 0.46, 0.64],
  [1, 3, 0.35, 0.6], [1, 10, 0.32, 0.88], [1, 6, 0.41, 1], [3, 12, -0.4, 0.52],
  [12, 6, -0.33, 0.86], [12, 11, 0.32, 1], [10, 12, 0.32, 0.63],
]

const roll = random(10139)
const sparks = Array.from({ length: 135 }, () => ({ x: roll(1000) / 1000, y: roll(1000) / 1000, offset: roll(222) }))

function bezier(a: Point, b: Point, c: Point, t: number) {
  const u = 1 - t
  return {
    x: u * u * a.x + t * t * b.x + 2 * t * u * c.x,
    y: u * u * a.y + t * t * b.y + 2 * t * u * c.y,
  }
}

function beam(ctx: CanvasRenderingContext2D, a: Point, b: Point, curve: number, power: number, t: number, focus: boolean) {
  const dx = b.x - a.x, dy = b.y - a.y
  const mid = { x: a.x + dx * 0.5 + dy * curve, y: a.y + dy * 0.5 - Math.abs(dx) * curve }
  if (a.y > 0 && b.y > 0) mid.y = Math.max(-Math.min(a.y, b.y) * 0.15, mid.y)
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y)
  ctx.globalAlpha = 0.09 * power
  ctx.strokeStyle = '#ff001b'
  ctx.lineWidth = focus ? 8 : 5
  ctx.stroke()
  ctx.globalAlpha = 0.85 * power
  ctx.lineWidth = focus ? 1.7 : 1.05
  ctx.strokeStyle = focus ? '#ff8894' : '#ff1b30'
  ctx.stroke()
  const head = bezier(a, b, mid, t)
  const tail = bezier(a, b, mid, Math.max(0, t - 0.19))
  const color = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y)
  color.addColorStop(0, '#ff001100')
  color.addColorStop(0.78, '#ff283f')
  color.addColorStop(1, '#fff5ec')
  ctx.strokeStyle = color
  ctx.lineWidth = focus ? 2.6 : 1.7
  ctx.beginPath()
  ctx.moveTo(tail.x, tail.y)
  for (let j = 1; j <= 12; j++) {
    const p = bezier(a, b, mid, Math.max(0, t - 0.19 * (1 - j / 12)))
    ctx.lineTo(p.x, p.y)
  }
  ctx.stroke()
  const r = focus ? 17 : 10
  const light = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, r)
  light.addColorStop(0, '#ffffff')
  light.addColorStop(0.18, '#ff4a4a')
  light.addColorStop(0.42, '#ff091c83')
  light.addColorStop(1, '#ff122100')
  ctx.fillStyle = light
  ctx.globalAlpha = Math.min(1, power * 1.35)
  ctx.fillRect(head.x - r, head.y - r, r * 2, r * 2)
  ctx.fillStyle = '#fff8f0'
  ctx.beginPath()
  ctx.arc(head.x, head.y, focus ? 2.5 : 1.6, 0, Math.PI * 2)
  ctx.fill()
}

function paint(ctx: CanvasRenderingContext2D, props: Props, time: number) {
  const { view, width, height, game, hover } = props
  ctx.clearRect(0, 0, width, height)
  for (const star of sparks) {
    const x = star.x * width, y = star.y * height
    const flicker = (1 + Math.sin(time * 1.65 + star.offset)) * 0.5
    ctx.fillStyle = star.offset % 5 ? '#ff2037' : '#ffbebe'
    ctx.globalAlpha = flicker * 0.65
    ctx.fillRect(x, y, 1.5, 1.5)
    if (flicker > 0.84 && star.offset % 4 === 0) {
      ctx.globalAlpha = (flicker - 0.84) * 1.6
      ctx.fillRect(x - 3, y, 7, 1)
      ctx.fillRect(x, y - 3, 1, 7)
    }
  }
  const captured = game.nodes.filter(n => n.parent !== null)
  for (const [idx, [from, to, curve, strength]] of traffic.entries()) {
    const t = (time / (3.3 + idx % 3 * 0.7) + idx * 0.619 + 0.21) % 1
    const power = strength * Math.max(0.19, 1 - captured.length / 16)
    beam(ctx, point(view, from), point(view, to), curve, power, t, false)
  }
  for (const node of captured) {
    const t = (time * 0.27 + node.id * 0.624) % 1
    const focus = node.id === hover || game.elapsed - node.takenAt < 3
    beam(ctx, point(view, node.parent!), point(view, node.id), 0.26, focus ? 1 : 0.74, t, focus)
  }
  if (props.planned) {
    const plan = props.planned
    ctx.setLineDash([4, 5])
    ctx.lineDashOffset = -16 * time
    ctx.globalAlpha = 0.84
    ctx.strokeStyle = '#ffe0df'
    ctx.lineWidth = 1.3
    plan.targets.forEach((id, i) => {
      const from = signalSource(plan, i)
      const dest = point(view, id), start = point(view, from)
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.quadraticCurveTo((dest.x + start.x) / 2 + (dest.y - start.y) * .26,
        (dest.y + start.y) / 2 - Math.abs(dest.x - start.x) * .26, dest.x, dest.y)
      ctx.stroke()
    })
    ctx.setLineDash([])
  }
  const job = game.job
  if (job) {
    job.targets.forEach((id, i) => {
      const from = signalSource(job, i)
      const dest = point(view, id)
      if (id !== from) beam(ctx, point(view, from), dest, 0.26, 1, (time * 0.62) % 1, true)
      const pulse = (time * 0.85) % 1
      ctx.beginPath()
      ctx.arc(dest.x, dest.y, 13 + pulse * 64, 0, Math.PI * 2)
      ctx.lineWidth = 1.5
      ctx.globalAlpha = 1 - pulse
      ctx.strokeStyle = '#ff3042'
      ctx.stroke()
    })
  }
  ctx.globalAlpha = 1
}

export function MapCanvas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const time = useRef(0)
  useEffect(() => { current.current = props })

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const density = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = props.width * density
    canvas.height = props.height * density
    ctx.scale(density, density)
    ctx.globalCompositeOperation = 'screen'
    let frame: number
    let last = performance.now()
    let previous: Props | undefined
    function render(now: number) {
      const state = current.current
      const moving = state.speed > 0 && !state.reduced
      if ((moving && now - last >= 16) || previous !== state) {
        time.current += moving ? Math.min(80, now - last) * state.speed / 1000 : 0
        paint(ctx!, state, time.current)
        previous = state
        last = now
      }
      frame = requestAnimationFrame(render)
    }
    render(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [props.width, props.height])
  return <canvas className="map-traces" ref={ref} aria-hidden="true" />
}