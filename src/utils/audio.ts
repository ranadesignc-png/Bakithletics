let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTick(enabled: boolean): void {
  if (!enabled) return;
  playTone(580, 0.06, 'triangle', 0.055);
}

export function playRep(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.05, 'sine', 0.035);
}

export function playStart(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.11, 'triangle', 0.08, 0);
  playTone(783.99, 0.18, 'triangle', 0.09, 0.09);
}

export function playRest(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.14, 'sine', 0.07, 0);
  playTone(329.63, 0.22, 'sine', 0.07, 0.1);
}

export function playHalfway(enabled: boolean): void {
  if (!enabled) return;
  playTone(698.46, 0.09, 'triangle', 0.085, 0);
  playTone(880, 0.14, 'triangle', 0.09, 0.11);
}

export function playVictory(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.14, 'triangle', 0.09, 0);
  playTone(659.25, 0.14, 'triangle', 0.09, 0.12);
  playTone(783.99, 0.16, 'triangle', 0.09, 0.24);
  playTone(1046.5, 0.34, 'triangle', 0.1, 0.36);
}
