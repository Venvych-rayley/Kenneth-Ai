export type ToneShape = 'sine' | 'square' | 'triangle' | 'sawtooth'

export function synthesizeWav(frequency: number, duration: number, shape: ToneShape, volume = 0.22): Blob {
  const sampleRate = 44100
  const count = Math.max(1, Math.floor(sampleRate * duration))
  const bytes = new ArrayBuffer(44 + count * 2)
  const view = new DataView(bytes)
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + count * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, count * 2, true)

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    const phase = 2 * Math.PI * frequency * t
    let sample = 0
    if (shape === 'sine') sample = Math.sin(phase)
    else if (shape === 'square') sample = Math.sin(phase) >= 0 ? 1 : -1
    else if (shape === 'triangle') sample = (2 / Math.PI) * Math.asin(Math.sin(phase))
    else sample = 2 * (frequency * t - Math.floor(0.5 + frequency * t))
    const fadeIn = Math.min(1, t / 0.025)
    const fadeOut = Math.min(1, (duration - t) / 0.08)
    const envelope = Math.max(0, Math.min(fadeIn, fadeOut))
    const pcm = Math.max(-1, Math.min(1, sample * volume * envelope))
    view.setInt16(44 + i * 2, Math.round(pcm * 32767), true)
  }
  return new Blob([bytes], { type: 'audio/wav' })
}
