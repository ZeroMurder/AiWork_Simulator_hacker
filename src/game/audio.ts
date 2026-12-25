let context: AudioContext | null = null
const notes = {
  click: [630],
  launch: [185, 370, 740],
  reward: [392, 523, 784],
  purchase: [784, 1046],
  error: [156, 117],
}

export type Tone = keyof typeof notes

export function sound(type: Tone) {
  if (!window.AudioContext) return
  const ctx = context ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const length = type === 'click' ? 0.055 : 0.13
  notes[type].forEach((freq, i) => {
    const when = ctx.currentTime + i * 0.078
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(freq, when)
    oscillator.frequency.exponentialRampToValueAtTime(freq * 0.9, when + length)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(0.052, when + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(when)
    oscillator.stop(when + length)
  })
}