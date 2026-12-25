import { CircleHelp, Maximize, Minimize, Settings, ShoppingCart, Volume2, VolumeX } from 'lucide-react'
import hood from '../assets/hood.webp'
import { credits } from '../game/config'

export type Panel = 'shop' | 'settings' | 'tools' | 'help' | 'history' | 'mission' | 'win'
export type Preferences = { audio: boolean; labels: boolean; reduced: boolean }

export function Token({ size = 22 }: { size?: number }) {
  return <svg className="token" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 1.5 21.2 6.8v10.4L12 22.5l-9.2-5.3V6.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill="currentColor" fillOpacity=".14" />
    <path d="M9.1 6.6h6.4l1.3 2.2H10.7L8.9 12l1.8 3.2h6.1l-1.3 2.2H9.1L6 12Z" fill="currentColor" />
  </svg>
}

export function Brand() {
  return (
    <div className="brand" aria-label="Simulator Hacker Number One">
      <img src={hood} alt="" draggable="false" />
      <h1>
        <span className="brand-top">Simulator <strong>Hacker</strong></span>
        <span className="brand-bottom"><i />Number One<i /></span>
      </h1>
      <i className="glint glint-one" /><i className="glint glint-two" />
    </div>
  )
}

interface Props {
  wallet: number
  audio: boolean
  fullscreen: boolean
  onOpen: (panel: Panel) => void
  onSound: () => void
  onFullscreen: () => void
}

export function Header({ wallet, audio, fullscreen, onOpen, onSound, onFullscreen }: Props) {
  return (
    <header className="header-bar">
      <div className="header-left">
        <button type="button" className="shop-launch" aria-label="Магазин" onClick={() => onOpen('shop')}>
          <ShoppingCart size={20} strokeWidth={2.3} /><span>Магазин</span><i className="glint" />
        </button>
        <div className="balance" title="Игровые кредиты"><Token size={25} /><span key={wallet}>{credits(wallet)}</span></div>
      </div>
      <Brand />
      <div className="header-right">
        <span className="signature">by <b>Devcooder</b></span>
        <button type="button" aria-label="Как играть" title="Как играть" className="help-button" onClick={() => onOpen('help')}><CircleHelp /></button>
        <span className="divider" />
        <button type="button" className="sound-button" aria-label={audio ? 'Выключить звук' : 'Включить звук'} title={audio ? 'Выключить звук' : 'Включить звук'} onClick={onSound}>
          {audio ? <Volume2 /> : <VolumeX />}
        </button>
        <button type="button" aria-label="Настройки" title="Настройки" onClick={() => onOpen('settings')}><Settings /></button>
        <button type="button" className="full-button" aria-label={fullscreen ? 'Свернуть' : 'Во весь экран'} title={fullscreen ? 'Свернуть' : 'Во весь экран'} onClick={onFullscreen}>
          {fullscreen ? <Minimize /> : <Maximize />}
        </button>
      </div>
    </header>
  )
}