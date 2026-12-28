import { describe, it, expect } from "vitest";
import { NO_PLAYER } from "../../../src/convenience/HitRecorder.js";
import type { PlayerVoice } from "../../../src/convenience/VoiceRecorder.js";
import { createVoiceDecoder } from "../../../src/voice/VoiceDecoder.js";
import { voiceSpeeches } from "../../../src/voice/voiceSpeeches.js";
import reference from "../../fixtures/voice-reference.json";

const pair = Uint8Array.from(atob(reference.base64), (c) => c.charCodeAt(0));
const first = pair.slice(0, 64);
const second = pair.slice(64);

interface Message {
  tick: number;
  player?: number;
  section?: number;
  sample: number;
  frames?: number;
  size?: number;
  format?: number;
  sequenceBytes?: number;
  bytes?: Uint8Array;
}

function voiceOf(messages: Message[], frameBytes = 64): PlayerVoice {
  const sizes = messages.map(({ size, bytes, frames = 1 }) => size ?? bytes?.length ?? frames * 64);
  let total = 0;
  const offsets = sizes.map((size) => {
    const start = total;
    total += size;
    return start;
  });
  const data = new Uint8Array(total);
  for (let i = 0; i < total; i += pair.length) data.set(pair.subarray(0, total - i), i);
  messages.forEach(({ bytes }, i) => {
    if (bytes) data.set(bytes, offsets[i]!);
  });
  return {
    length: messages.length,
    codec: frameBytes ? "vaudio_celt" : "vaudio_speex",
    quality: 5,
    version: 3,
    sampleRate: 22050,
    frameSamples: 512,
    frameBytes,
    tick: Int32Array.from(messages, (m) => m.tick),
    player: Uint16Array.from(messages, (m) => m.player ?? 0),
    format: Uint8Array.from(messages, (m) => m.format ?? 1),
    flags: new Uint8Array(messages.length),
    sectionNumber: Uint32Array.from(messages, (m) => m.section ?? 1),
    sequenceBytes: Int32Array.from(messages, (m) => m.sequenceBytes ?? 0),
    sampleOffset: Uint32Array.from(messages, (m) => m.sample),
    offset: Uint32Array.from(offsets),
    size: Uint32Array.from(sizes),
    data,
  };
}

describe("voiceSpeeches", () => {
  it("joins the messages of a burst and keeps speakers apart", () => {
    const voice = voiceOf([
      { tick: 10, sample: 1000, frames: 2 },
      { tick: 11, sample: 9000, player: 1 },
      { tick: 16, sample: 2024 },
    ]);
    expect(voiceSpeeches(voice)).toEqual([
      { player: 0, tick: 10, sampleCount: 3 * 512, rows: [0, 2] },
      { player: 1, tick: 11, sampleCount: 512, rows: [1] },
    ]);
  });

  it("counts lost packets in the length", () => {
    const voice = voiceOf([
      { tick: 10, sample: 0 },
      { tick: 16, sample: 1024 },
    ]);
    expect(voiceSpeeches(voice)).toMatchObject([{ sampleCount: 3 * 512, rows: [0, 1] }]);
  });

  it("allows exactly one second of loss and splits longer gaps", () => {
    const voice = voiceOf([
      { tick: 1, sample: 0 },
      { tick: 2, sample: 512 + 22050 },
      { tick: 3, sample: 1024 + 22050 + 22051 },
    ]);
    expect(voiceSpeeches(voice)).toMatchObject([
      { sampleCount: 1024 + 22050, rows: [0, 1] },
      { sampleCount: 512, rows: [2] },
    ]);
  });

  it("bounds cumulative loss without losing rows or allocating the whole timeline", async () => {
    const voice = voiceOf(
      Array.from({ length: 50000 }, (_, i) => ({
        tick: i * 128,
        sample: i * 44 * 512,
        sequenceBytes: i * 44 * 64 + 64,
      })),
    );
    const speeches = voiceSpeeches(voice);
    expect(speeches.length).toBeGreaterThan(1);
    expect(speeches.every((s) => s.sampleCount * 4 <= 64 * 1024 * 1024)).toBe(true);
    expect(speeches.flatMap((s) => s.rows).every((row, i) => row === i)).toBe(true);
    expect(speeches.at(-1)!.rows.at(-1)).toBe(49999);

    // A saved speech can bypass the grouping limit, even with a correct sample count.
    const decoder = await createVoiceDecoder();
    const chunk = speeches[0]!;
    const tooLong = {
      ...chunk,
      rows: [...chunk.rows, speeches[1]!.rows[0]!],
      sampleCount: chunk.sampleCount + 44 * 512,
    };
    expect(() => decoder.decodeSpeech(voice, tooLong)).toThrow(/64 MiB/);
  });

  it("moves a chunk boundary before a repeated prefix and keeps speakers in order", async () => {
    const frames = 32767; // One frame short of the 64 MiB PCM limit.
    const voice = voiceOf([
      { tick: 1, sample: 0, frames },
      { tick: 2, sample: frames * 512, bytes: first },
      { tick: 3, sample: 0, player: 1 },
      { tick: 4, sample: frames * 512, bytes: pair },
    ]);
    const speeches = voiceSpeeches(voice);
    expect(speeches).toMatchObject([
      { tick: 1, sampleCount: frames * 512, rows: [0] },
      { tick: 2, sampleCount: 1024, rows: [1, 3] },
      { tick: 3, player: 1, rows: [2] },
    ]);
    const decoder = await createVoiceDecoder();
    expect(decoder.decodeSpeech(voice, speeches[1]!)).toEqual(decoder.decode(pair));
  });

  it("bounds single packets and rejects an overlap with no safe split", () => {
    const full = 32768;
    expect(voiceSpeeches(voiceOf([{ tick: 1, sample: 0, frames: full + 1 }]))).toEqual([]);
    const voice = voiceOf([
      { tick: 1, sample: 0, frames: full },
      { tick: 2, sample: (full - 1) * 512, bytes: Uint8Array.of(...second, ...first) },
    ]);
    expect(() => voiceSpeeches(voice)).toThrow(/64 MiB/);
  });

  it("starts a new speech on a new section, a long gap or a clock that went back", () => {
    const voice = voiceOf([
      { tick: 10, sample: 50000 },
      { tick: 20, sample: 50512, section: 2 },
      { tick: 900, sample: 200000, section: 2 },
      { tick: 910, sample: 0, section: 2 },
    ]);
    expect(voiceSpeeches(voice).map((s) => s.tick)).toEqual([10, 20, 900, 910]);
  });

  it("leaves out unknown speakers, Steam packets and broken payloads", () => {
    const voice = voiceOf([
      { tick: 1, sample: 0, player: NO_PLAYER },
      { tick: 2, sample: 0, format: 0 },
      { tick: 3, sample: 0, size: 65 },
      { tick: 4, sample: 0, size: 0 },
    ]);
    expect(voiceSpeeches(voice)).toEqual([]);
  });

  it("keeps conflicting overlaps and section changes as distinct speeches", () => {
    const voice = voiceOf([
      { tick: 1, sample: 100, bytes: first, sequenceBytes: 64 },
      { tick: 2, sample: 100, bytes: second, sequenceBytes: 64 },
      { tick: 3, sample: 100, bytes: second, sequenceBytes: 64, section: 2 },
    ]);
    expect(voiceSpeeches(voice).map((s) => s.rows)).toEqual([[0], [1], [2]]);
  });

  it("uses the tick to distinguish zero-clock repeats without sequence numbers", () => {
    const voice = voiceOf([
      { tick: 5, sample: 0, bytes: first },
      { tick: 5, sample: 0, bytes: first },
      { tick: 8, sample: 0, bytes: first },
    ]);
    expect(voiceSpeeches(voice).map((s) => s.rows)).toEqual([[0], [2]]);
  });

  it("rejects an unknown codec by name, but not a demo without voice", () => {
    expect(() => voiceSpeeches(voiceOf([{ tick: 1, sample: 0 }], 0))).toThrow(/vaudio_speex/);
    const voice = voiceOf([{ tick: 1, sample: 0 }]);
    expect(() => voiceSpeeches({ ...voice, codec: "vaudio_speex" })).toThrow(/vaudio_speex/);
    expect(() => voiceSpeeches({ ...voice, frameSamples: 256 })).toThrow(/geometry/);
    expect(() => voiceSpeeches({ ...voice, tick: new Int32Array() })).toThrow(/column/);
    expect(() => voiceSpeeches({ ...voice, flags: new Uint8Array() })).toThrow(/column/);
    expect(voiceSpeeches(voiceOf([], 0))).toEqual([]);
  });
});

describe("createVoiceDecoder", () => {
  it("matches native CELT across a frame boundary and starts each call fresh", async () => {
    const decoder = await createVoiceDecoder();
    const samples: Float32Array<ArrayBuffer> = decoder.decode(pair);
    expect(samples.length).toBe(1024);
    expect(samples.every(Number.isFinite)).toBe(true);
    for (const { index, value } of reference.samples) {
      expect(samples[index]).toBeCloseTo(value, 5);
    }
    const voice = voiceOf([
      { tick: 1, sample: 0 },
      { tick: 2, sample: 512 },
    ]);
    const speech: Float32Array<ArrayBuffer> = decoder.decodeSpeech(voice, voiceSpeeches(voice)[0]!);
    expect(speech).toEqual(samples);
    expect(decoder.decode(pair)).toEqual(samples);
    expect(decoder.decode(new Uint8Array())).toHaveLength(0);
  });

  it("rejects partial frames and oversized raw output", async () => {
    const decoder = await createVoiceDecoder();
    expect(() => decoder.decode(new Uint8Array(65))).toThrow(RangeError);
    expect(() => decoder.decode(new Uint8Array(2 * 1024 * 1024 + 64))).toThrow(/64 MiB/);
  });

  it("rejects clipped, mismatched and unbounded speeches before decoding", async () => {
    const decoder = await createVoiceDecoder();
    const voice = voiceOf([{ tick: 1, sample: 0 }]);
    const speech = voiceSpeeches(voice)[0]!;
    decoder.decode(first);
    const clipped = { ...voice, data: Uint8Array.of(0x18) };
    expect(voiceSpeeches(clipped)).toEqual([]);
    expect(() => decoder.decodeSpeech(clipped, speech)).toThrow(RangeError);
    expect(voiceSpeeches({ ...voice, offset: Uint32Array.of(1) })).toEqual([]);
    for (const rows of [[], [-1], [0, 0], [1], [0.5]]) {
      expect(() => decoder.decodeSpeech(voice, { ...speech, rows })).toThrow(RangeError);
    }
    for (const sampleCount of [0, 513, 2 ** 32, NaN, Infinity]) {
      expect(() => decoder.decodeSpeech(voice, { ...speech, sampleCount })).toThrow(RangeError);
    }
    expect(() => decoder.decodeSpeech(voice, { ...speech, player: 2 })).toThrow(RangeError);
    expect(decoder.decodeSpeech(voice, speech)).toEqual(decoder.decode(first));
  });

  it("rejects a saved speech spanning separate sections or speakers", async () => {
    const decoder = await createVoiceDecoder();
    const voice = voiceOf([
      { tick: 10, sample: 100 },
      { tick: 13, sample: 612 },
    ]);
    const speech = voiceSpeeches(voice)[0]!;
    voice.sectionNumber[1] = 2;
    expect(() => decoder.decodeSpeech(voice, speech)).toThrow(/discontinuous/);
    voice.sectionNumber[1] = 1;
    voice.player[1] = 1;
    expect(() => decoder.decodeSpeech(voice, speech)).toThrow(/invalid voice row/);
  });

  it.each([0x10, 0x1c])("discards a short or rejected frame (%i) and its state", async (header) => {
    const decoder = await createVoiceDecoder();
    const damaged = first.slice();
    damaged[0] = header;
    const samples = decoder.decode(Uint8Array.of(...first, ...damaged, ...second));
    expect(samples.subarray(0, 512)).toEqual(decoder.decode(first));
    expect(samples.subarray(512, 1024).every((x) => x === 0)).toBe(true);
    expect(samples.subarray(1024)).toEqual(decoder.decode(second));
  });

  it("handles contiguous and missing frames across clock wrap", async () => {
    const decoder = await createVoiceDecoder();
    for (const lost of [0, 1, 43]) {
      const voice = voiceOf([
        { tick: 1, sample: 0xffffff00 },
        { tick: 2, sample: 256 + lost * 512 },
      ]);
      const speeches = voiceSpeeches(voice);
      expect(speeches).toMatchObject([{ sampleCount: (2 + lost) * 512, rows: [0, 1] }]);
      const samples = decoder.decodeSpeech(voice, speeches[0]!);
      if (lost === 0) expect(samples).toEqual(decoder.decode(pair));
      else {
        expect(samples.subarray(512, -512).every((s) => s === 0)).toBe(true);
        expect(samples.subarray(-512)).toEqual(decoder.decode(second));
      }
    }
  });

  it("uses cumulative byte counts with an absent clock, including multi-frame loss", async () => {
    const voice = voiceOf([
      { tick: 1, sample: 0, frames: 2, sequenceBytes: 128 },
      { tick: 2, sample: 0, sequenceBytes: 192 },
      { tick: 3, sample: 0, frames: 2, sequenceBytes: 448, bytes: pair },
    ]);
    const speeches = voiceSpeeches(voice);
    expect(speeches).toMatchObject([{ sampleCount: 7 * 512, rows: [0, 1, 2] }]);
    const decoder = await createVoiceDecoder();
    const pcm = decoder.decodeSpeech(voice, speeches[0]!);
    expect(pcm.subarray(0, 3 * 512)).toEqual(decoder.decode(voice.data.subarray(0, 192)));
    expect(pcm.subarray(3 * 512, 5 * 512).every((x) => x === 0)).toBe(true);
    expect(pcm.subarray(-1024)).toEqual(decoder.decode(pair));
  });

  it("drops retransmissions and decodes only the new suffix of a partial repeat", async () => {
    const decoder = await createVoiceDecoder();
    const voice = voiceOf([
      { tick: 1, sample: 0, bytes: first, sequenceBytes: 64 },
      { tick: 1, sample: 0, bytes: first, sequenceBytes: 64 },
      { tick: 2, sample: 0, bytes: pair, sequenceBytes: 128 },
      { tick: 3, sample: 512, bytes: Uint8Array.of(...second, ...first), sequenceBytes: 192 },
      { tick: 4, sample: 1536, bytes: second, sequenceBytes: 256 },
    ]);
    const speeches = voiceSpeeches(voice);
    expect(speeches).toMatchObject([{ sampleCount: 2048, rows: [0, 2, 3, 4] }]);
    expect(decoder.decodeSpeech(voice, speeches[0]!)).toEqual(
      decoder.decode(Uint8Array.of(...pair, ...pair)),
    );
  });

  it("recognizes delayed duplicates and retransmitted prefixes spanning several rows", async () => {
    const voice = voiceOf([
      { tick: 1, sample: 0, bytes: first, sequenceBytes: 64 },
      { tick: 2, sample: 512, bytes: second, sequenceBytes: 128 },
      { tick: 3, sample: 0, bytes: first, sequenceBytes: 64 },
      { tick: 4, sample: 0, bytes: Uint8Array.of(...pair, ...first), sequenceBytes: 192 },
    ]);
    const speeches = voiceSpeeches(voice);
    expect(speeches).toMatchObject([{ sampleCount: 1536, rows: [0, 1, 3] }]);
    const decoder = await createVoiceDecoder();
    expect(decoder.decodeSpeech(voice, speeches[0]!)).toEqual(
      decoder.decode(Uint8Array.of(...pair, ...first)),
    );
  });

  it("leaves silence where a packet was lost", async () => {
    const decoder = await createVoiceDecoder();
    const voice = voiceOf([
      { tick: 10, sample: 700, frames: 4 },
      { tick: 30, sample: 700 + 5 * 512, frames: 4 },
    ]);
    const samples = decoder.decodeSpeech(voice, voiceSpeeches(voice)[0]!);
    const isSilent = (from: number, to: number) =>
      samples.subarray(from * 512, to * 512).every((s) => s === 0);
    expect(samples.length).toBe(9 * 512);
    expect([isSilent(0, 4), isSilent(4, 5), isSilent(5, 9)]).toEqual([false, true, false]);
    expect(samples.subarray(5 * 512)).toEqual(decoder.decode(voice.data.subarray(4 * 64)));
  });
});
