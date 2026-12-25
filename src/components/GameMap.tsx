import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Biohazard, Clock3, Crosshair, Globe, LocateFixed, Minus, Pause, Play, Plus, Radar, Zap,
} from 'lucide-react'
import atlas from '../assets/atlas.webp'
import { countInfected, type Game, type GameNode } from '../game/engine'
import { abilities, clock, statusText, two } from '../game/config'
import { challenges, chainWindow, specialEffects, timeLimit, type Job } from '../game/challenges'
import { flagUrl, places } from '../game/world'
import { MapCanvas, point, type Rect } from './MapCanvas'
import { useMapCamera } from './useMapCamera'

type Props = {
  game: Game
  planned: Job | null
  selection: number | null
  hover: number | null
  onHover: (id: number | null) => void
  onTarget: (id: number) => void
  onTable: () => void
  paused: boolean
  speed: number
  onSpeed: (value: number) => void
  labels: boolean
  reduced: boolean
  children: ReactNode
}

function nodesForView(g: Game, view: Rect, focus: number | null, w: number, h: number, labels: boolean, planned: Job | null) {
  const primary = [0, 6, 4, 1, 10, 3, 12, 8, 11]
  const visible = g.nodes.slice(0, g.found)
  const order = new Set([focus, g.first, ...(g.job?.targets ?? planned?.targets ?? []), g.contract.target, g.bonus?.id,
    ...primary.filter(id => g.nodes[id].status === 'open'), ...visible.filter(n => n.status === 'open').map(n => n.id), ...primary,
    ...visible.sort((a, b) => b.takenAt - a.takenAt).map(n => n.id)])
  const pins: { node: GameNode; x: number; y: number; show: boolean; below: boolean; shift: number }[] = []
  const max = labels ? (w < 540 ? 3 : w < 830 ? 6 : w < 1080 ? 7 : 8) : 0
  let used = 0
  for (const id of order) {
    if (id == null) continue
    const { x, y } = point(view, id)
    if (x < 0 || x > w || y < 0 || y > h) continue
    const separation = view.width > w * 2.1 ? 11 : w < 600 ? 17 : 14
    if (pins.some(p => Math.hypot(p.x - x, p.y - y) < separation)) continue
    const priority = id === focus || (labels && (id === g.first || g.job?.targets.includes(id) || id === g.contract.target))
    const below = (y < 112 || (y < 139 && x > w - 350) || [4, 8, 10, 11, 12].includes(id)) && y + 100 < h
    const size = id === focus ? 89 : w < 540 ? 43 : 56
    const right = w - (w > 580 && y > h - 190 ? 62 : 6)
    const preferred = below && id === 4 && w > 700 && view.width < 1500 ? 25 : 0
    const shift = Math.max(7 + size - x, Math.min(preferred, right - x - size))
    const tooClose = pins.some(p => p.show && Math.abs(p.x + p.shift - (x + shift)) < size * 2 && Math.abs(p.y - y) < (p.below === below ? 50 : 87))
    const show = !!priority || (used < max && !tooClose && g.nodes[id].status !== 'locked')
    if (show && (primary.includes(id) || !priority)) used++
    pins.push({ node: g.nodes[id], x, y, show, below, shift })
  }
  // A steady DOM order keeps a hovered address clickable while it expands.
  return pins.sort((a, b) => a.node.id - b.node.id)
}

export function GameMap({ game, planned, hover, onHover, onTarget, selection, onTable, paused, speed, onSpeed, labels, reduced, children }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 1100, height: 510 })
  const { view, gestures, zoom, resize } = useMapCamera(width, height, selection, reduced)
  const focus = hover ?? selection

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) })
    })
    observer.observe(holder.current!)
    return () => observer.disconnect()
  }, [])

  const pins = nodesForView(game, view, focus, width, height, labels, planned)
  const rush = game.challenge === 'rush' && timeLimit(game) > 0
  const combo = game.streak > 1 && !rush
  const comboLeft = 1 - (game.elapsed - game.lastAttack) / chainWindow
  return (
    <section className={`map ${speed === 0 ? 'is-paused' : ''}`} ref={holder} aria-label="Карта игровой сети">
      <div className={`map-field ${zoom > 1 ? 'pannable' : ''}`} {...gestures}>
        <img src={atlas} alt="" className="atlas" draggable="false" style={{ left: view.x, top: view.y, width: view.width, height: view.height }} />
        <MapCanvas view={view} game={game} planned={planned} width={width} height={height} speed={speed} hover={focus} reduced={reduced} />
        {game.scenario.materials.map((item, i) => item.type === 'map' && (
          <span key={i} className={`map-text ${item.red ? 'text-red' : ''}`}
            style={{ left: view.x + view.width * item.x, top: view.y + view.height * item.y }}>{item.text}</span>
        ))}
        {pins.map(({ node, x, y, show, below, shift }) => {
          const { id, status, ip, parent } = node
          const active = focus === id, selected = selection === id, origin = game.first === id
          const working = game.job?.targets.includes(id)
          const bonus = game.bonus?.id === id
          const marked = game.contract.target === id
          return (
            <button key={id} type="button" className={`pin pin-${status} ${selected ? 'selected' : ''} ${active ? 'focused' : ''} ${working ? 'working' : ''} ${origin ? 'origin' : ''}`}
              style={{ left: x, top: y, zIndex: active ? 16 : origin ? 12 : show ? 6 : 3 }}
              onPointerEnter={e => { if (e.pointerType === 'mouse') onHover(id) }} onPointerLeave={() => onHover(null)}
              onFocus={e => { if (e.currentTarget.matches(':focus-visible')) onHover(id) }} onBlur={() => onHover(null)}
              onClick={() => onTarget(id)} aria-label={`${places[id].city}, ${ip}, ${statusText[status]}`} aria-pressed={selected}>
              <span className="pin-dot" style={{ animationDelay: `${-(id % 6) * 0.38}s` }}>
                {working ? <img alt="" src={abilities[game.job!.button.icon].icon} /> :
                  origin ? <Biohazard size={17} /> : marked ? <Crosshair className="bonus-bolt" size={16} /> :
                  bonus ? <Zap className="bonus-bolt" size={14} fill="currentColor" /> : null}
              </span>
              {(selected || working || planned?.targets.includes(id)) && <span className="reticle" />}
              {(show || active) && (
                <span className={`pin-label ${below ? 'below' : ''} ${shift ? 'shifted' : ''}`} style={{ transform: `translateX(${shift}px)` }}>
                  {active && <span className="pin-city"><img src={flagUrl(id)} alt="" />{places[id].city}</span>}
                  <span className="map-ip">{ip}</span>
                  {active && <span className="pin-detail">{origin ? 'Источник заражения' : statusText[status]}
                    {bonus && <span>{specialEffects[game.bonus!.kind]} · {Math.ceil(game.bonus!.until - game.elapsed)} с</span>}
                    {node.method && <span>{node.method}{parent !== null && <><br />Из: {game.nodes[parent].ip}</>}</span>}
                    {selected && planned && width < 720 && <span>{Math.round((planned.end - planned.start) * 10) / 10} с · +{planned.reward} кр.</span>}
                  </span>}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="map-top">
        <div className="map-name"><Globe size={21} /> <h2>{game.scenario.rules.title}{game.level > 1 ? ` ${two(game.level)}` : ''}</h2>
          {game.challenge !== 'classic' && <span>{challenges[game.challenge].name}</span>}
        </div>
        <button type="button" className="table-toggle" onClick={onTable}><Radar size={19} /> Узлы</button>
        <div className="time-controls" aria-label="Время игры">
          <time><Clock3 size={17} />{clock(game.elapsed)}</time>
          <div className="speed-buttons">
            <button type="button" className={paused ? 'playing' : ''} onClick={() => onSpeed(0)} title={paused ? 'Продолжить' : 'Пауза'} aria-label={paused ? 'Продолжить' : 'Пауза'}>
              {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
            </button>
            {[1, 2, 3].map(n => (
              <button type="button" key={n} className={!paused && speed === n ? 'playing' : ''} aria-pressed={!paused && speed === n} onClick={() => onSpeed(n)}>x{n}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="infection-count"><Biohazard size={21} /> <span>Заражено:</span> <b>{countInfected(game)}</b><i>/</i>{game.nodes.length}
        {rush && <small>x3 {clock(timeLimit(game)).slice(3)}</small>}
        {combo && <small>Серия {game.streak}<span style={{ width: `${game.job ? 100 : comboLeft * 100}%` }} /></small>}
      </div>
      <div className="map-controls">
        <div>
          <button type="button" aria-label="Увеличить карту" title="Увеличить карту" disabled={zoom >= 3.5} onClick={() => resize(0.5)}><Plus size={19} /></button>
          <button type="button" aria-label="Уменьшить карту" title="Уменьшить карту" disabled={zoom <= 1} onClick={() => resize(-0.5)}><Minus size={19} /></button>
        </div>
        <button type="button" aria-label="Центрировать карту" title="Центрировать карту" onClick={() => resize(0)}><LocateFixed size={18} /></button>
      </div>
      {children}
    </section>
  )
}