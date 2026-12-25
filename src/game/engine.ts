import {
  abilities, cost, defaultScenario, duration, getButton, maxRank, two, upgrades,
  type NodeStatus, type Scenario,
} from './config'
import { challenges, chainWindow, planAttack, signalSource, specialEffects, victoryPrize, type Challenge, type Job, type Special } from './challenges'
import { headline, interpolate, random, waveReport, type Report } from './news'
import { address, distance, hubs, places } from './world'

export interface GameNode {
  id: number
  ip: string
  status: NodeStatus
  parent: number | null
  takenAt: number
  method?: string
}

interface Contract {
  kind: 'capture' | 'credits' | 'combo' | 'mix' | 'streak' | 'city'
  target?: number
  label: string
  goal: number
  reward: number
  progress: number
  used: number[]
}

export interface Game {
  scenario: Scenario
  nodes: GameNode[]
  found: number
  seed: number
  level: number
  challenge: Challenge
  startedAt: number | null
  elapsed: number
  first: number | null
  job: Job | null
  wallet: number
  ranks: number[]
  boosts: number[]
  recharges: number[]
  news: Report[]
  nextNews: number
  nextNode: number
  nextRecovery: number
  nextBonus: number
  bonus: { id: number; until: number; kind: Special } | null
  contract: Contract
  completed: number
  lastAttack: number
  lastAction: number | null
  streak: number
  totalAttacks: number
  receipt: { reward: number; message: string } | null
  won: boolean
}

function contract(index: number, level: number, scenario: Scenario, game?: Game): Contract {
  const options = new Set(abilities.map((_, i) => getButton(scenario, i).action))
  const reward = 300 + Math.min(level - 1, 10) * 50 + index % 5 * 75
  const base = { label: 'Заразите 3 узла', kind: 'capture' as const, progress: 0, goal: 3, reward, used: [] }
  const sequence = index && game ? 1 + ((index - 1 + (level - 1) * 3) % 6) : 0
  switch (sequence) {
    case 1:
      if (options.size >= 2) return { ...base, label: 'Примените 2 вида атак', kind: 'mix', goal: 2 }
      return base
    case 2:
    case 6: {
      const open = game?.nodes.slice(0, game.found).filter(n => n.status === 'open') ?? []
      if (!open.length) return base
      const { id } = open[((game?.seed ?? 0) + index) % open.length]
      return { ...base, kind: 'city', goal: 1, target: id, label: `Цель: ${places[id].city}` }
    }
    case 5: return { ...base, label: 'Соберите 600 кр.', kind: 'credits', goal: 600 }
    case 3:
      if (options.has(0)) return { ...base, label: 'Серия из 3 атак', kind: 'streak' }
      return base
    case 4:
      if ([...options].some(n => n >= 3)) return { ...base, label: 'Заразите 2 узла за раз', kind: 'combo', goal: 2 }
      return base
    default: return base
  }
}

export function createGame(scenario = defaultScenario, previous?: Game, challenge: Challenge = scenario.rules.challenge, seed = Math.floor(Math.random() * 1e8)): Game {
  const level = previous ? previous.level + 1 : 1
  const roll = random(seed)
  const nodes = Array.from({ length: scenario.rules.count }, (_, id): GameNode => ({
    id, ip: address(id, level, seed), parent: null, takenAt: 0,
    status: (level === 1 && id < 16 ? hubs.includes(id) : id === 0 || roll(10) < 3) ? 'open' : 'locked',
  }))
  const firstReport = previous || challenge !== 'classic' ? `Сеть ${two(level)}. Режим «${challenges[challenge].name}». ${challenges[challenge].description}`
    : headline('world', nodes[roll(16)], seed * 97, [], scenario.materials)
  return {
    scenario, level, seed, nodes, challenge, found: 16, first: null, elapsed: 0, job: null, startedAt: null,
    ranks: previous?.ranks ?? abilities.map(a => a.price ? 0 : 1),
    boosts: previous?.boosts ?? upgrades.map(() => 0),
    wallet: previous?.wallet ?? scenario.rules.initial,
    recharges: abilities.map(() => 0), news: [{ time: 0, text: firstReport }],
    nextNews: 11, nextNode: 8, nextRecovery: 0, nextBonus: challenge === 'pulse' ? 5 : 27, bonus: null,
    contract: contract(0, level, scenario), completed: 0, lastAttack: 0, lastAction: null, streak: 0,
    totalAttacks: 0, receipt: null, won: false,
  }
}

export const countInfected = (game: Game) => game.nodes.filter(n => n.status === 'infected').length

export function recoveryTime(game: Game) {
  const base = game.scenario.rules.recovery
  if (!base) return 0
  return Math.max(18, base - (game.level - 1) * 4) + 8 * game.boosts[1]
}

export function attackIssue(game: Game, slot: number, ip: string) {
  const { action } = getButton(game.scenario, slot)
  if (game.won) return 'Эта сеть уже захвачена.'
  if (game.job) return 'Дождитесь завершения текущей атаки.'
  if (!game.ranks[action]) return 'Откройте эту атаку в магазине.'
  if (!ip.trim()) return 'Выберите уязвимый узел на карте или в таблице.'
  const node = game.nodes.slice(0, game.found).find(n => n.ip === ip.trim())
  if (!node) return 'IP не найден. Введите адрес из таблицы игровых узлов.'
  if (node.status === 'locked') return 'Узел защищён. Атаковать можно только уязвимые узлы.'
  if (node.status === 'infected') return 'Этот узел уже заражён. Выберите другую цель.'
  if (game.recharges[action] > game.elapsed) return `Перезарядка: ${Math.ceil(game.recharges[action] - game.elapsed)} с.`
  return null
}

export function launch(game: Game, slot: number, ip: string): Game {
  if (attackIssue(game, slot, ip)) return game
  const goal = game.nodes.find(n => n.ip === ip.trim())!.id
  const job = planAttack(game, slot, goal)
  return { ...game, job, startedAt: game.startedAt ?? job.start, bonus: job.special ? null : game.bonus }
}

export function buy(game: Game, type: 'tool' | 'upgrade', id: number): Game {
  if (type === 'upgrade' && id === 1 && !game.scenario.rules.recovery) return game
  const property = type === 'tool' ? 'ranks' : 'boosts'
  const ranks = [...game[property]]
  const price = cost(type, id, ranks[id])
  if (price > game.wallet || ranks[id] >= (type === 'tool' ? maxRank : 3)) return game
  ranks[id]++
  const nextRecovery = game.nextRecovery + (type === 'upgrade' && id === 1 && game.first !== null ? 8 : 0)
  return { ...game, wallet: game.wallet - price, nextRecovery, [property]: ranks }
}

// Tick helpers only modify a fresh snapshot. Node ids always index the local board.
function report(g: Game, text: string) {
  g.news = [{ time: g.elapsed, text }, ...g.news.slice(0, 511)]
  g.nextNews = Math.max(g.nextNews, g.elapsed + 6)
}

export function customize(game: Game, scenario: Scenario) {
  const updated = { ...game, scenario }
  const material = scenario.materials.find(item => item.type === 'news' && !game.scenario.materials.includes(item))
  if (material) report(updated, interpolate(material.text, game.nodes[game.first ?? 0]))
  const actions = new Set(abilities.map((_, i) => getButton(scenario, i).action))
  const kind = game.contract.kind
  if ((kind === 'mix' && actions.size < 2) || (kind === 'combo' && ![...actions].some(a => a >= 3)) || (kind === 'streak' && !actions.has(0))) {
    updated.contract = contract(0, game.level, scenario)
  }
  return updated
}

function reveal(g: Game, count: number, center?: number) {
  const candidates = g.nodes.slice(0, g.found).filter(n => n.status === 'locked')
  if (center !== undefined) candidates.sort((a, b) => distance(a.id, center) - distance(b.id, center))
  const ids = candidates.slice(0, count).map(n => n.id)
  if (ids.length) g.nodes = g.nodes.map(n => ids.includes(n.id) ? { ...n, status: 'open' } : n)
  return ids
}

function progress(g: Game, job: Job, reward: number) {
  const task = { ...g.contract }
  switch (task.kind) {
    case 'capture': task.progress += job.targets.length; break
    case 'city': if (job.targets.includes(task.target!)) task.progress++; break
    case 'credits': task.progress += reward; break
    case 'streak': task.progress++; break
    case 'combo': task.progress = Math.max(task.progress, job.targets.length); break
    case 'mix':
      task.used = [...new Set([...task.used, job.button.action])]
      task.progress = task.used.length
      break
  }
  if (task.progress >= task.goal) {
    g.completed++
    g.contract = contract(g.completed, g.level, g.scenario, g)
    return task.reward
  }
  g.contract = task
  return 0
}

function resolveAttack(g: Game, job: Job) {
  const { targets, button, reward } = job
  const main = targets[0]
  if (g.first === null) {
    g.first = main
    g.nextRecovery = g.elapsed + recoveryTime(g)
  }
  g.streak = job.streak
  g.lastAction = button.action
  g.lastAttack = g.elapsed
  g.totalAttacks++
  g.job = null
  g.recharges = g.recharges.map((r, i) => {
    if (job.special === 'recharge') return 0
    return i === button.action ? g.elapsed + duration(i, g.ranks[i], true) : r
  })
  g.nodes = g.nodes.map(node => {
    const index = targets.indexOf(node.id)
    if (index < 0) return node
    const parent = node.id === g.first ? null : signalSource(job, index)
    return { ...node, status: 'infected', parent, takenAt: g.elapsed, method: button.name }
  })
  g.found = Math.min(g.found + targets.length, g.nodes.length)
  const amount = (button.action === 2 ? 3 : 1) + g.boosts[2]
  reveal(g, amount, main)
  const taskLabel = g.contract.label
  const extra = progress(g, job, reward)
  g.won = countInfected(g) === g.nodes.length
  g.wallet += reward + extra + (g.won ? victoryPrize(g) : 0)
  const message = extra ? 'Задание выполнено' : job.special ? specialEffects[job.special] : targets.length === 1 ? 'Узел заражён' : `Заражено узлов: ${targets.length}`
  g.receipt = { reward: reward + extra, message }
  if (extra) report(g, `Задание выполнено: «${taskLabel}». Бонус: ${extra} кр.`)
  const seed = g.seed + g.totalAttacks * 9581
  const news = button.message ? interpolate(button.message, g.nodes[main]) :
    targets.length > 1 ? waveReport(seed, button.name, g.nodes[job.source ?? main].ip, targets.length) :
    headline('capture', g.nodes[main], seed, g.news)
  report(g, news)
}

function spawnBonus(g: Game) {
  const seed = g.seed + Math.floor(g.elapsed * 1949)
  const roll = random(seed)
  const eligible = g.nodes.slice(0, g.found).filter(n => n.status === 'open' && !g.job?.targets.includes(n.id))
  if (!eligible.length) return
  const node = eligible[roll(eligible.length)]
  const choices: Special[] = ['credits']
  if (eligible.length > 1) choices.push('spread')
  if (g.recharges.some(r => r > g.elapsed)) choices.push('recharge')
  const kind = choices[roll(choices.length)]
  const interval = g.challenge === 'pulse' ? 13 : 28
  g.bonus = { id: node.id, kind, until: g.elapsed + interval }
  g.nextBonus = g.elapsed + interval + (g.challenge === 'pulse' ? 0 : 7 + roll(10))
  report(g, headline('bonus', node, seed, g.news, [], specialEffects[kind]))
}

function broadcast(g: Game) {
  const seed = g.seed + Math.floor(g.elapsed * 1117)
  const roll = random(seed)
  const known = g.nodes.slice(0, g.found)
  const protectedCount = known.filter(n => n.status === 'locked').length
  if (roll(4) === 0 && protectedCount > (g.first === null ? known.length * 0.35 : 0)) {
    const [id] = reveal(g, 1, roll(g.found))
    report(g, headline('open', g.nodes[id], seed, g.news))
  } else {
    report(g, headline('world', known[roll(g.found)], seed, g.news, g.scenario.materials))
  }
  g.nextNews = g.elapsed + 9 + roll(6)
}

export function tick(game: Game, seconds: number): Game {
  if (game.won || !seconds) return game
  const g = { ...game, elapsed: game.elapsed + seconds }
  if (g.bonus && g.bonus.until <= g.elapsed) g.bonus = null
  if (!g.job && g.streak > 0 && g.elapsed - g.lastAttack > chainWindow) {
    g.streak = 0
    if (g.contract.kind === 'streak') g.contract = { ...g.contract, progress: 0 }
  }
  if (g.elapsed >= g.nextNode && g.found < g.nodes.length) {
    g.found++
    g.nextNode = g.elapsed + 8
  }
  if (g.job && g.elapsed >= g.job.end) resolveAttack(g, g.job)
  if (g.won) return g
  if (g.elapsed >= g.nextBonus && !g.bonus) spawnBonus(g)
  if (g.elapsed >= g.nextNews) broadcast(g)
  if (g.first !== null && recoveryTime(g) && g.elapsed >= g.nextRecovery) {
    const retired = g.nodes.filter(n => n.status === 'infected' && n.id !== g.first && n.id !== g.job?.source && g.elapsed - n.takenAt >= 15)
      .sort((a, b) => a.takenAt - b.takenAt).slice(0, g.challenge === 'echo' ? 2 : 1)
    for (const oldest of retired) {
      g.nodes = g.nodes.map(n => n.id === oldest.id ? { ...n, parent: null, status: 'locked', method: undefined } :
        n.parent === oldest.id ? { ...n, parent: g.first } : n)
      report(g, headline('recovered', oldest, g.seed + Math.floor(g.elapsed * 1281), g.news))
    }
    g.nextRecovery = g.elapsed + recoveryTime(g)
  }
  // Keep the board playable even when there are no open pieces left.
  if (g.first !== null && !g.nodes.slice(0, g.found).some(n => n.status === 'open')) reveal(g, 2, g.first)
  return g
}