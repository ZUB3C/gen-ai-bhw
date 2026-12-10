// All cues are synthesized locally. The context is created on a pilot action so
// the page can load silently under browsers' autoplay policies.
const masterGain = 2.475;

export function createAudio(Context, initiallyEnabled = true) {
  let context, output, noise;
  let enabled = Boolean(Context) && initiallyEnabled;

  function open() {
    if (!context) {
      context = new Context();
      output = context.createGain();
      output.gain.value = masterGain;
      output.connect(context.destination);
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function envelope(source, start, length, volume, filter) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .014);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(output);
    source.onended = () => { source.disconnect(); filter?.disconnect(); gain.disconnect(); };
    source.start(start);
    source.stop(start + length + .01);
  }

  function tone(time, from, to, duration, gain, type = 'sine') {
    const source = context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, time);
    source.frequency.exponentialRampToValueAtTime(to, time + duration);
    envelope(source, time, duration, gain);
  }

  function wash(time, from, to, duration, gain) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .8;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(to, time + duration);
    envelope(source, time, duration, gain, filter);
  }

  function play({ command, towing, pickup, contact, status }) {
    if (!enabled) return;
    try {
      open();
      const t = context.currentTime;
      if (command === '?') {
        tone(t, 810, 742, .33, .18);
        tone(t + .22, 752, 712, .29, .065);
        if (contact) tone(t + .38, 965, 1220, .14, .11);
      } else {
        tone(t, towing ? 96 : 125, 64, .22, .15, 'triangle');
        wash(t, 400, 130, .26, .26);
      }
      if (pickup === 'bottle') {
        tone(t + .04, 560, 340, .09, .14, 'triangle');
        wash(t + .09, 3200, 750, .48, .35);
        tone(t + .25, 440, 660, .22, .10);
      } else if (pickup === 'capsule') {
        wash(t + .03, 1250, 175, .11, .38);
        tone(t + .13, 240, 115, .16, .24, 'triangle');
        tone(t + .25, 392, 392, .13, .13);
        tone(t + .41, 523, 523, .2, .11);
      }
      if (status === 'won') {
        [392, 494, 587].forEach((f, i) => tone(t + .17 + i * .14, f, f, .37, .14));
      } else if (status === 'lost') {
        tone(t + .12, 240, 188, .30, .15);
        tone(t + .45, 170, 103, .50, .12);
      }
    } catch {
      // Some browsers expose AudioContext but deny access to the output device.
      enabled = false;
    }
  }

  return {
    get enabled() { return enabled; },
    setEnabled(value) {
      enabled = Boolean(Context) && value;
      if (output) output.gain.setTargetAtTime(enabled ? masterGain : 0, context.currentTime, .008);
    },
    play,
  };
}
