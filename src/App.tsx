import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Check, Info } from 'lucide-react'
import { Controls, News } from './components/Controls'
import { GameMap } from './components/GameMap'
import { Header, type Panel, type Preferences } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { Dialogs } from './components/Dialogs'
import { abilities, credits, defaultScenario, getButton, type Scenario } from './game/config'
import { attackIssue, buy, createGame, customize, launch, tick, type Game } from './game/engine'
import { planAttack, type Challenge } from './game/challenges'
import { sound, type Tone } from './game/audio'

const storeKey = 'shno:game:2'
const optionsKey = 'shno:options:1'

function read<T>(key: string, fallback: () => T) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback()
  } catch { return fallback() }
}

function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Private browsing can disable storage. */ }
}

type Notice = { message: string; kind: 'info' | 'error' | 'reward'; stamp: number }

export default function App() {
  const [game, setGame] = useState<Game>(() => read(storeKey, () => createGame()))
  const [options, setOptions] = useState<Preferences>(() => read(optionsKey, () => ({
    audio: true, labels: true, reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  })))
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  const [slot, setSlot] = useState(() => abilities.findIndex((_, i) => !!game.ranks[getButton(game.scenario, i).action]))
  const [ip, setIP] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [shopItem, setShopItem] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const receipt = useRef(game.receipt)
  const session = useRef(game)
  const target = game.nodes.slice(0, game.found).find(n => n.ip === ip.trim())?.id ?? null
  const planned = target !== null && game.nodes[target].status === 'open' && !game.job ? planAttack(game, slot, target) : null
  const runningSpeed = paused || panel || game.won ? 0 : speed
  const modal = game.won ? 'win' : panel

  const show = useCallback((message: string, kind: Notice['kind'] = 'info') => {
    setNotice({ message, kind, stamp: Date.now() })
  }, [])
  const play = useCallback((type: Tone) => { if (options.audio) sound(type) }, [options.audio])

  useEffect(() => {
    if (!runningSpeed) return
    const id = window.setInterval(() => {
      if (!document.hidden) setGame(current => tick(current, 0.25 * runningSpeed))
    }, 250)
    return () => clearInterval(id)
  }, [runningSpeed])

  // Save each player decision, but avoid serializing the entire news archive every tick.
  useEffect(() => { session.current = game }, [game])
  useEffect(() => { save(storeKey, session.current) },
    [game.job, game.wallet, game.scenario, game.news, Math.floor(game.elapsed / 5)])
  useEffect(() => {
    const flush = () => save(storeKey, session.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])
  useEffect(() => { save(optionsKey, options) }, [options])

  useEffect(() => {
    if (!game.receipt || game.receipt === receipt.current) return
    receipt.current = game.receipt
    show(`${game.receipt.message}  +${credits(game.receipt.reward)} кр.`, 'reward')
    play('reward')
  }, [game.receipt, play, show])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), notice.kind === 'error' ? 3800 : 2650)
    return () => clearTimeout(id)
  }, [notice])

  useEffect(() => {
    const update = () => setFullscreen(!!document.fullscreenElement)
    const reset = () => { setDrawer(false); setHover(null) }
    document.addEventListener('fullscreenchange', update)
    window.addEventListener('resize', reset)
    return () => {
      document.removeEventListener('fullscreenchange', update)
      window.removeEventListener('resize', reset)
    }
  }, [])

  function open(next: Panel, item: number | null = null) {
    setShopItem(item)
    setDrawer(false)
    setHover(null)
    setNotice(null)
    setPanel(next)
  }

  function choose(id: number) {
    setIP(game.nodes[id].ip)
    setNotice(null)
    setDrawer(false)
    setHover(null)
  }

  function chooseSlot(i: number) {
    const action = getButton(game.scenario, i).action
    if (!game.ranks[action]) { open('shop', action); return }
    setSlot(i)
    if (window.matchMedia('(hover: none)').matches) show(abilities[action].description)
  }

  function launchAttack() {
    const issue = attackIssue(game, slot, ip)
    if (issue) { play('error'); show(issue, 'error'); return }
    setGame(current => launch(current, slot, ip))
    play('launch')
    setIP(''); setHover(null); setNotice(null); setPaused(false)
  }

  function changeSpeed(n: number) {
    if (!n) setPaused(value => !value)
    else { setSpeed(n); setPaused(false) }
  }

  function applyScenario(scenario: Scenario, restart: boolean) {
    const next = restart ? createGame(scenario) : customize(game, scenario)
    setGame(next)
    const edited = scenario.buttons.findIndex((b, i) => b && b !== game.scenario.buttons[i] && next.ranks[b.action])
    if (restart || !next.ranks[getButton(scenario, slot).action]) {
      setSlot(abilities.findIndex((_, i) => !!next.ranks[getButton(scenario, i).action]))
    } else if (edited !== -1) setSlot(edited)
    if (restart) {
      setIP(''); setPaused(false); setSpeed(1); setPanel(null)
      show(`Запущена сеть: ${scenario.rules.title}`)
    }
  }

  function nextLevel(challenge: Challenge) {
    setGame(createGame(game.scenario, game, challenge))
    setIP(''); setPaused(false); setPanel(null); setNotice(null)
  }

  async function toggleScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { show('Полноэкранный режим недоступен в этом браузере.') }
  }

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || modal) return
      if (e.key === 'Escape') { setDrawer(false); setIP(''); setNotice(null); return }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (/^[1-6]$/.test(e.key)) chooseSlot(Number(e.key) - 1)
      if (e.code === 'Space') { e.preventDefault(); changeSpeed(0) }
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) launchAttack()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  return (
    <MotionConfig reducedMotion={options.reduced ? 'always' : 'never'}>
      <div className={`game-screen ${options.reduced ? 'low-motion' : ''}`}
        onClickCapture={e => { if ((e.target as Element).closest('button:not([disabled])')) play('click') }}>
        <Header wallet={game.wallet} audio={options.audio} fullscreen={fullscreen} onOpen={open}
          onSound={() => { if (!options.audio) sound('click'); setOptions({ ...options, audio: !options.audio }) }}
          onFullscreen={toggleScreen} />
        <div className="game-body">
          <Sidebar game={game} key={game.seed} hover={hover} selection={target} onHover={setHover} onTarget={choose}
            visible={drawer} onClose={() => setDrawer(false)} onOpen={open} />
          <main className="game-main">
            <GameMap key={game.seed} game={game} planned={planned} selection={target} hover={hover} onHover={setHover} onTarget={choose}
              paused={paused} speed={runningSpeed} onSpeed={changeSpeed} onTable={() => setDrawer(true)}
              labels={options.labels} reduced={options.reduced}>
              <AnimatePresence>
                {notice && <motion.div key={notice.stamp} className={`notice ${notice.kind}`} role="status"
                  initial={{ y: 9, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -4, opacity: 0 }}>
                  {notice.kind === 'reward' ? <Check size={18} /> : <Info size={17} />} {notice.message}
                </motion.div>}
              </AnimatePresence>
            </GameMap>
            <News game={game} onOpen={() => open('history')} />
            <Controls game={game} planned={planned} slot={slot} ip={ip} target={target} onSlot={chooseSlot}
              onIP={value => { setIP(value); setNotice(null) }} onLaunch={launchAttack} />
          </main>
        </div>
        {modal && <Dialogs panel={modal} game={game} options={options} shopItem={shopItem} setOptions={setOptions}
          onOpen={open} onClose={() => setPanel(null)} onScenario={applyScenario} onNext={nextLevel}
          onChoose={id => { choose(id); setPanel(null) }}
          onReset={() => applyScenario(defaultScenario, true)}
          onBuy={(type, id) => {
            setGame(g => buy(g, type, id))
            play('purchase')
            if (type === 'tool' && !game.ranks[id]) {
              const match = abilities.findIndex((_, i) => getButton(game.scenario, i).action === id)
              if (match !== -1) setSlot(match)
            }
          }} />}
      </div>
    </MotionConfig>
  )
}