// Pure Web Audio API music-box synthesizer (zero external audio files).
// Plays Jingle Bells + We Wish You a Merry Christmas softly in a loop.

const NOTE_FREQ: Record<string, number> = {
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  REST: 0,
};

type MelodyNote = [keyof typeof NOTE_FREQ, number];

const MELODY: MelodyNote[] = [
  // Jingle Bells
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
  ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
  ['C5', 3], ['REST', 1],
  // We Wish You a Merry Christmas
  ['G4', 1], ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
  ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
  ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1],
  ['C5', 3], ['REST', 2],
];

const CHIME_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export class MusicBoxAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private playing = false;
  private timerId: number | null = null;
  private noteIndex = 0;
  private beatMs = 285;
  private listeners = new Set<(playing: boolean) => void>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public onStateChange(listener: (playing: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.playing);
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public unlockAndPlay(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.playing) return;
    this.playing = true;
    this.emit();
    this.scheduleNext();
  }

  public pause(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.emit();
  }

  public toggle(): boolean {
    if (this.playing) this.pause();
    else this.unlockAndPlay();
    return this.playing;
  }

  private scheduleNext(): void {
    if (!this.playing) return;
    const [noteName, beats] = MELODY[this.noteIndex];
    const freq = NOTE_FREQ[noteName];
    const durationSec = (beats * this.beatMs) / 1000;

    if (freq > 0) {
      this.playTone(freq, Math.max(durationSec * 1.6, 0.75), 0.26);
      if (beats >= 1.5) {
        this.playTone(freq * 0.5, durationSec * 1.4, 0.08);
      }
    }

    this.noteIndex = (this.noteIndex + 1) % MELODY.length;
    this.timerId = window.setTimeout(() => this.scheduleNext(), beats * this.beatMs);
  }

  private playTone(freq: number, duration: number, peakGain: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc1.connect(g1).connect(master);
    osc1.start(now);
    osc1.stop(now + duration + 0.03);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(peakGain * 0.22, now + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.48);
    osc2.connect(g2).connect(master);
    osc2.start(now);
    osc2.stop(now + duration * 0.55);

    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    g3.gain.setValueAtTime(0.0001, now);
    g3.gain.linearRampToValueAtTime(peakGain * 0.08, now + 0.004);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.26);
    osc3.connect(g3).connect(master);
    osc3.start(now);
    osc3.stop(now + duration * 0.3);
  }

  public playMagicUnwrap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
      window.setTimeout(() => this.playTone(freq, 0.9, 0.22), idx * 75);
    });
  }

  public playOrnamentChime(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const base = CHIME_SCALE[Math.abs(index) % CHIME_SCALE.length];
    this.playTone(base, 0.55, 0.24);
    window.setTimeout(() => this.playTone(base * 1.25, 0.65, 0.15), 65);
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
    this.listeners.clear();
  }
}
