import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import { places } from '../game/world'

type XY = { x: number; y: number }
type Camera = XY & { zoom: number }
const home = { x: 0, y: 0, zoom: 1 }
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))
const limitZoom = (zoom: number) => Math.min(3.5, Math.max(zoom, 1))

export function useMapCamera(width: number, height: number, selection: number | null, reduced: boolean) {
  const [camera, setCamera] = useState<Camera>(home)
  const live = useRef(home)
  const goal = useRef(home)
  const frame = useRef(0)
  const pointers = useRef(new Map<number, XY>())
  const reserve = width > 580 ? 36 : 6
  const baseW = Math.max(1, Math.min(width - reserve, height * 2.8))
  const baseH = Math.max(1, Math.min(height - (width < 600 ? 76 : 19), width * (width < 760 ? 0.65 : 0.58)))
  const originX = width / 2 - (width > 580 ? 10 : 0)
  const mapW = baseW * camera.zoom, mapH = baseH * camera.zoom
  const view = {
    x: originX - mapW / 2 + camera.x,
    y: (height - mapH) / 2 + 9 + camera.y,
    width: mapW, height: mapH,
  }

  function move(next: Camera, smooth: boolean) {
    const { zoom } = next
    const end = zoom <= 1 ? home : {
      zoom,
      x: clamp(next.x, Math.max(0, (baseW * zoom - width) / 2 + 70)),
      y: clamp(next.y, Math.max(0, (baseH * zoom - height) / 2 + 72)),
    }
    cancelAnimationFrame(frame.current)
    goal.current = end
    const update = (state: Camera) => { live.current = state; setCamera(state) }
    if (!smooth || reduced) { update(end); return }
    const start = live.current
    const from = performance.now()
    function animate(now: number) {
      const t = 1 - (1 - Math.min(1, Math.max(0, now - from) / 245)) ** 3
      if (t === 1) { update(end); return }
      update({
        x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t,
        zoom: start.zoom + (end.zoom - start.zoom) * t,
      })
      frame.current = requestAnimationFrame(animate)
    }
    frame.current = requestAnimationFrame(animate)
  }

  function focus(id: number, zoom: number) {
    const pin = places[id]
    move({ zoom, x: (0.5 - pin.x) * baseW * zoom, y: (0.5 - pin.y) * baseH * zoom }, true)
  }

  useEffect(() => {
    if (selection !== null && goal.current.zoom > 1) focus(selection, goal.current.zoom)
  }, [selection])
  useEffect(() => {
    move(home, false)
    return () => cancelAnimationFrame(frame.current)
  }, [width, height])

  // Zoom relative to a point in screen space so the city under the pointer stays put.
  function resize(delta: number, pos?: XY) {
    const old = goal.current
    const zoom = delta ? limitZoom(old.zoom + delta) : 1
    if (!pos && selection !== null) { focus(selection, zoom); return }
    const { x, y } = pos ?? home
    move({ zoom, x: x + (old.x - x) * zoom / old.zoom, y: y + (old.y - y) * zoom / old.zoom }, true)
  }

  function coords(e: PointerEvent<HTMLDivElement> | WheelEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - box.left - originX, y: e.clientY - box.top - height / 2 - 9 }
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    const background = !(e.target as Element).closest('button')
    if (e.pointerType !== 'touch' && (!background || camera.zoom === 1)) return
    pointers.current.set(e.pointerId, coords(e))
    if (background || pointers.current.size > 1) e.currentTarget.setPointerCapture(e.pointerId)
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    const old = pointers.current.get(e.pointerId)
    if (!old) return
    const p = coords(e)
    pointers.current.set(e.pointerId, p)
    const other = [...pointers.current.values()].find(v => v !== p)
    const current = live.current
    if (other) {
      const before = Math.max(1, Math.hypot(old.x - other.x, old.y - other.y))
      const after = Math.hypot(p.x - other.x, p.y - other.y)
      const zoom = limitZoom(current.zoom * after / before)
      move({ zoom, x: other.x + (current.x - other.x) * zoom / current.zoom,
        y: other.y + (current.y - other.y) * zoom / current.zoom }, false)
    } else if (current.zoom > 1 && e.currentTarget.hasPointerCapture(e.pointerId)) {
      move({ zoom: current.zoom, x: current.x + p.x - old.x, y: current.y + p.y - old.y }, false)
    }
  }
  function end(e: PointerEvent<HTMLDivElement>) { pointers.current.delete(e.pointerId) }
  function wheel(e: WheelEvent<HTMLDivElement>) {
    if (!e.ctrlKey && e.deltaY) resize(-clamp(e.deltaY * .004, .5), coords(e))
  }
  const gestures = { onPointerDown: start, onPointerMove: drag, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end, onWheel: wheel }
  return { gestures, resize, view, zoom: camera.zoom }
}