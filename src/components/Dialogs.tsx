import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight, Check, CircleHelp, CircuitBoard, Clock3, Coins, Crosshair,
  History, LockKeyhole, Radio, RotateCcw, Settings, Shield, ShoppingCart, Trophy, Wrench, X,
} from 'lucide-react'
import { motion } from 'motion/react'
import notices from '../assets/notices.txt?raw'
import { abilities, clock, cost, credits, duration, maxRank, two, upgrades, type Scenario } from '../game/config'
import { countInfected, recoveryTime, type Game } from '../game/engine'
import { challenges, nextChoices, victoryPrize, type Challenge } from '../game/challenges'
import { Brand, Token, type Panel, type Preferences } from './Header'
import { Editor } from './Editor'

interface Props {
  panel: Panel
  game: Game
  shopItem: number | null
  options: Preferences
  setOptions: (next: Preferences) => void
  onChoose: (id: number) => void
  onClose: () => void
  onOpen: (p: Panel) => void
  onReset: () => void
  onScenario: (scenario: Scenario, restart: boolean) => void
  onBuy: (type: 'tool' | 'upgrade', id: number) => void
  onNext: (challenge: Challenge) => void
}

const titles = {
  shop: ['Магазин', ShoppingCart], settings: ['Настройки', Settings], tools: ['Инструментарий', Wrench],
  help: ['Как играть', CircleHelp], history: ['Лента новостей', Radio], mission: ['Задание', Crosshair], win: ['Сеть захвачена', Trophy],
} as const

function Shop({ game, shopItem, onBuy }: Pick<Props, 'game' | 'shopItem' | 'onBuy'>) {
  const [type, setType] = useState<'tool' | 'upgrade'>('tool')
  const [purchased, setPurchased] = useState<number | null>(null)
  const item = useRef<HTMLDivElement>(null)
  const isTool = type === 'tool'
  const list = isTool ? abilities : upgrades
  const limit = isTool ? maxRank : 3
  useEffect(() => {
    const frame = requestAnimationFrame(() => item.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [type])
  useEffect(() => {
    if (purchased === null) return
    const timer = window.setTimeout(() => setPurchased(null), 1250)
    return () => clearTimeout(timer)
  }, [purchased])
  return (
    <>
      <div className="shop-tabs flex items-center justify-between gap-2">
        <div className="tabs">
          <button aria-pressed={isTool} onClick={() => { setPurchased(null); setType('tool') }}>Атаки</button>
          <button aria-pressed={!isTool} onClick={() => { setPurchased(null); setType('upgrade') }}>Улучшения</button>
        </div>
        <span className="balance"><Token />{credits(game.wallet)}</span>
      </div>
      <p className="support-text">{isTool ? 'Покупка открывает атаку. Каждый новый уровень сокращает время атаки и перезарядки.' : 'Улучшения сети действуют постоянно, в том числе на следующих уровнях.'}</p>
      <div className="shop-list">
        {list.map((itemData, i) => {
          const rank = (isTool ? game.ranks : game.boosts)[i]
          const price = cost(type, i, rank)
          const aimed = shopItem === i && isTool
          const unavailable = !isTool && i === 1 && !game.scenario.rules.recovery
          const maxed = rank >= limit
          const sold = i === purchased
          const label = rank ? 'Улучшить' : 'Купить'
          const UpgradeIcon = [Coins, Shield, CircuitBoard][i]
          return (
            <div key={type + i} className={`shop-row ${aimed ? 'aimed' : ''}`} ref={aimed ? item : undefined}>
              {isTool ? <img alt="" src={abilities[i].icon} /> : <UpgradeIcon className="text-red" size={32} />}
              <div>
                <div className="shop-title">
                  {itemData.name}
                  {rank ? <span>Ур. {rank}/{limit}</span> : <LockKeyhole size={13} />}
                  {isTool && <span className="shop-time"><Clock3 size={12} />{duration(i, rank)} с</span>}
                </div>
                <p>{unavailable ? 'В этом сценарии восстановление защиты отключено.' : itemData.description}</p>
              </div>
              <button className="price-button" disabled={maxed || sold || unavailable || price > game.wallet}
                title={price > game.wallet && !maxed ? `Нужно ещё ${credits(price - game.wallet)} кр.` : undefined}
                aria-label={`${label} ${itemData.name}, ${price} кредитов`}
                onClick={() => { onBuy(type, i); setPurchased(i) }}>
                {unavailable ? 'Выкл.' : sold ? <><Check size={15} /> Куплено</> : maxed ? 'Макс.' : <><Token size={17} /> {credits(price)}</>}
              </button>
            </div>
          )
        })}
      </div>
      <p className="support-text">Получайте кредиты за заражение узлов и выполнение заданий.</p>
    </>
  )
}

function Options({ options, setOptions, onOpen, onReset }: Pick<Props, 'options' | 'setOptions' | 'onOpen' | 'onReset'>) {
  const [confirm, setConfirm] = useState(false)
  const switches = [['audio', 'Звуковые эффекты'], ['labels', 'IP-адреса на карте'], ['reduced', 'Уменьшить движение']] as const
  return (
    <>
      <div className="options">
        {switches.map(([k, text]) => <button key={k} role="switch" aria-checked={options[k]} onClick={() => setOptions({ ...options, [k]: !options[k] })}>
          {text}<i />
        </button>)}
      </div>
      <div className="dialog-buttons">
        <button className="secondary" onClick={() => onOpen('help')}><CircleHelp size={17} />Как играть</button>
        <button className="secondary" onClick={() => onOpen('tools')}><Wrench size={17} />Инструментарий</button>
      </div>
      {confirm ? <div className="confirm">
        <p>Удалить прогресс и пользовательский сценарий? Сценарий можно заранее сохранить в инструментарии.</p>
        <div className="dialog-buttons">
          <button className="secondary" onClick={() => setConfirm(false)}>Отмена</button>
          <button className="primary" onClick={onReset}>Сбросить игру</button>
        </div>
      </div> : <button className="reset-action" onClick={() => setConfirm(true)}><RotateCcw size={16} />Начать заново</button>}
      <div className="author">Simulator Hacker Number One <span>Автор: <b>Devcooder</b></span></div>
    </>
  )
}

function Instructions() {
  return (
    <div className="instructions">
      <Brand />
      <p>Захватите все узлы игровой сети. Время останавливается, пока открыто окно меню.</p>
      <ol>
        <li><strong>Выберите цель.</strong> Нажмите на красный узел на карте или на строку «Уязвим». Можно вручную ввести IP из таблицы. Новые адреса появляются со временем.</li>
        <li><strong>Запустите атаку.</strong> Выберите кнопку и нажмите «Атаковать». Первый заражённый узел станет постоянным источником. Дальше сигнал идёт от ближайшего захваченного узла.</li>
        <li><strong>Расширяйте сеть.</strong> Успешная атака ослабляет защиту соседей. У молнии на карте есть временный бонус: дополнительные кредиты, ещё одна цель или сброс перезарядки. Запустите новую атаку в течение 14 с после предыдущей для продолжения серии.</li>
        <li><strong>Развивайтесь.</strong> Покупайте новые атаки и ускоряйте старые в магазине. После победы выберите режим следующей сети. Кредиты и улучшения сохраняются.</li>
      </ol>
      <p className="support-text">Клавиши 1–6 выбирают атаку. Пробел ставит время на паузу. Колесо мыши меняет масштаб, а при увеличении карту можно перетаскивать. Точечная линия показывает будущий маршрут сигнала.</p>
      <div className="author">Локальная симуляция. Все адреса вымышлены.<span>Автор: <b>Devcooder</b></span></div>
      <details className="notices">
        <summary>Материалы и лицензии</summary>
        <pre lang="en">{notices}</pre>
      </details>
    </div>
  )
}

function Mission({ game, onOpen, onChoose }: Pick<Props, 'game' | 'onOpen' | 'onChoose'>) {
  const c = game.contract
  const hints = {
    capture: 'Выберите уязвимый узел на карте. Атакуйте его и ещё две цели любым способом.',
    credits: 'Используйте «Троян» для тройной награды. Выбирайте узлы с высокой ценностью.',
    city: `Заразите узел ${game.nodes[c.target ?? 0].ip}. На карте его отмечает прицел.`,
    combo: 'Выберите DDoS, «Червь» или «Ботнет», когда на карте есть хотя бы две уязвимые цели.',
    mix: 'Завершите атаки двух разных типов. Считается действие кнопки, а не её иконка.',
    streak: 'Начните следующую атаку не позже чем через 14 игровых секунд после завершения предыдущей.',
  }
  return (
    <div className="objectives">
      <p className="overline">Сеть {two(game.level)} / {game.scenario.rules.title}</p>
      <strong className="block-heading">{c.label}</strong>
      <p>{hints[c.kind]}</p>
      <div className="task-meter"><i style={{ width: `${100 * c.progress / c.goal}%` }} /></div>
      <div className="flex items-center justify-between"><span>{c.progress} / {c.goal}</span><span className="prize"><Token size={17} />+{credits(c.reward)}</span></div>
      {c.target !== undefined && <button className="primary" onClick={() => onChoose(c.target!)}><Crosshair size={16} />Выбрать цель</button>}
      <p className="support-text">Задания сменяются автоматически. Награда поступает на баланс сразу после выполнения.</p>
      <hr />
      <strong className="block-heading">{challenges[game.challenge].name} · {countInfected(game)} / {game.nodes.length}</strong>
      <p>{challenges[game.challenge].description}</p>
      <p>Награда за захват сети: {credits(victoryPrize(game))} кр. {recoveryTime(game)
        ? `Защита срабатывает каждые ${recoveryTime(game)} с, но не затрагивает источник.` : 'Восстановление защиты отключено.'}</p>
      <div className="dialog-buttons">
        <button className="secondary" onClick={() => onOpen('help')}><CircleHelp size={17} /> Как играть</button>
        <button className="primary" onClick={() => onOpen('shop')}><ShoppingCart size={17} /> Магазин</button>
      </div>
    </div>
  )
}

function Win({ game, onNext }: Pick<Props, 'game' | 'onNext'>) {
  const choices = nextChoices(game)
  const [next, setNext] = useState(choices[0])
  return (
    <div className="objectives win">
      <p className="overline">Сеть {two(game.level)} / {game.scenario.rules.title}</p>
      <strong className="block-heading">Все узлы под контролем</strong>
      <p>Заражено узлов: {game.nodes.length}. Время: {clock(game.elapsed)}. Завершено заданий: {game.completed}.</p>
      <span className="prize"><Token />+{credits(victoryPrize(game))} за победу</span>
      <hr />
      <p>Выберите режим сети {two(game.level + 1)}. Баланс и покупки останутся с вами.</p>
      <div className="tabs editor-tabs">
        {choices.map(key => <button key={key} onClick={() => setNext(key)} aria-pressed={key === next}>{challenges[key].name}</button>)}
      </div>
      <p className="support-text">{challenges[next].description}</p>
      <button className="primary" onClick={() => onNext(next)}>Следующая сеть <ArrowRight size={18} /></button>
    </div>
  )
}

export function Dialogs(props: Props) {
  const { panel, onClose, game } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, Icon] = titles[panel]
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog className={`dialog dialog-${panel}`} ref={dialog} aria-label={title}
      onCancel={e => { e.preventDefault(); if (panel !== 'win') onClose() }}
      onClick={e => { if (e.target === e.currentTarget && panel !== 'win') onClose() }}>
      <motion.div className="dialog-frame" key={panel} initial={{ opacity: 0, y: 9, scale: 0.982 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .2 }}>
        <div className="dialog-heading">
          <Icon size={23} /><h2>{title}</h2>
          {panel !== 'win' && <button type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}><X size={22} /></button>}
        </div>
        <div className="dialog-body">
          {panel === 'shop' && <Shop {...props} />}
          {panel === 'tools' && <Editor game={game} onScenario={props.onScenario} />}
          {panel === 'settings' && <Options {...props} />}
          {panel === 'help' && <Instructions />}
          {panel === 'mission' && <Mission {...props} />}
          {panel === 'win' && <Win {...props} />}
          {panel === 'history' && <>
            <div className="history-info"><History size={16} />Сеть {two(game.level)} / {clock(game.elapsed)}</div>
            <ol className="history-list">
              {game.news.slice(0, 80).map((item, idx) => <li key={idx}><time>{clock(item.time)}</time><p>{item.text}</p></li>)}
            </ol>
          </>}
        </div>
      </motion.div>
    </dialog>
  )
}