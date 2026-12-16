/**
 * Procedural wind sound: looping brown noise through a lowpass filter.
 *
 * No audio file is downloaded or committed; the buffer is generated in the browser.
 * The filter's frequency is nudged by a slow oscillator so the wind breathes.
 *
 * Spec values: lowpass 600 Hz, sweep +/-260 Hz at 0.07 Hz, gain ramps to 0.5 over 0.8s.
 */

import { useEffect, useRef } from 'react'
import { useSession } from '../state/session'

const FILTER_HZ = 600
const SWEEP_HZ = 260
const SWEEP_RATE = 0.07
const GAIN = 0.5
const RAMP_SECONDS = 0.8

type WindNodes = {
  context: AudioContext
  gain: GainNode
}

/** Build a two-second looping brown-noise buffer, the texture of wind. */
function createBrownNoise(context: AudioContext): AudioBuffer {
  const length = context.sampleRate * 2
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    // Brown noise: integrate white noise and keep it in range.
    last = (last + 0.02 * white) / 1.02
    data[i] = last * 3.5
  }
  return buffer
}

export function useWindAudio() {
  const { soundOn, consumePendingSound } = useSession()
  const nodes = useRef<WindNodes | null>(null)

  // Start the audio graph lazily, inside the click that unlocked it.
  const ensureGraph = () => {
    if (nodes.current) return nodes.current
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return null
    const context = new AudioCtor()

    const source = context.createBufferSource()
    source.buffer = createBrownNoise(context)
    source.loop = true

    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = FILTER_HZ

    // A slow oscillator moves the cutoff up and down so the wind swells.
    const lfo = context.createOscillator()
    lfo.frequency.value = SWEEP_RATE
    const lfoGain = context.createGain()
    lfoGain.gain.value = SWEEP_HZ
    lfo.connect(lfoGain).connect(filter.frequency)

    const gain = context.createGain()
    gain.gain.value = 0

    source.connect(filter).connect(gain).connect(context.destination)
    source.start()
    lfo.start()

    nodes.current = { context, gain }
    return nodes.current
  }

  useEffect(() => {
    let cancelled = false

    const apply = async () => {
      const wantsSound = soundOn || consumePendingSound()
      if (!wantsSound) {
        nodes.current?.gain.gain.linearRampToValueAtTime(0, nodes.current.context.currentTime + RAMP_SECONDS)
        return
      }
      const graph = ensureGraph()
      if (!graph || cancelled) return
      await graph.context.resume()
      graph.gain.gain.linearRampToValueAtTime(GAIN, graph.context.currentTime + RAMP_SECONDS)
    }

    apply()

    return () => {
      cancelled = true
    }
  }, [soundOn, consumePendingSound])

  // Release the audio context when the landing unmounts.
  useEffect(
    () => () => {
      nodes.current?.context.close()
      nodes.current = null
    },
    [],
  )
}
