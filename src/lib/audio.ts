export const LIVE_SAMPLE_RATE = 16_000;
export type LiveAudioCodec = 'pcm' | 'adpcm';

// Standard Intel/DVI 4-bit IMA-ADPCM tables (4x bandwidth reduction vs Int16 PCM)
const IMA_INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8,
]);

const IMA_STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73,
  80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494,
  544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499,
  2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487,
  12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
]);

/**
 * Encodes Int16 mono PCM samples into a self-contained 4-bit IMA-ADPCM packet:
 * [predLo, predHi, stepIndex, hasOddTrailingSample, ...packedNibbles]
 * Each packet carries its own initial predictor/index so dropped frames self-recover.
 */
function encodeImaAdpcm(samples: Int16Array): ArrayBuffer {
  const n = samples.length;
  if (n === 0) return new ArrayBuffer(0);

  const dataCount = Math.max(0, n - 1);
  const packedBytes = Math.ceil(dataCount / 2);
  const out = new Uint8Array(4 + packedBytes);

  let predictor = samples[0];
  let stepIndex = 0;

  out[0] = predictor & 0xff;
  out[1] = (predictor >> 8) & 0xff;
  out[2] = stepIndex;
  out[3] = dataCount & 1; // 1 if last byte's high nibble is unused

  for (let i = 0; i < dataCount; i++) {
    const target = samples[i + 1];
    let diff = target - predictor;
    let nibble = 0;
    if (diff < 0) {
      nibble = 8;
      diff = -diff;
    }

    const step = IMA_STEP_TABLE[stepIndex];
    let delta = step >> 3;
    if (diff >= step) {
      nibble |= 4;
      diff -= step;
      delta += step;
    }
    if (diff >= step >> 1) {
      nibble |= 2;
      diff -= step >> 1;
      delta += step >> 1;
    }
    if (diff >= step >> 2) {
      nibble |= 1;
      delta += step >> 2;
    }

    predictor = nibble & 8 ? predictor - delta : predictor + delta;
    if (predictor > 32767) predictor = 32767;
    else if (predictor < -32768) predictor = -32768;

    stepIndex += IMA_INDEX_TABLE[nibble];
    if (stepIndex < 0) stepIndex = 0;
    else if (stepIndex > 88) stepIndex = 88;

    const byteIdx = 4 + (i >> 1);
    if ((i & 1) === 0) {
      out[byteIdx] = nibble;
    } else {
      out[byteIdx] |= nibble << 4;
    }
  }

  return out.buffer;
}

function decodeImaAdpcm(buffer: ArrayBuffer): Int16Array {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4) return new Int16Array(0);

  let predictor = (bytes[0] | (bytes[1] << 8)) << 16 >> 16; // sign-extend Int16LE
  let stepIndex = bytes[2];
  if (stepIndex > 88) stepIndex = 88;
  const oddFlag = bytes[3] & 1;

  const packedCount = bytes.length - 4;
  const nibbleCount = Math.max(0, packedCount * 2 - oddFlag);
  const out = new Int16Array(1 + nibbleCount);
  out[0] = predictor;

  for (let i = 0; i < nibbleCount; i++) {
    const byte = bytes[4 + (i >> 1)];
    const nibble = (i & 1) === 0 ? byte & 0x0f : (byte >> 4) & 0x0f;

    const step = IMA_STEP_TABLE[stepIndex];
    let delta = step >> 3;
    if (nibble & 4) delta += step;
    if (nibble & 2) delta += step >> 1;
    if (nibble & 1) delta += step >> 2;

    predictor = nibble & 8 ? predictor - delta : predictor + delta;
    if (predictor > 32767) predictor = 32767;
    else if (predictor < -32768) predictor = -32768;

    stepIndex += IMA_INDEX_TABLE[nibble];
    if (stepIndex < 0) stepIndex = 0;
    else if (stepIndex > 88) stepIndex = 88;

    out[1 + i] = predictor;
  }

  return out;
}

let sharedAudioCtx: AudioContext | null = null;

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function isAudioUnlocked(): boolean {
  const ctx = getAudioContext();
  return Boolean(ctx && ctx.state === 'running');
}

export async function unlockAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

function playTone(freq: number, durationSec: number, gainValue: number, delaySec = 0) {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  } catch {
    // ignore Web Audio tone errors
  }
}

export function playTransmitStartChirp() {
  playTone(580, 0.05, 0.045, 0);
  playTone(790, 0.055, 0.038, 0.04);
}

export function playTransmitEndChirp() {
  playTone(620, 0.05, 0.035, 0);
  playTone(420, 0.06, 0.032, 0.035);
}

export function playIncomingChirp() {
  playTone(500, 0.045, 0.04, 0);
  playTone(720, 0.06, 0.038, 0.045);
}

export function triggerHaptic(ms = 16) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported haptic devices
  }
}

export function triggerIncomingVibrate() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {
    // ignore unsupported haptic devices
  }
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 10) return 'now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function downsampleToInt16(
  input: Float32Array,
  inputRate: number,
  targetRate: number
): Int16Array {
  if (inputRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputRate / targetRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : input[Math.min(offsetBuffer, input.length - 1)];
    const clamped = Math.max(-1, Math.min(1, sample));
    out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }

  return out;
}

/**
 * Streams live microphone audio as raw 16kHz Int16 mono PCM chunks immediately
 * while the user holds the talk button.
 */
export class LiveAudioStreamer {
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private muteGain: GainNode | null = null;
  private active = false;

  async start(
    onChunk: (pcmBuffer: ArrayBuffer, level: number) => void
  ): Promise<number> {
    this.stop();
    await unlockAudio();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    const ctx = getAudioContext();
    if (!ctx) {
      throw new Error('Audio playback is not supported in this browser.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    this.stream = stream;

    const source = ctx.createMediaStreamSource(stream);
    // 2048 samples at 48kHz ≈ 42ms per live chunk (~1600 samples at 16kHz after buffering)
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const muteGain = ctx.createGain();
    muteGain.gain.value = 0;

    this.sourceNode = source;
    this.processorNode = processor;
    this.muteGain = muteGain;
    this.active = true;

    const inputRate = ctx.sampleRate;
    let pendingSamples: number[] = [];
    const targetChunkSamples = Math.floor(LIVE_SAMPLE_RATE * 0.08); // ~80ms ultra-low latency
    // Gentle silence gate with 4-chunk (~320ms) hang-time to cut dead-air egress without clipping words
    const silenceThreshold = 0.008;
    let hangChunksRemaining = 4;

    processor.onaudioprocess = (ev) => {
      if (!this.active) return;
      const floatData = ev.inputBuffer.getChannelData(0);

      // Compute RMS level for honest visual meter + silence gate
      let sum = 0;
      for (let i = 0; i < floatData.length; i++) {
        sum += floatData[i] * floatData[i];
      }
      const rms = Math.sqrt(sum / floatData.length);
      const level = Math.min(1, rms * 4.5);

      const int16 = downsampleToInt16(floatData, inputRate, LIVE_SAMPLE_RATE);
      for (let i = 0; i < int16.length; i++) {
        pendingSamples.push(int16[i]);
      }

      if (pendingSamples.length >= targetChunkSamples) {
        const chunk = new Int16Array(pendingSamples);
        pendingSamples = [];

        // Check chunk RMS for silence suppression
        let cSum = 0;
        for (let i = 0; i < chunk.length; i++) {
          const s = chunk[i] / 0x8000;
          cSum += s * s;
        }
        const cRms = Math.sqrt(cSum / chunk.length);
        if (cRms >= silenceThreshold) {
          hangChunksRemaining = 4;
        } else if (hangChunksRemaining > 0) {
          hangChunksRemaining--;
        } else {
          // Skip transmitting dead silence; keep visual meter responsive
          return;
        }

        const encoded = encodeImaAdpcm(chunk);
        onChunk(encoded, level);
      }
    };

    source.connect(processor);
    processor.connect(muteGain);
    muteGain.connect(ctx.destination);

    return LIVE_SAMPLE_RATE;
  }

  stop() {
    this.active = false;
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // ignore
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.muteGain) {
      try {
        this.muteGain.disconnect();
      } catch {
        // ignore
      }
      this.muteGain = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
  }
}

/**
 * Plays incoming live 16kHz Int16 mono PCM chunks immediately with a tiny
 * jitter buffer so the receiver hears the speaker in real time.
 */
export class LiveAudioPlayer {
  private nextPlayTime = 0;
  private sampleRate = LIVE_SAMPLE_RATE;
  private codec: LiveAudioCodec = 'adpcm';
  private activeSources = new Set<AudioBufferSourceNode>();
  private analyser: AnalyserNode | null = null;
  private analyserCtx: AudioContext | null = null;
  private levelDecayTimer: number | null = null;
  private onLevel?: (level: number) => void;
  private onBlocked?: (blocked: boolean) => void;

  configure(callbacks: {
    onLevel?: (level: number) => void;
    onBlocked?: (blocked: boolean) => void;
  }) {
    this.onLevel = callbacks.onLevel;
    this.onBlocked = callbacks.onBlocked;
  }

  private ensureAnalyser(ctx: AudioContext): AnalyserNode {
    if (!this.analyser || this.analyserCtx !== ctx) {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.78;
      analyser.minDecibels = -85;
      analyser.maxDecibels = -12;
      analyser.connect(ctx.destination);
      this.analyser = analyser;
      this.analyserCtx = ctx;
    }
    return this.analyser;
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  beginStream(sampleRate = LIVE_SAMPLE_RATE, codec: LiveAudioCodec = 'pcm') {
    this.sampleRate = sampleRate || LIVE_SAMPLE_RATE;
    this.codec = codec;
    const ctx = getAudioContext();
    if (!ctx) return;

    this.ensureAnalyser(ctx);

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        this.onBlocked?.(true);
      });
    }

    this.onBlocked?.(ctx.state !== 'running');
    this.nextPlayTime = ctx.currentTime + 0.08;
    playIncomingChirp();
  }

  pushChunk(audioBuffer: ArrayBuffer) {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        this.onBlocked?.(true);
      });
      this.onBlocked?.(true);
      return;
    }
    this.onBlocked?.(false);

    let int16: Int16Array;
    if (this.codec === 'adpcm') {
      int16 = decodeImaAdpcm(audioBuffer);
      if (int16.length === 0) return;
    } else {
      const evenBytes = audioBuffer.byteLength - (audioBuffer.byteLength % 2);
      if (evenBytes < 2) return;
      int16 = new Int16Array(audioBuffer, 0, evenBytes / 2);
    }

    const float32 = new Float32Array(int16.length);
    let sum = 0;
    for (let i = 0; i < int16.length; i++) {
      const f = int16[i] / 0x8000;
      float32[i] = f;
      sum += f * f;
    }

    const rms = Math.sqrt(sum / float32.length);
    this.onLevel?.(Math.min(1, rms * 4.5));

    if (this.levelDecayTimer !== null) {
      window.clearTimeout(this.levelDecayTimer);
    }
    this.levelDecayTimer = window.setTimeout(() => {
      this.onLevel?.(0);
    }, 180);

    const buffer = ctx.createBuffer(1, float32.length, this.sampleRate);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.ensureAnalyser(ctx));

    // Keep latency tight if tab was paused or network spiked
    const now = ctx.currentTime;
    if (this.nextPlayTime < now || this.nextPlayTime > now + 0.6) {
      this.nextPlayTime = now + 0.04;
    }

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };

    source.start(this.nextPlayTime);
    this.nextPlayTime += buffer.duration;
  }

  endStream() {
    this.onLevel?.(0);
    if (this.levelDecayTimer !== null) {
      window.clearTimeout(this.levelDecayTimer);
      this.levelDecayTimer = null;
    }
    playTransmitEndChirp();
  }

  stopAll() {
    this.onLevel?.(0);
    if (this.levelDecayTimer !== null) {
      window.clearTimeout(this.levelDecayTimer);
      this.levelDecayTimer = null;
    }
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    this.nextPlayTime = 0;
  }
}
