/**
 * audio.js - Web Audio API sound effects (synthesized, no audio files)
 */
class AudioManager {
  constructor() {
    this.context = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available:', e);
    }
  }

  ensure() {
    if (!this.initialized) this.init();
    if (!this.context) return false;
    if (this.context.state === 'suspended') {
      this.context.resume();
    }
    return true;
  }

  playTone(freq, duration, type = 'sine', gain = 0.3, delay = 0) {
    if (!this.ensure()) return;

    const ctx = this.context;
    const startTime = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  // Soft click: 800Hz sine, 50ms
  playSelect() {
    this.playTone(800, 0.05, 'sine', 0.15);
  }

  // Tick: 600Hz sine, 80ms
  playMove() {
    this.playTone(600, 0.08, 'sine', 0.2);
  }

  // Thud: 300Hz then 200Hz
  playCapture() {
    this.playTone(300, 0.08, 'triangle', 0.3, 0);
    this.playTone(200, 0.10, 'triangle', 0.25, 0.07);
  }

  // Two beeps: 880Hz + 1100Hz
  playCheck() {
    this.playTone(880, 0.12, 'square', 0.15, 0);
    this.playTone(1100, 0.12, 'square', 0.15, 0.15);
  }

  // Ascending arpeggio for promotion
  playPromotion() {
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.15, 'sine', 0.25, i * 0.1);
    });
  }

  // Happy ascending melody for victory
  playVictory() {
    const melody = [
      { f: 523, d: 0.15, delay: 0 },
      { f: 659, d: 0.15, delay: 0.15 },
      { f: 784, d: 0.15, delay: 0.30 },
      { f: 1047, d: 0.30, delay: 0.45 },
      { f: 784, d: 0.15, delay: 0.75 },
      { f: 1047, d: 0.45, delay: 0.90 },
    ];
    melody.forEach(({ f, d, delay }) => {
      this.playTone(f, d, 'sine', 0.28, delay);
    });
  }

  // Sad descending tones for defeat
  playDefeat() {
    const melody = [
      { f: 523, d: 0.2, delay: 0 },
      { f: 494, d: 0.2, delay: 0.2 },
      { f: 440, d: 0.2, delay: 0.4 },
      { f: 392, d: 0.4, delay: 0.6 },
    ];
    melody.forEach(({ f, d, delay }) => {
      this.playTone(f, d, 'sine', 0.28, delay);
    });
  }
}
