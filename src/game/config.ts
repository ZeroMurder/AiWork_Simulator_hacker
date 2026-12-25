import spider from '../assets/virus.webp'
import helmet from '../assets/trojan.webp'
import globe from '../assets/web.webp'
import bolt from '../assets/ddos.webp'
import cobra from '../assets/worm.webp'
import skull from '../assets/bot.webp'
import type { Challenge } from './challenges'

export const abilities = [
  { name: 'Вирус', icon: spider, time: 4, reload: 0, price: 0, description: 'Заражает уязвимый узел. Не требует перезарядки.' },
  { name: 'Троян', icon: helmet, time: 6, reload: 9, price: 0, description: 'Заражает один узел и приносит тройную награду.' },
  { name: 'Web-Hack', icon: globe, time: 5, reload: 14, price: 0, description: 'Заражает цель и делает ещё три узла уязвимыми.' },
  { name: 'DDoS', icon: bolt, time: 6, reload: 18, price: 0, description: 'Одновременно заражает цель и соседний уязвимый узел.' },
  { name: 'Червь', icon: cobra, time: 7, reload: 27, price: 950, description: 'Выстраивает цепочку из трёх уязвимых узлов.' },
  { name: 'Ботнет', icon: skull, time: 8, reload: 45, price: 2400, description: 'Распространяет сигнал сразу на пять уязвимых узлов.' },
]

export const upgrades = [
  { name: 'Усилитель', price: 800, description: 'Увеличивает награду за каждый узел на 20%.' },
  { name: 'Стабилизатор', price: 1100, description: 'Увеличивает интервал восстановления защиты на 8 секунд.' },
  { name: 'Резонатор', price: 1500, description: 'Каждая атака открывает ещё один защищённый узел.' },
]

export type NodeStatus = 'open' | 'locked' | 'infected'
export const statusText = { open: 'Уязвим', locked: 'Защищён', infected: 'Заражён' }
export const maxRank = 5
export const maxMaterials = 18

export interface CustomButton {
  name: string
  icon: number
  action: number
  message: string
}

export interface Material {
  type: 'map' | 'news'
  text: string
  x: number
  y: number
  red: boolean
}

export interface Rules {
  title: string
  count: number
  recovery: number
  initial: number
  challenge: Challenge
}

export interface Scenario {
  buttons: (CustomButton | null)[]
  materials: Material[]
  rules: Rules
}

export const defaultRules: Rules = { title: 'Глобальная сеть', count: 36, recovery: 55, initial: 1250, challenge: 'classic' }
export const defaultScenario: Scenario = { rules: defaultRules, buttons: abilities.map(() => null), materials: [] }

export function getButton(scenario: Scenario, slot: number): CustomButton {
  return scenario.buttons[slot] || { name: abilities[slot].name, icon: slot, action: slot, message: '' }
}

export function cost(type: 'tool' | 'upgrade', id: number, rank: number) {
  if (type === 'upgrade') return Math.round(upgrades[id].price * 1.8 ** rank / 10) * 10
  return rank === 0 ? abilities[id].price : (350 + id * 100) * rank
}

export function duration(id: number, rank: number, reload = false) {
  const ability = abilities[id]
  return Math.round((reload ? ability.reload : ability.time) * (1 - 0.1 * (Math.max(1, rank) - 1)) * 10) / 10
}

export function credits(value: number) {
  return value.toLocaleString('ru-RU')
}

export const two = (v: number) => String(v).padStart(2, '0')
export const clock = (s: number) => [Math.floor(s / 3600), Math.floor((s / 60) % 60), Math.floor(s % 60)].map(two).join(':')

// Import only the small declarative model. Custom text is always rendered as plain text.
export function parseScenario(data: string): Scenario {
  const parsed = JSON.parse(data)
  const index = (n: number) => Number.isInteger(n) && n >= 0 && n < abilities.length
  const text = (s: unknown, max: number) => {
    if (typeof s !== 'string' || s.length > max) throw Error()
    return s.trim()
  }
  if (parsed.version !== 1 || !Array.isArray(parsed.buttons) || parsed.buttons.length !== 6 ||
      !Array.isArray(parsed.materials) || parsed.materials.length > maxMaterials) throw Error()
  const buttons = parsed.buttons.map((b: CustomButton | null) => {
    if (!b) return null
    if (!index(b.action) || !index(b.icon) || !text(b.name, 12)) throw Error()
    return { action: b.action, icon: b.icon, name: text(b.name, 12), message: text(b.message, 110) }
  })
  if (!buttons.some((b: CustomButton | null, i: number) => !abilities[b?.action ?? i].price)) throw Error()
  const materials = parsed.materials.map((m: Material) => {
    if (!['news', 'map'].includes(m.type) || ![m.x, m.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) throw Error()
    if (!text(m.text, m.type === 'news' ? 110 : 28)) throw Error()
    return { type: m.type, text: m.text.trim(), x: m.x, y: m.y, red: !!m.red }
  })
  const { title, recovery, count, initial, challenge } = parsed.rules as Rules
  if (!['classic', 'echo', 'relay', 'rush', 'pulse', 'orbit'].includes(challenge) ||
      ![18, 24, 36, 48].includes(count) || ![0, 30, 55, 90].includes(recovery) ||
      !Number.isInteger(initial) || initial < 0 || initial > 99999 || !text(title, 32)) throw Error()
  return { rules: { title: title.trim(), recovery, count, initial, challenge }, buttons, materials }
}