import { Crosshair, History, LockKeyhole, Radio, Terminal, X } from 'lucide-react'
import { motion } from 'motion/react'
import { abilities, credits, duration, getButton } from '../game/config'
import type { Job } from '../game/challenges'
import { Token } from './Header'
import type { Game } from '../game/engine'
import { places } from '../game/world'

export function News({ game, onOpen }: { game: Game; onOpen: () => void }) {
  const current = game.news[0]
  return (
    <button type="button" className="news-strip" onClick={onOpen} aria-label="Лента новостей" title="Открыть ленту новостей">
      <span className="news-mark"><Radio size={23} /><span>Новости</span></span>
      <span className="news-window">
        <motion.span key={`${current.time}${current.text}`} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.42 }}>
          {current.text}
        </motion.span>
      </span>
      <History size={18} className="news-archive" />
    </button>
  )
}

interface Props {
  game: Game
  slot: number
  ip: string
  target: number | null
  planned: Job | null
  onSlot: (slot: number) => void
  onIP: (ip: string) => void
  onLaunch: () => void
}

export function Controls({ game, slot, ip, target, planned, onIP, onSlot, onLaunch }: Props) {
  const { job, elapsed } = game
  const progress = job ? Math.round((elapsed - job.start) / (job.end - job.start) * 100) : 0
  const waiting = game.recharges[getButton(game.scenario, slot).action] - elapsed
  return (
    <div className="command-deck">
      <div className="abilities" aria-label="Атаки">
        {abilities.map((_, i) => {
          const button = getButton(game.scenario, i)
          const ability = abilities[button.action]
          const rank = game.ranks[button.action]
          const cooldown = game.recharges[button.action] - elapsed
          const locked = !rank
          return (
            <button key={i} type="button" className={`ability ${i === slot ? 'active' : ''} ${locked ? 'locked' : ''} ${cooldown > 0 ? 'cooldown' : ''}`}
              aria-pressed={i === slot} aria-label={`${button.name}${locked ? ', открыть в магазине' : ''}`} onClick={() => onSlot(i)}>
              <span className="ability-inner">
                <span className="ability-key">{i + 1}</span>
                {locked && <LockKeyhole size={15} className="ability-lock" />}
                {rank > 1 && <span className="ability-level">Lv.{rank}</span>}
                <img className="ability-art" src={abilities[button.icon].icon} alt="" draggable="false" />
                <span className={`ability-name ${button.name.length > 9 ? 'long' : ''}`}>{button.name}</span>
                {cooldown > 0 && <span className="cooldown-label">{Math.ceil(cooldown)} с</span>}
                {i === slot && <i className="glint" />}
              </span>
              <span className="ability-tooltip" role="tooltip">
                <b>{button.name} <span>{locked ? `${ability.price} кр.` : `${duration(button.action, rank)} с`}</span></b>
                {ability.description}{locked ? ' Доступно в магазине.' : ability.reload ? ` Перезарядка: ${duration(button.action, rank, true)} с.` : ''}
              </span>
            </button>
          )
        })}
      </div>
      <form className="attack-form" onSubmit={e => { e.preventDefault(); onLaunch() }}>
        <label className="address-input">
          <Terminal size={24} strokeWidth={2.4} />
          <input type="text" value={ip} onChange={e => onIP(e.target.value.replace(/,/g, '.'))} placeholder={job ? `${job.button.name}: ${game.nodes[job.targets[0]].ip}` : 'Введите IP-адрес цели...'} maxLength={32}
            autoComplete="off" autoCapitalize="none" spellCheck="false" aria-label="IP-адрес цели" inputMode="decimal" />
          {target !== null && <span className="input-target">{places[target].city}</span>}
          {planned && <span className="estimate">{Math.round((planned.end - planned.start) * 10) / 10} с <Token size={16} />+{credits(planned.reward)}</span>}
          {ip && <button type="button" aria-label="Очистить IP-адрес" onClick={() => onIP('')}><X size={18} /></button>}
        </label>
        <button type="submit" className={`attack-button ${job || waiting > 0 ? 'charging' : ''}`} disabled={!!job}>
          {job && <span className="charge-progress" style={{ width: `${progress}%` }} />}
          <Crosshair size={23} strokeWidth={2.3} />
          <span>{job ? `Атака ${progress}%` : waiting > 0 ? `Заряд ${Math.ceil(waiting)} с` : 'Атаковать'}</span>
          <i className="glint" />
        </button>
      </form>
    </div>
  )
}