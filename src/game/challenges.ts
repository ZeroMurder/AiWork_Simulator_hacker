import { duration, getButton } from './config'
import type { Game } from './engine'
import { distance } from './world'

export const challenges = {
  classic: { name: 'Классика', description: 'Заразите все узлы. За каждую быструю атаку в серии начисляется больше кредитов.' },
  echo: { name: 'Эхо', description: 'Каждая вторая атака в серии захватывает дополнительный узел. Защита восстанавливает сразу два узла.' },
  relay: { name: 'Эстафета', description: 'Чередуйте типы атак, чтобы ускорять сигнал на 40%. Повтор одного типа занимает в полтора раза больше времени.' },
  rush: { name: 'Гонка', description: 'Захватите сеть до истечения обратного отсчёта и утройте награду за победу. Отсчёт начнётся с первой атаки.' },
  pulse: { name: 'Импульс', description: 'Чаще появляются узлы с молнией. Награда за них утраивается, а доход от обычных узлов снижается вдвое.' },
  orbit: { name: 'Орбита', description: 'Сигнал между близкими узлами идёт вдвое быстрее. Дальние перелёты занимают больше времени, но приносят двойной доход.' },
}

export type Challenge = keyof typeof challenges
export const variants = Object.keys(challenges) as Challenge[]

export const specialEffects = {
  credits: 'Двойная награда',
  spread: 'Ещё одна цель',
  recharge: 'Сброс перезарядки',
}
export type Special = keyof typeof specialEffects
export const chainWindow = 14

export function nextChoices(game: Game) {
  const options = variants.filter(key => key !== 'classic' && key !== game.challenge)
  const i = game.seed % options.length
  return [options[i], options[(i + 1) % options.length], 'classic'] as Challenge[]
}

export function timeLimit(game: Game) {
  return game.nodes.length * 4 + 10 - (game.startedAt === null ? 0 : game.elapsed - game.startedAt)
}

export function victoryPrize(game: Game) {
  return (800 + game.level * 200) * (game.challenge === 'rush' && timeLimit(game) >= 0 ? 3 : 1)
}

// Target previews and actual jobs come from one snapshot, including any live bonus.
export function planAttack(game: Game, slot: number, goal: number) {
  const button = getButton(game.scenario, slot)
  const { action } = button
  const nearest = (a: number, b: number) => distance(a, goal) - distance(b, goal)
  const open = game.nodes.slice(0, game.found).filter(n => n.status === 'open').map(n => n.id).sort(nearest)
  const sources = game.nodes.filter(n => n.status === 'infected').map(n => n.id).sort(nearest)
  const source = sources.length ? sources[0] : null
  let count = [1, 1, 1, 2, 3, 5][action]
  let seconds = duration(action, game.ranks[action])
  let multiplier = (action === 1 ? 3 : 1) * (1 + game.boosts[0] * 0.2)
  const streak = game.streak + 1
  if (game.challenge === 'echo' && streak % 2 === 0) count++
  if (game.challenge === 'relay' && game.lastAction !== null) seconds *= action === game.lastAction ? 1.5 : 0.6
  if (game.challenge === 'orbit' && source !== null) {
    const near = distance(source, goal) < 0.125
    seconds *= near ? 0.5 : 1.4
    if (!near) multiplier *= 2
  }
  const special = game.bonus && open.slice(0, count).includes(game.bonus.id) ? game.bonus.kind : null
  if (special === 'spread') count++
  if (special === 'credits') multiplier *= 2
  if (game.challenge === 'pulse') multiplier *= special ? 3 : 0.5
  const targets = open.slice(0, count)
  const value = targets.reduce((sum, id) => sum + 55 + (id * 7 + game.seed) % 9 * 5, 0)
  const reward = Math.round((value + (game.level - 1 + Math.min(5, streak - 1)) * 5 * targets.length) * multiplier)
  const start = game.elapsed
  const end = start + Math.round(seconds * 10) / 10
  return { button, source, targets, start, end, reward, streak, special }
}

export type Job = ReturnType<typeof planAttack>

export function signalSource(job: Job, index: number) {
  return job.button.action === 4 && index > 0 ? job.targets[index - 1] : job.source ?? job.targets[0]
}