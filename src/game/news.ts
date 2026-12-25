import type { Material } from './config'
import { places } from './world'

export interface Report {
  time: number
  text: string
}

type Subject = { id: number; ip: string }

export function interpolate(text: string, node: Subject) {
  return text.replace(/\{ip\}/gi, node.ip).replace(/\{город\}/gi, places[node.id].city)
}

export function random(seed: number) {
  let state = seed >>> 0
  return function (n: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor(state * n / 4294967296)
  }
}

type Topic = 'world' | 'open' | 'recovered' | 'capture' | 'bonus'
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function headline(topic: Topic, subject: Subject, seed: number, recent: Report[], materials: Material[] = [], effect?: string) {
  const roll = random(seed)
  const pick = (...a: string[]) => a[roll(a.length)]
  const { city, place } = places[subject.id]
  const { ip } = subject
  const custom = materials.filter(m => m.type === 'news')
  const agency = () => pick('Аналитики', 'Операторы связи', 'Эксперты', 'Исследователи', 'Диспетчеры')
  const anomaly = () => pick('всплеск активности', 'скачок нагрузки', 'необычный сигнал', 'резкий рост трафика', 'серию сбоев')
  const sector = () => pick('городской сети', 'транспортной сети', 'сети спутников', 'цифровом архиве', 'системе связи')
  const name = () => pick('«Вега»', '«Каскад»', '«Неон»', '«Фотон»', '«Атлас»', '«Зенит»', '«Орион»')
  const verbs = () => pick('выявили', 'зафиксировали', 'обнаружили', 'заметили')
  const sources: Record<Topic, (() => string)[]> = {
    world: [
      () => `${agency()} ${verbs()} ${anomaly()} в ${sector()} ${place}.`,
      () => `${cap(place)} ${pick('испытывают', 'запускают', 'тестируют')} ${pick('цифровой щит', 'центр связи', 'сетевой кластер')} ${name()}.`,
      () => `${city}: ${pick('объём данных', 'спрос на серверы', 'поток сообщений', 'трафик')} ${pick('вырос', 'снизился')} на ${roll(44) + 7}% за час.`,
      () => `${agency()} ${place} ${pick('проверяют', 'перезапускают', 'обновляют')} ${pick('систему оповещения', 'резервные каналы', 'спутниковую сеть')}.`,
      () => `${cap(place)} ${pick('временно отключены', 'переходят в автономный режим', 'вновь доступны')} ${pick('электронные табло', 'сервисы навигации', 'городские терминалы')}.`,
      () => `${city}: ${pick('из-за перегрузки', 'после сбоя', 'во время учений')} ${pick('12', '17', '26', '35', '48', '56', '80', '99')} ${pick('станций', 'серверов', 'терминалов')} перешли в резерв.`,
      () => `${agency()} ${place} ${pick('ищут источник помех', 'отслеживают аномалию', 'обсуждают сбой')} в ${sector()}.`,
      () => `${city}: ${pick('сеть спутников', 'облачная система', 'платформа связи')} ${name()} ${pick('вернулась в эфир', 'прервала передачу', 'прошла проверку')}.`,
      () => `${cap(place)} ${pick('пропал', 'вновь появился', 'изменился')} сигнал ${pick('орбитальной станции', 'ретранслятора', 'маяка')} ${name()}.`,
    ],
    open: [
      () => `${cap(place)} ${pick('ослабла защита', 'выявлена брешь', 'обнаружена аномалия')}. Узел ${ip} уязвим.`,
      () => `${city}: ${pick('после сбоя', 'в ходе учений', 'при смене каналов')} узел ${ip} остался без защиты.`,
      () => `${agency()} ${verbs()} ${anomaly()} ${place}. Открыт адрес ${ip}.`,
    ],
    recovered: [
      () => `${agency()} ${place} ${pick('устранили сбой', 'вернули контроль', 'восстановили защиту')}. Потерян узел ${ip}.`,
      () => `${city}: система ${name()} ${pick('очистила', 'изолировала', 'защитила')} узел ${ip}.`,
    ],
    capture: [
      () => `${cap(place)} ${pick('обнаружено заражение', 'нарушена связь', 'зафиксировано вторжение')}. Узел ${ip} под контролем.`,
      () => `${city}: ${pick('новый очаг заражения', 'сбой в сети', 'критическая аномалия')} на узле ${ip}.`,
      () => `${agency()} ${place} ${pick('потеряли доступ к узлу', 'сообщили о заражении узла', 'отключили мониторинг узла')} ${ip}.`,
      () => `${cap(place)} ${pick('появился новый очаг', 'обнаружен след', 'вырос уровень')} заражения. Захвачен ${ip}.`,
    ],
    bonus: [
      () => `${city}: ${pick('энергетический всплеск', 'редкий сигнал', 'поток данных')}! ${effect} за ${ip}.`,
      () => `${cap(place)} ${pick('активирован', 'обнаружен', 'появился')} бонусный узел ${ip}. ${effect}.`,
      () => `${name()}: ${pick('бонус', 'временный эффект', 'подарок')} «${effect}» на узле ${ip}.`,
      () => `${agency()} ${verbs()} особый сигнал ${place}. ${ip}: ${effect}.`,
    ],
  }
  const pool = sources[topic]
  const start = roll(pool.length)
  for (let i = 0; i < pool.length * 5; i++) {
    const text = topic === 'world' && custom.length && i === 0 && roll(3) === 0
      ? interpolate(custom[roll(custom.length)].text, subject)
      : pool[(start + i) % pool.length]()
    if (!recent.some((item, idx) => item.text === text || (i < pool.length * 2 && idx < 4 && item.text.slice(0, 13) === text.slice(0, 13)))) return text
  }
  return pool[start]()
}

export function waveReport(seed: number, tool: string, from: string, count: number) {
  const roll = random(seed)
  const wave = ['волна', 'цепная реакция', 'вспышка'][roll(3)]
  const points = `${count} ${count > 4 ? 'узлов' : 'узла'}`
  return [
    `${tool}: сигнал от ${from} охватил ${points}.`,
    `${tool}: ${wave} от ${from} затронула ${points}.`,
    `Новая ${wave} заражения! Источник: ${from}. Под контролем ещё ${points}.`,
    `От узла ${from} пошла ${wave} заражения. Захвачено: ${points}.`,
  ][roll(4)]
}