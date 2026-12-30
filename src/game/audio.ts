let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

export function unlockAudio(): void {
  const audio = context();
  if (audio && audio.state === "suspended") void audio.resume();
}

function tone(freq: number, when: number, dur: number, gain: number, type: OscillatorType): void {
  const audio = context();
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const peak = when + Math.min(0.01, dur * 0.4);
  const end = when + dur;
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), peak);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start(when);
  osc.stop(end + 0.02);
  osc.onended = () => {
    osc.disconnect();
    amp.disconnect();
  };
}

export type SoundName = "place" | "note" | "erase" | "clash" | "win";

export function playSound(name: SoundName, muted: boolean): void {
  if (muted) return;
  const audio = context();
  if (!audio) return;
  const run = () => {
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime;
    if (name === "place") tone(540, t, 0.07, 0.035, "sine");
    else if (name === "note") tone(760, t, 0.045, 0.02, "triangle");
    else if (name === "erase") tone(240, t, 0.06, 0.03, "sine");
    else if (name === "clash") tone(180, t, 0.09, 0.04, "triangle");
    else {
      tone(392, t, 0.12, 0.04, "sine");
      tone(494, t + 0.08, 0.14, 0.04, "sine");
      tone(587, t + 0.16, 0.22, 0.045, "sine");
    }
  };
  if (audio.state === "suspended") {
    void audio.resume().then(run);
    return;
  }
  run();
}
