import { useEffect, useRef, useState } from 'react'
import { Biohazard, ChevronRight, Crosshair, ListFilter, Radar, Wrench, X, Zap } from 'lucide-react'
import { credits, statusText, type NodeStatus } from '../game/config'
import type { Game } from '../game/engine'
import { flagUrl, places } from '../game/world'
import { Token, type Panel } from './Header'

const filters = [
  ['all', 'Все узлы'], ['open', 'Уязвимые'], ['locked', 'Защищённые'], ['infected', 'Заражённые'],
] as const

interface Props {
  game: Game
  hover: number | null
  selection: number | null
  visible: boolean
  onHover: (id: number | null) => void
  onTarget: (id: number) => void
  onOpen: (panel: Panel) => void
  onClose: () => void
}

export function Sidebar({ game, hover, selection, visible, onHover, onTarget, onOpen, onClose }: Props) {
  const [filter, setFilter] = useState<NodeStatus | 'all'>('all')
  const [menu, setMenu] = useState(false)
  const table = useRef<HTMLDivElement>(null)
  const lastCount = useRef(game.found)
  const { contract } = game
  const found = game.nodes.slice(0, game.found)
  const nodes = found.filter(n => filter === 'all' || filter === n.status)
  useEffect(() => {
    const list = table.current!
    const resize = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height
      const ideal = Math.max(37, Math.min(54, window.innerHeight * 0.052))
      list.style.setProperty('--row-height', `${height / Math.max(1, Math.round(height / ideal))}px`)
    })
    resize.observe(list)
    return () => resize.disconnect()
  }, [])
  useEffect(() => {
    if (selection === null) return
    const item = table.current?.querySelector(`[data-node="${selection}"]`)
    item?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selection, visible])
  useEffect(() => {
    const list = table.current!
    const added = game.found - lastCount.current
    lastCount.current = game.found
    if (filter !== 'all' || added <= 0 || list.scrollTop === 0) return
    const row = list.firstElementChild?.getBoundingClientRect().height ?? 0
    if (list.scrollHeight - list.clientHeight - list.scrollTop <= added * row + 3) {
      list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
    }
  }, [game.found, filter])

  return (
    <>
      {visible && <button className="drawer-cover" type="button" aria-label="Закрыть таблицу" onClick={onClose} />}
      <aside className={`sidebar ${visible ? 'open' : ''}`}>
        <div className="side-heading">
          <Radar className="radar-icon" size={22} key={game.found} aria-label={`Найдено узлов: ${game.found} из ${game.nodes.length}`} />
          <h2>Сетевые узлы</h2>
          <div className="filter-wrap" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenu(false) }}
            onKeyDown={e => { if (e.key === 'Escape') setMenu(false) }}>
            <button type="button" className={`filter-button ${menu || filter !== 'all' ? 'active' : ''}`} aria-label="Фильтр узлов" title="Фильтр узлов" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <ListFilter size={19} />
            </button>
            {menu && <div className="filter-menu">
              {filters.map(([key, label]) => (
                <button type="button" key={key} aria-pressed={filter === key} onClick={() => {
                  setFilter(key); setMenu(false); table.current?.scrollTo(0, 0)
                }}>
                  {label} <span>{key === 'all' ? found.length : found.filter(n => n.status === key).length}</span>
                </button>
              ))}
            </div>}
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Скрыть узлы"><X size={21} /></button>
        </div>
        <div className="table-header"><span>IP-адрес</span><span>{filter === 'all' ? 'Статус' : filters.find(f => f[0] === filter)?.[1]}</span></div>
        <div className="node-table" ref={table} aria-label="Таблица IP-адресов">
          {nodes.map((node, i) => (
            <button type="button" key={node.ip} className={`node-row ${node.status} ${selection === node.id ? 'chosen' : ''} ${hover === node.id ? 'hovered' : ''}`}
              data-node={node.id} aria-pressed={selection === node.id} title={places[node.id].city}
              style={{ animationDelay: `${node.id < 16 ? i * 0.069 : 0}s` }}
              onPointerEnter={e => { if (e.pointerType === 'mouse') onHover(node.id) }} onPointerLeave={() => onHover(null)} onClick={() => onTarget(node.id)}>
              <span className="ip-cell"><img alt="" src={flagUrl(node.id)} />{node.ip}</span>
              <span className="status-cell">
                {game.contract.target === node.id ? <Crosshair size={14} /> : game.bonus?.id === node.id ? <Zap size={13} fill="currentColor" /> : node.status === 'infected' ? <Biohazard size={14} /> : <i />}
                {statusText[node.status]}
              </span>
            </button>
          ))}
          {!nodes.length && <button type="button" className="empty-filter" onClick={() => setFilter('all')}>Узлов нет. Показать все</button>}
        </div>
        <div className="sidebar-bottom">
          <button type="button" className="mission" onClick={() => onOpen('mission')}>
            <span className="mission-heading"><Crosshair size={18} />Задание<span className="prize"><Token size={16} />+{credits(contract.reward)}</span></span>
            <span className="mission-caption">{contract.label} <span>{contract.progress}<i>/</i>{contract.goal}</span></span>
            <span className="task-meter"><i style={{ width: `${100 * contract.progress / contract.goal}%` }} /></span>
          </button>
          <button type="button" className="tools-button" onClick={() => onOpen('tools')}>
            <Wrench size={19} />Инструментарий<ChevronRight size={17} />
          </button>
        </div>
      </aside>
    </>
  )
}