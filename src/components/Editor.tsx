import { useRef, useState, type ChangeEvent } from 'react'
import { Check, Download, MapPin, Pencil, Play, Plus, Radio, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import { abilities, getButton, maxMaterials, parseScenario, type Material, type Rules, type Scenario } from '../game/config'
import type { Game } from '../game/engine'
import { challenges, variants, type Challenge } from '../game/challenges'
import atlas from '../assets/atlas.webp'

interface Props {
  game: Game
  onScenario: (scenario: Scenario, restart: boolean) => void
}

function ButtonEditor({ game, onScenario }: Props) {
  const { scenario } = game
  const [slot, setSlot] = useState(0)
  const draft = (i: number) => scenario.buttons[i] || { action: i, icon: i, name: '', message: '' }
  const [button, setButton] = useState(() => draft(0))
  const [status, setStatus] = useState('')

  function update(reset = false) {
    const buttons = [...scenario.buttons]
    buttons[slot] = reset ? null : { ...button, name: button.name.trim(), message: button.message.trim() }
    if (!buttons.some((entry, i) => !abilities[entry?.action ?? i].price)) {
      setStatus('Оставьте хотя бы одну стартовую атаку.')
      return
    }
    onScenario({ ...scenario, buttons }, false)
    if (reset) setButton({ name: '', message: '', action: slot, icon: slot })
    setStatus(reset ? 'Стандартная кнопка восстановлена.' : `Кнопка установлена в ячейку ${slot + 1}.`)
  }

  return (
    <form onSubmit={e => { e.preventDefault(); update() }} className="edit-form" onChange={() => setStatus('')}>
      <p className="support-text">Выберите ячейку на панели. Своя кнопка заменит стандартную, пока вы её не удалите.</p>
      <div className="slot-line">
        {abilities.map((_, i) => {
          const current = getButton(scenario, i)
          return <button type="button" key={i} aria-pressed={i === slot} onClick={() => { setSlot(i); setButton(draft(i)); setStatus('') }}>
            <img src={abilities[current.icon].icon} alt="" />
            <small>{i + 1}</small><span>{current.name}</span>
          </button>
        })}
      </div>
      <div className="edit-pair">
        <label>Название кнопки<input required maxLength={12} value={button.name} placeholder="Например, Импульс" onChange={e => setButton({ ...button, name: e.target.value })} /></label>
        <label>Эффект<select value={button.action} onChange={e => setButton({ ...button, action: Number(e.target.value) })}>
          {abilities.map((a, i) => <option key={a.name} value={i}>{a.name}{!game.ranks[i] ? ' (в магазине)' : ''}</option>)}
        </select></label>
      </div>
      <div>
        <span className="field-name">Иконка</span>
        <div className="slot-line icons-line">
          {abilities.map((a, i) => <button type="button" key={i} aria-label={`Иконка: ${a.name}`} aria-pressed={button.icon === i} onClick={() => setButton({ ...button, icon: i })}>
            <img src={a.icon} alt="" />
          </button>)}
        </div>
      </div>
      <label>Новость после атаки<input maxLength={110} value={button.message} onChange={e => setButton({ ...button, message: e.target.value })} placeholder="{город}: узел {ip} захвачен!" /></label>
      <p className="support-text">Вместо {'{ip}'} и {'{город}'} игра подставит данные цели. Пустое поле включает генератор новостей.</p>
      {status && <span className="edit-status" role="status">{status}</span>}
      <div className="dialog-buttons">
        {scenario.buttons[slot] && <button className="secondary" type="button" onClick={() => update(true)}><RotateCcw size={16} />Удалить кнопку</button>}
        <button className="primary" type="submit" disabled={!button.name.trim()}><Save size={16} />{scenario.buttons[slot] ? 'Сохранить' : 'Добавить кнопку'}</button>
      </div>
    </form>
  )
}

const blank: Material = { type: 'map', x: 0.45, y: 0.44, red: false, text: '' }

function Materials({ game, onScenario }: Props) {
  const { scenario } = game
  const [draft, setDraft] = useState(blank)
  const [editing, setEditing] = useState<number | null>(null)
  const isMap = draft.type === 'map'

  function update(remove?: number) {
    const list = [...scenario.materials]
    if (remove !== undefined) list.splice(remove, 1)
    else list[editing ?? list.length] = { ...draft, text: draft.text.trim() }
    onScenario({ ...scenario, materials: list }, false)
    setDraft({ ...draft, text: '' }); setEditing(null)
  }

  return (
    <form className="edit-form" onSubmit={e => { e.preventDefault(); update() }}>
      <div className="edit-pair material-pair">
        <label>Размещение<select value={draft.type} onChange={e => {
          const type = e.target.value === 'map' ? 'map' : 'news'
          setDraft({ ...draft, type, text: draft.text.slice(0, type === 'map' ? 28 : 110) })
        }}><option value="map">Метка карты</option><option value="news">Лента новостей</option></select></label>
        <label>Текст<input maxLength={isMap ? 28 : 110} required value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} placeholder={isMap ? 'Название метки' : 'Новость о событии в сети'} /></label>
      </div>
      {isMap ? <>
        <div className="material-actions">
          <p className="support-text">Нажмите на карту для размещения.</p>
          <button type="button" className="text-switch" onClick={() => setDraft({ ...draft, red: !draft.red })}><i className={draft.red ? 'red' : ''} />{draft.red ? 'Красный' : 'Белый'}</button>
        </div>
        <button type="button" className="mini-map" aria-label="Положение метки на карте" onClick={e => {
          if (!e.detail) return
          const box = e.currentTarget.getBoundingClientRect()
          const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height
          setDraft({ ...draft, x: Math.min(0.96, Math.max(0.04, x)), y: Math.min(0.96, Math.max(0.04, y)) })
        }} onKeyDown={e => {
          if (!e.key.startsWith('Arrow')) return
          e.preventDefault()
          const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
          const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
          setDraft({ ...draft, x: Math.max(.04, Math.min(.96, draft.x + dx * .02)), y: Math.max(.04, Math.min(.96, draft.y + dy * .02)) })
        }}>
          <img src={atlas} alt="" draggable="false" />
          {[...scenario.materials, draft].map((m, i) => m.type === 'map' && i !== editing && <span key={i} className={`${m.red ? 'red' : ''} ${m === draft ? 'placement' : ''}`}
            style={{ top: `${100 * m.y}%`, left: `${100 * m.x}%` }}>{m.text || 'Метка'}</span>)}
        </button>
      </> : <p className="support-text">Текст будет чередоваться со сводками в ленте. Поддерживаются переменные {'{город}'} и {'{ip}'}.</p>}
      <div className="dialog-buttons">
        {editing !== null && <button type="button" className="secondary" onClick={() => { setEditing(null); setDraft(blank) }}>Отмена</button>}
        <button type="submit" className="primary" disabled={!draft.text.trim() || (editing === null && scenario.materials.length >= maxMaterials)}>
          {editing === null ? <><Plus size={17} /> Добавить материал</> : <><Check size={17} />Сохранить</>}
        </button>
      </div>
      <div className="material-list">
        <p className="field-name">Материалы: {scenario.materials.length} / {maxMaterials}</p>
        {scenario.materials.map((m, i) => <div key={i}>
          {m.type === 'news' ? <Radio size={16} /> : <MapPin size={16} />}<span>{m.text}</span>
          <button type="button" title="Изменить" aria-label={`Изменить ${m.text}`} onClick={() => { setDraft({ ...m }); setEditing(i) }}><Pencil size={15} /></button>
          <button type="button" title="Удалить" aria-label={`Удалить ${m.text}`} onClick={() => update(i)}><Trash2 size={15} /></button>
        </div>)}
      </div>
    </form>
  )
}

function RulesEditor({ game, onScenario, values, setValues }: Props & { values: Rules; setValues: (values: Rules) => void }) {
  const { scenario } = game
  const file = useRef<HTMLInputElement>(null)
  const [start, setStart] = useState<Scenario | null>(null)
  const [error, setError] = useState(false)
  const settings = { ...scenario, rules: { ...values, title: values.title.trim() } }
  const valid = !!values.title.trim() && Number.isInteger(values.initial) && values.initial <= 99999 && values.initial >= 0

  async function load(e: ChangeEvent<HTMLInputElement>) {
    const data = e.target.files?.[0]
    e.target.value = ''
    if (!data) return
    try {
      if (data.size > 50000) throw Error()
      setStart(parseScenario(await data.text()))
      setError(false)
    } catch { setError(true) }
  }

  function download() {
    const blob = new Blob([JSON.stringify({ version: 1, ...settings }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'shno-scenario.json'; a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (start) return (
    <div className="edit-form">
      <strong className="block-heading">Запустить «{start.rules.title}»?</strong>
      <p>Узлов: {start.rules.count}. Начальный баланс: {start.rules.initial} кр. Кнопок изменено: {start.buttons.filter(Boolean).length}. Материалов: {start.materials.length}.</p>
      <p className="support-text">Текущая игра и её прогресс будут заменены новым сценарием.</p>
      <div className="dialog-buttons">
        <button type="button" className="secondary" onClick={() => setStart(null)}>Отмена</button>
        <button type="button" className="primary" onClick={() => onScenario(start, true)}><Play size={16} />Начать игру</button>
      </div>
    </div>
  )
  return (
    <div className="edit-form">
      <p className="support-text">Настройте новую игру с созданными кнопками и материалами. Поделитесь файлом сценария с другими игроками.</p>
      <label>Название сети<input value={values.title} maxLength={32} onChange={e => setValues({ ...values, title: e.target.value })} /></label>
      <div className="edit-pair">
        <label>Число узлов<select value={values.count} onChange={e => setValues({ ...values, count: Number(e.target.value) })}>
          {[18, 24, 36, 48].map(n => <option key={n}>{n}</option>)}
        </select></label>
        <label>Начальный баланс<input type="number" min={0} max={99999} value={values.initial} onChange={e => setValues({ ...values, initial: Number(e.target.value) })} /></label>
      </div>
      <div className="edit-pair">
        <label>Восстановление защиты<select value={values.recovery} onChange={e => setValues({ ...values, recovery: Number(e.target.value) })}>
          {[0, 30, 55, 90].map(n => <option key={n} value={n}>{n ? `Каждые ${n} с` : 'Отключено'}</option>)}
        </select></label>
        <label>Режим<select value={values.challenge} onChange={e => setValues({ ...values, challenge: e.target.value as Challenge })}>
          {variants.map(k => <option key={k} value={k}>{challenges[k].name}</option>)}
        </select></label>
      </div>
      <p className="support-text">{challenges[values.challenge].description}</p>
      <div className="dialog-buttons">
        <button type="button" disabled={!valid} className="secondary" onClick={download}><Download size={16} />Сохранить файл</button>
        <button type="button" className="secondary" onClick={() => file.current?.click()}><Upload size={16} />Загрузить файл</button>
        <input type="file" ref={file} hidden accept="application/json,.json" onChange={load} />
      </div>
      {error && <p role="alert" className="edit-status">Не удалось открыть файл. Выберите сценарий игры в формате JSON до 50 КБ.</p>}
      <button type="button" className="primary" disabled={!valid} onClick={() => setStart(settings)}><Play size={16} />Запустить сценарий</button>
    </div>
  )
}

export function Editor(props: Props) {
  const [tab, setTab] = useState(0)
  const [values, setValues] = useState<Rules>(props.game.scenario.rules)
  return (
    <>
      <div className="tabs editor-tabs">
        {['Кнопки', 'Материалы', 'Сценарий'].map((t, i) => <button key={t} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}>{t}</button>)}
      </div>
      {tab === 0 ? <ButtonEditor {...props} /> : tab === 1 ? <Materials {...props} /> : <RulesEditor {...props} values={values} setValues={setValues} />}
    </>
  )
}