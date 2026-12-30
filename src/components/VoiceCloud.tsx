import React, { useEffect, useRef } from 'react';

interface VoiceCloudProps {
  active: boolean;
  level: number;
  tintHex?: string;
  getAnalyser: () => AnalyserNode | null;
}

interface CloudPuff {
  xFrac: number;
  yFrac: number;
  baseRadius: number;
  driftSpeed: number;
  driftRange: number;
  phase: number;
  minHz: number;
  maxHz: number;
  warmth: number;
  layer: 'back' | 'front';
}

// Organic cloud puffs mapped to real human speech frequency bands (in Hz)
// (16kHz live voice stream spans ~80 Hz fundamental up to ~7.5 kHz harmonics)
const CLOUD_PUFFS: CloudPuff[] = [
  // Deep low-frequency ambient clouds framing the lower horizon & sides
  { xFrac: 0.08, yFrac: 0.88, baseRadius: 0.34, driftSpeed: 0.28, driftRange: 0.035, phase: 0.2, minHz: 90, maxHz: 240, warmth: 0.35, layer: 'back' },
  { xFrac: 0.92, yFrac: 0.86, baseRadius: 0.34, driftSpeed: 0.25, driftRange: 0.04, phase: 1.9, minHz: 140, maxHz: 340, warmth: 0.3, layer: 'back' },
  { xFrac: 0.26, yFrac: 0.94, baseRadius: 0.32, driftSpeed: 0.32, driftRange: 0.03, phase: 3.1, minHz: 220, maxHz: 520, warmth: 0.2, layer: 'back' },
  { xFrac: 0.74, yFrac: 0.95, baseRadius: 0.31, driftSpeed: 0.3, driftRange: 0.032, phase: 4.5, minHz: 340, maxHz: 780, warmth: 0.25, layer: 'back' },
  { xFrac: 0.5, yFrac: 0.98, baseRadius: 0.36, driftSpeed: 0.22, driftRange: 0.025, phase: 0.9, minHz: 160, maxHz: 620, warmth: 0.12, layer: 'back' },

  // Soft upper corner mist drifting gently around speaker label
  { xFrac: 0.06, yFrac: 0.12, baseRadius: 0.28, driftSpeed: 0.21, driftRange: 0.04, phase: 2.3, minHz: 650, maxHz: 1400, warmth: 0.4, layer: 'back' },
  { xFrac: 0.94, yFrac: 0.14, baseRadius: 0.28, driftSpeed: 0.24, driftRange: 0.035, phase: 5.0, minHz: 900, maxHz: 2100, warmth: 0.38, layer: 'back' },
  { xFrac: 0.5, yFrac: 0.04, baseRadius: 0.3, driftSpeed: 0.19, driftRange: 0.035, phase: 1.2, minHz: 450, maxHz: 1100, warmth: 0.18, layer: 'back' },

  // Mid & high frequency billows — responsive cloud lobes rolling across speech formants
  { xFrac: 0.14, yFrac: 0.66, baseRadius: 0.22, driftSpeed: 0.42, driftRange: 0.045, phase: 0.5, minHz: 110, maxHz: 310, warmth: 0.15, layer: 'front' },
  { xFrac: 0.29, yFrac: 0.73, baseRadius: 0.22, driftSpeed: 0.48, driftRange: 0.04, phase: 1.7, minHz: 280, maxHz: 640, warmth: 0.08, layer: 'front' },
  { xFrac: 0.44, yFrac: 0.78, baseRadius: 0.24, driftSpeed: 0.52, driftRange: 0.035, phase: 2.8, minHz: 560, maxHz: 1150, warmth: 0.0, layer: 'front' },
  { xFrac: 0.58, yFrac: 0.77, baseRadius: 0.23, driftSpeed: 0.46, driftRange: 0.038, phase: 4.1, minHz: 980, maxHz: 1850, warmth: 0.06, layer: 'front' },
  { xFrac: 0.72, yFrac: 0.72, baseRadius: 0.22, driftSpeed: 0.55, driftRange: 0.042, phase: 5.4, minHz: 1550, maxHz: 2900, warmth: 0.14, layer: 'front' },
  { xFrac: 0.86, yFrac: 0.65, baseRadius: 0.22, driftSpeed: 0.44, driftRange: 0.045, phase: 3.6, minHz: 2400, maxHz: 4600, warmth: 0.22, layer: 'front' },

  // Airy high-frequency side wisps
  { xFrac: 0.04, yFrac: 0.42, baseRadius: 0.2, driftSpeed: 0.38, driftRange: 0.03, phase: 1.1, minHz: 1900, maxHz: 3900, warmth: 0.28, layer: 'front' },
  { xFrac: 0.96, yFrac: 0.4, baseRadius: 0.2, driftSpeed: 0.41, driftRange: 0.03, phase: 4.9, minHz: 2700, maxHz: 5400, warmth: 0.28, layer: 'front' },
];

function parseHexToRgb(hex?: string): [number, number, number] {
  if (!hex || !/^#?[0-9a-fA-F]{6}$/.test(hex)) {
    return [238, 234, 224];
  }
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Blend softly toward warm pearl mist so clouds look airy on every portrait
  return [
    Math.round(r * 0.28 + 250 * 0.72),
    Math.round(g * 0.28 + 247 * 0.72),
    Math.round(b * 0.28 + 240 * 0.72),
  ];
}

export const VoiceCloud: React.FC<VoiceCloudProps> = ({
  active,
  level,
  tintHex,
  getAnalyser,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const levelRef = useRef(level);
  const getAnalyserRef = useRef(getAnalyser);
  const tintRgbRef = useRef<[number, number, number]>(parseHexToRgb(tintHex));

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    getAnalyserRef.current = getAnalyser;
  }, [getAnalyser]);

  useEffect(() => {
    tintRgbRef.current = parseHexToRgb(tintHex);
  }, [tintHex]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let envelope = 0;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    const smoothedBands = new Float32Array(CLOUD_PUFFS.length);

    const drawRibbonMist = (
      t: number,
      env: number,
      bandValues: Float32Array,
      tint: [number, number, number],
      baseYFrac: number,
      heightFrac: number,
      alpha: number,
      phaseOffset: number
    ) => {
      const baseY = height * baseYFrac;
      const steps = 24;
      const stepW = width / (steps - 1);
      const pts: Array<{ x: number; y: number }> = [];

      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        const x = i * stepW;
        // Map horizontal position smoothly across the 6 speech-band front clouds (indices 8..13)
        const bandFloat = 8 + u * 5;
        const idx0 = Math.min(13, Math.floor(bandFloat));
        const idx1 = Math.min(13, idx0 + 1);
        const frac = bandFloat - idx0;
        const energy = bandValues[idx0] * (1 - frac) + bandValues[idx1] * frac;

        const wave1 = Math.sin(u * Math.PI * 3.1 + t * 0.9 + phaseOffset) * 0.48;
        const wave2 = Math.sin(u * Math.PI * 5.7 - t * 1.35 + phaseOffset * 1.7) * 0.28;
        const arch = Math.sin(u * Math.PI) * 0.65 + 0.35;
        const lift = (energy * 0.95 + 0.14) * height * heightFrac * arch * env;
        const y = baseY - lift + (wave1 + wave2) * height * 0.024 * env * (0.4 + energy);
        pts.push({ x, y });
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-24, height + 24);
      ctx.lineTo(pts[0].x - 24, pts[0].y);

      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midX = (prev.x + curr.x) * 0.5;
        const midY = (prev.y + curr.y) * 0.5;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }

      const last = pts[pts.length - 1];
      ctx.lineTo(last.x + 24, last.y);
      ctx.lineTo(width + 24, height + 24);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - height * heightFrac * 1.25, 0, height);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(
        0.32,
        `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${(alpha * 0.72 * env).toFixed(4)})`
      );
      grad.addColorStop(0.7, `rgba(248, 246, 240, ${(alpha * 0.52 * env).toFixed(4)})`);
      grad.addColorStop(1, `rgba(244, 242, 236, ${(alpha * 0.28 * env).toFixed(4)})`);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += reducedMotion ? dt * 0.2 : dt;

      const isActive = activeRef.current;
      const targetEnv = isActive ? 1 : 0;
      const envSpeed = isActive ? 7.5 : 2.6;
      envelope += (targetEnv - envelope) * (1 - Math.exp(-envSpeed * dt));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (envelope > 0.008) {
        const analyser = getAnalyserRef.current();
        let hasSpectrum = false;
        let spectrumSum = 0;
        let hzPerBin = 48000 / 512;

        if (analyser && isActive) {
          if (!freqData || freqData.length !== analyser.frequencyBinCount) {
            freqData = new Uint8Array(analyser.frequencyBinCount);
          }
          hzPerBin = analyser.context.sampleRate / analyser.fftSize;
          analyser.getByteFrequencyData(freqData);
          const maxSpeechBin = Math.min(freqData.length, Math.ceil(6500 / hzPerBin));
          for (let i = 1; i < maxSpeechBin; i++) {
            spectrumSum += freqData[i];
          }
          hasSpectrum = spectrumSum > 10;
        }

        const fallbackLevel = levelRef.current;
        const maxDim = Math.max(width, height);
        const tint = tintRgbRef.current;

        // Compute smooth per-cloud energy straight from real voice FFT bins (Hz-mapped)
        for (let i = 0; i < CLOUD_PUFFS.length; i++) {
          const puff = CLOUD_PUFFS[i];
          let raw = 0;

          if (hasSpectrum && freqData) {
            const start = Math.max(1, Math.floor(puff.minHz / hzPerBin));
            const end = Math.min(
              freqData.length - 1,
              Math.max(start, Math.ceil(puff.maxHz / hzPerBin))
            );
            let acc = 0;
            let count = 0;
            for (let b = start; b <= end; b++) {
              acc += freqData[b];
              count++;
            }
            const avg = count > 0 ? acc / count / 255 : 0;
            // Gentle lift for upper speech harmonics so highs visibly ripple clouds too
            const gain = puff.minHz > 1400 ? 1.75 : 1.4;
            raw = Math.min(1, Math.pow(avg, 0.8) * gain);
          } else if (isActive && fallbackLevel > 0.01) {
            const waveMod = 0.72 + 0.28 * Math.sin(elapsed * 3.1 + puff.phase * 1.3);
            raw = Math.min(1, fallbackLevel * waveMod);
          } else if (isActive) {
            raw = 0.05 + 0.04 * Math.sin(elapsed * 1.2 + puff.phase);
          }

          const prev = smoothedBands[i];
          const coeff = raw > prev ? 12 : 4.2;
          smoothedBands[i] = prev + (raw - prev) * (1 - Math.exp(-coeff * dt));
        }

        // Soft atmospheric veil so clouds read clearly on both dark and pastel portraits
        const overallEnergy =
          (smoothedBands[0] + smoothedBands[9] + smoothedBands[10] + smoothedBands[11]) * 0.25;
        const veilAlpha = (0.14 + overallEnergy * 0.14) * envelope;
        const veilGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.44,
          Math.min(width, height) * 0.12,
          width * 0.5,
          height * 0.5,
          maxDim * 0.78
        );
        veilGrad.addColorStop(0, `rgba(14, 14, 13, ${(veilAlpha * 0.15).toFixed(4)})`);
        veilGrad.addColorStop(0.65, `rgba(14, 14, 13, ${(veilAlpha * 0.6).toFixed(4)})`);
        veilGrad.addColorStop(1, `rgba(14, 14, 13, ${(veilAlpha * 1.15).toFixed(4)})`);
        ctx.fillStyle = veilGrad;
        ctx.fillRect(0, 0, width, height);

        // Draw back ambient cloud layer
        for (let i = 0; i < CLOUD_PUFFS.length; i++) {
          const puff = CLOUD_PUFFS[i];
          if (puff.layer !== 'back') continue;
          const e = smoothedBands[i];
          const driftX = Math.sin(elapsed * puff.driftSpeed + puff.phase) * puff.driftRange * width;
          const driftY = Math.cos(elapsed * puff.driftSpeed * 0.8 + puff.phase) * 0.025 * height;
          const cx = puff.xFrac * width + driftX;
          const cy = puff.yFrac * height + driftY - e * height * 0.06;
          const radius = maxDim * puff.baseRadius * (0.9 + e * 0.48);

          const r = Math.round(255 * (1 - puff.warmth) + tint[0] * puff.warmth);
          const g = Math.round(253 * (1 - puff.warmth) + tint[1] * puff.warmth);
          const b = Math.round(248 * (1 - puff.warmth) + tint[2] * puff.warmth);
          const coreAlpha = (0.14 + e * 0.34) * envelope;

          const grad = ctx.createRadialGradient(cx, cy, radius * 0.04, cx, cy, radius);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${coreAlpha.toFixed(4)})`);
          grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(coreAlpha * 0.48).toFixed(4)})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle rolling cloud horizon layers reacting across the speech spectrum
        ctx.save();
        ctx.filter = 'blur(18px)';
        drawRibbonMist(elapsed, envelope, smoothedBands, tint, 0.94, 0.28, 0.28, 0);
        drawRibbonMist(
          elapsed * 0.85,
          envelope,
          smoothedBands,
          [255, 253, 248],
          0.96,
          0.2,
          0.32,
          2.2
        );
        ctx.restore();

        // Draw front responsive frequency cloud puffs (soft billowing vapor)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < CLOUD_PUFFS.length; i++) {
          const puff = CLOUD_PUFFS[i];
          if (puff.layer !== 'front') continue;
          const e = smoothedBands[i];
          const driftX = Math.sin(elapsed * puff.driftSpeed + puff.phase) * puff.driftRange * width;
          const driftY = Math.cos(elapsed * puff.driftSpeed * 0.72 + puff.phase) * 0.02 * height;
          const cx = puff.xFrac * width + driftX;
          const cy = puff.yFrac * height + driftY - e * height * 0.14;
          const radius = maxDim * puff.baseRadius * (0.78 + e * 0.72);

          const r = Math.round(255 * (1 - puff.warmth) + tint[0] * puff.warmth);
          const g = Math.round(253 * (1 - puff.warmth) + tint[1] * puff.warmth);
          const b = Math.round(248 * (1 - puff.warmth) + tint[2] * puff.warmth);
          const coreAlpha = (0.09 + e * 0.38) * envelope;

          const grad = ctx.createRadialGradient(cx, cy, radius * 0.02, cx, cy, radius);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${coreAlpha.toFixed(4)})`);
          grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, ${(coreAlpha * 0.52).toFixed(4)})`);
          grad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, ${(coreAlpha * 0.14).toFixed(4)})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
    />
  );
};
