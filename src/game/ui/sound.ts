let context: AudioContext | null = null;

function audio(): AudioContext {
  context ??= new AudioContext();
  return context;
}

/** Brauzerlar ovozni faqat bosishdan keyin yoqadi, shuning uchun tugma bosilganda chaqiriladi. */
export function unlockSound() {
  void audio().resume();
}

export function beep() {
  const ctx = audio();
  const tone = ctx.createOscillator();
  const volume = ctx.createGain();
  tone.frequency.value = 1760;
  volume.gain.setValueAtTime(0.12, ctx.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  tone.connect(volume).connect(ctx.destination);
  tone.start();
  tone.stop(ctx.currentTime + 0.13);
}

let queue: Promise<void> = Promise.resolve();
let round = 0;
let playing: AudioBufferSourceNode | null = null;

async function play(data: string, mine: number) {
  const ctx = audio();
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const buffer = await ctx.decodeAudioData(bytes.buffer);
  if (mine !== round) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  playing = source;
  await new Promise<void>((done) => {
    source.onended = () => done();
    source.start();
  });
}

/** Gaplar navbat bilan aytiladi, xodimlar bir-birining ustiga gapirmaydi. */
export function say(clip: Promise<string | null>) {
  const mine = round;
  queue = queue
    .then(async () => {
      const data = await clip;
      if (data && mine === round) await play(data, mine);
    })
    .catch((error: unknown) => console.warn("speech playback failed", error));
}

/** Hozirgi va navbatdagi gaplarni to‘xtatadi (mikrofon yoqilganda). */
export function stopSpeech() {
  round += 1;
  playing?.stop();
  playing = null;
  queue = Promise.resolve();
}
