/**
 * VoiceDecoder — turns CS:GO voice (`vaudio_celt`) into samples, in Node,
 * browsers and Web Workers. The codec is CELT 0.11 compiled to WebAssembly
 * (see `voice-decoder/`), embedded in the bundle.
 */
import type { PlayerVoice } from "../convenience/VoiceRecorder.js";
import { voiceFrame } from "../convenience/VoiceRecorder.js";
import { CELT_WASM_BASE64 } from "../generated/celtWasm.js";
import type { VoiceSpeech } from "./voiceSpeeches.js";

const FRAME_BYTES = 64;
const FRAME_SAMPLES = 512;

export interface VoiceDecoder {
  /**
   * Decodes consecutive 64-byte frames of one speaker to mono samples at
   * 22050 Hz, 512 per frame. Each call starts afresh, so pass a whole stretch
   * of speech at once: CELT frames build on the ones before. A damaged frame
   * becomes silence. Hot microphones can exceed the range -1..1.
   */
  decode(frames: Uint8Array): Float32Array;
  /**
   * Decodes one of `voiceSpeeches(voice)` to `speech.sampleCount` samples,
   * with silence where packets were lost.
   */
  decodeSpeech(voice: PlayerVoice, speech: VoiceSpeech): Float32Array;
}

/** What `voice-decoder/glue.c` exports. */
interface CeltExports {
  readonly memory: { readonly buffer: ArrayBuffer };
  _initialize?(): void;
  create(): number;
  destroy(decoder: number): void;
  decode(decoder: number): number;
  input(): number;
  output(): number;
}

/** The part of WebAssembly used here: neither the ES nor the Node typings declare it. */
interface WasmApi {
  Module: {
    new (bytes: Uint8Array): object;
    imports(module: object): { name: string }[];
  };
  compile(bytes: Uint8Array): Promise<object>;
  instantiate(module: object, imports: object): Promise<{ exports: unknown }>;
}

let compiled: Promise<object> | undefined;

/** Loads the decoder. One decoder serves any number of speakers. */
export async function createVoiceDecoder(): Promise<VoiceDecoder> {
  const wasm = (globalThis as unknown as { WebAssembly: WasmApi }).WebAssembly;
  compiled ??= wasm.compile(Uint8Array.from(atob(CELT_WASM_BASE64), (c) => c.charCodeAt(0)));
  const module = await compiled;
  // The C library asks its host only for random numbers, which decoding does not use.
  const host = Object.fromEntries(wasm.Module.imports(module).map(({ name }) => [name, () => 0]));
  const instance = await wasm.instantiate(module, { wasi_snapshot_preview1: host });
  const celt = instance.exports as CeltExports;
  celt._initialize?.();

  function withState<T>(run: (state: number) => T): T {
    const state = celt.create();
    if (state === 0) throw new Error("the voice decoder is out of memory");
    try {
      return run(state);
    } finally {
      celt.destroy(state);
    }
  }

  function decodeInto(state: number, frames: Uint8Array, out: Float32Array, at: number): void {
    for (let from = 0; from < frames.length; from += FRAME_BYTES, at += FRAME_SAMPLES) {
      const input = new Uint8Array(celt.memory.buffer, celt.input(), FRAME_BYTES);
      input.set(frames.subarray(from, from + FRAME_BYTES));
      // A damaged frame gives an error or fewer samples, and the rest of the output is stale.
      if (celt.decode(state) !== FRAME_SAMPLES) continue;
      out.set(new Float32Array(celt.memory.buffer, celt.output(), FRAME_SAMPLES), at);
    }
  }

  return {
    decode(frames) {
      if (frames.length % FRAME_BYTES !== 0) {
        throw new RangeError(
          `voice frames are ${FRAME_BYTES} bytes each, got ${frames.length} bytes`,
        );
      }
      const samples = new Float32Array((frames.length / FRAME_BYTES) * FRAME_SAMPLES);
      withState((state) => decodeInto(state, frames, samples, 0));
      return samples;
    },
    decodeSpeech(voice, { rows, sampleCount }) {
      const samples = new Float32Array(sampleCount);
      const firstSample = voice.sampleOffset[rows[0]!]!;
      withState((state) => {
        for (const row of rows) {
          const at = voice.sampleOffset[row]! - firstSample;
          decodeInto(state, voiceFrame(voice, row), samples, at);
        }
      });
      return samples;
    },
  };
}
