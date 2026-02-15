const DEFAULT_BARS = 40;

export async function extractWaveform(audioUrl: string, bars = DEFAULT_BARS): Promise<number[]> {
  const resp = await fetch(audioUrl);
  const arrayBuf = await resp.arrayBuffer();
  const audioCtx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuf);
  } finally {
    audioCtx.close().catch(() => {});
  }
  const data = decoded.getChannelData(0);
  if (data.length === 0) throw new Error("Empty audio data");
  const step = Math.max(1, Math.floor(data.length / bars));
  const waveform: number[] = [];
  for (let i = 0; i < bars; i++) {
    let sum = 0;
    const offset = i * step;
    const end = Math.min(offset + step, data.length);
    for (let j = offset; j < end; j++) {
      sum += Math.abs(data[j]);
    }
    waveform.push(sum / (end - offset));
  }
  const max = Math.max(...waveform, 0.01);
  return waveform.map((v) => v / max);
}
