// Sound only: tiny synthesized effects made with the Web Audio API, no audio files. The
// context starts on the first user gesture (browsers forbid sound before one), and every
// effect is a short oscillator or filtered-noise burst with its own envelope.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = false;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context || null;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const audio = ensure();
    if (audio === null) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  function noise(duration, volume, frequency) {
    const audio = ensure();
    if (audio === null) return;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  return {
    /** Call on any user gesture so later effects are allowed to play. */
    unlock() {
      ensure();
    },
    pickup() {
      tone(520, 0.08, 'sine', 0.12, 760);
    },
    place() {
      tone(300, 0.07, 'triangle', 0.14, 220);
    },
    chop() {
      noise(0.05, 0.1, 900);
    },
    chopDone() {
      tone(660, 0.09, 'sine', 0.12);
      tone(880, 0.12, 'sine', 0.1);
    },
    grillDone() {
      tone(740, 0.1, 'sine', 0.12);
      tone(988, 0.14, 'sine', 0.1);
    },
    burnt() {
      tone(220, 0.25, 'sawtooth', 0.08, 140);
    },
    serve() {
      tone(523, 0.1, 'sine', 0.14);
      tone(659, 0.1, 'sine', 0.14);
      tone(784, 0.18, 'sine', 0.14);
    },
    wrong() {
      tone(180, 0.2, 'square', 0.07, 120);
    },
    expire() {
      tone(330, 0.15, 'triangle', 0.1, 220);
    },
    trash() {
      noise(0.12, 0.1, 500);
    },
    over() {
      tone(392, 0.15, 'sine', 0.12);
      tone(523, 0.15, 'sine', 0.12);
      tone(659, 0.3, 'sine', 0.12);
    },
  };
}
