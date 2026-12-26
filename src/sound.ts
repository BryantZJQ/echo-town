/** Wind and surf only. No tracks, samples or microphone input. */
let ctx: AudioContext | undefined
export async function toggleSea(on: boolean) {
  if (!on) {
    await ctx?.close()
    ctx = undefined
    return
  }
  if (!ctx) {
    ctx = new AudioContext()
    const rate = ctx.sampleRate
    const buf = ctx.createBuffer(1, rate * 8, rate)
    const channel = buf.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    for (const [cut, level, speed] of [
      [300, 0.045, 0.076],
      [900, 0.014, 0.136],
      [1700, 0.006, 0.078],
    ]) {
      const src = ctx.createBufferSource(),
        band = ctx.createBiquadFilter(),
        gain = ctx.createGain(),
        osc = ctx.createOscillator(),
        amp = ctx.createGain()
      src.buffer = buf
      src.loop = true
      band.type = 'lowpass'
      band.frequency.value = cut
      band.Q.value = 0.3
      gain.gain.value = level
      osc.frequency.value = speed
      amp.gain.value = level * 0.79
      osc.connect(amp).connect(gain.gain)
      src.connect(band).connect(gain).connect(ctx.destination)
      src.start(0, Math.random() * 4)
      osc.start()
    }
  }
  if (ctx.state === 'suspended') await ctx.resume()
}
