import { describe, it, expect } from "vitest";
import { NO_PLAYER } from "../../../src/convenience/HitRecorder.js";
import type { PlayerVoice } from "../../../src/convenience/VoiceRecorder.js";
import { createVoiceDecoder } from "../../../src/voice/VoiceDecoder.js";
import { voiceSpeeches } from "../../../src/voice/voiceSpeeches.js";

interface Message {
  tick: number;
  player?: number;
  section?: number;
  sample: number;
  frames?: number;
  size?: number;
  format?: number;
}

function voiceOf(messages: Message[], frameBytes = 64): PlayerVoice {
  const sizes = messages.map(({ size, frames = 1 }) => size ?? frames * 64);
  const offsets = sizes.map((_, i) => sizes.slice(0, i).reduce((a, b) => a + b, 0));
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
    sequenceBytes: new Int32Array(messages.length),
    sampleOffset: Uint32Array.from(messages, (m) => m.sample),
    offset: Uint32Array.from(offsets),
    size: Uint32Array.from(sizes),
    data: Uint8Array.from({ length: sizes.reduce((a, b) => a + b, 0) }, (_, i) => (i * 37) % 251),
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

  it("rejects an unknown codec by name, but not a demo without voice", () => {
    expect(() => voiceSpeeches(voiceOf([{ tick: 1, sample: 0 }], 0))).toThrow(/vaudio_speex/);
    expect(voiceSpeeches(voiceOf([], 0))).toEqual([]);
  });
});

describe("createVoiceDecoder", () => {
  it("decodes 64 bytes to 512 samples, the same on every call", async () => {
    const decoder = await createVoiceDecoder();
    const frames = Uint8Array.from({ length: 64 * 20 }, (_, i) => (i * 37) % 251);
    const samples = decoder.decode(frames);
    expect(samples.length).toBe(512 * 20);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(samples.some((s) => s !== 0)).toBe(true);
    expect(decoder.decode(frames)).toEqual(samples);
  });

  it("rejects a partial frame", async () => {
    const decoder = await createVoiceDecoder();
    expect(() => decoder.decode(new Uint8Array(65))).toThrow(RangeError);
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
  });
});
