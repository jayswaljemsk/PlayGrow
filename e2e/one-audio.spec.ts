import { expect, setUpFamily, test } from './helpers';

/** One second of silence as a WAV file, served from the app’s own address (the security policy allows only that). */
const SILENCE = (() => {
  const rate = 8000;
  const samples = rate;
  const buf = Buffer.alloc(44 + samples);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples, 40);
  buf.fill(128, 44);
  return buf;
})();

test('starting a voice note pauses any other that is playing', async ({ page }) => {
  await page.route('**/test-silence.wav', (route) =>
    route.fulfill({ body: SILENCE, contentType: 'audio/wav' }),
  );
  await setUpFamily(page);
  const result = await page.evaluate(async (src) => {
    const make = () => {
      const a = document.createElement('audio');
      a.src = src;
      a.loop = true;
      a.muted = true;
      document.body.append(a);
      return a;
    };
    const first = make();
    const second = make();
    await first.play();
    await second.play();
    await new Promise((r) => setTimeout(r, 100));
    return { first: first.paused, second: second.paused };
  }, '/test-silence.wav');
  expect(result).toEqual({ first: true, second: false });
});
