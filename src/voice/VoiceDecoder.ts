/**
 * VoiceDecoder — turns CS:GO voice (`vaudio_celt`) into samples, in Node,
 * browsers and Web Workers. The codec is CELT 0.11 compiled to WebAssembly
 * (see `voice-decoder/`), embedded in the bundle.
 */
import type { PlayerVoice } from "../convenience/VoiceRecorder.js";
import { CELT, voiceFrame } from "../convenience/VoiceRecorder.js";
import { CELT_WASM_BASE64 } from "../generated/celtWasm.js";
import {
  checkVoice,
  hasVoiceFrames,
  MAX_SAMPLES,
  sampleGap,
  SAMPLES_PER_BYTE,
} from "./voiceLayout.js";
import type { VoiceSpeech } from "./voiceSpeeches.js";

interface Packet {
  at: number;
  frames: Uint8Array;
}

export interface VoiceDecoder {
  /**
   * Decodes consecutive 64-byte frames of one speaker to mono samples at
   * 22050 Hz, 512 per frame. Each call starts afresh, so pass a whole stretch
   * of speech at once. CELT frames build on the ones before. Frames rejected
   * by CELT or yielding fewer than 512 samples become silence and reset the
   * decoder. Hot microphones can exceed the range -1..1.
   * @throws RangeError for partial frames or more than 64 MiB of output.
   */
  decode(frames: Uint8Array): Float32Array<ArrayBuffer>;
  /**
   * Decodes one of `voiceSpeeches(voice)` to `speech.sampleCount` samples,
   * with silence and a decoder reset where packets were lost.
   * @throws RangeError for malformed rows, lengths or more than 64 MiB of output.
   */
  decodeSpeech(voice: PlayerVoice, speech: VoiceSpeech): Float32Array<ArrayBuffer>;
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
  const host = { random_get: () => 0 };
  const instance = await wasm.instantiate(module, { wasi_snapshot_preview1: host });
  const celt = instance.exports as CeltExports;
  celt._initialize?.();

  function decodePackets(sampleCount: number, packets: Packet[]): Float32Array<ArrayBuffer> {
    if (sampleCount > MAX_SAMPLES) throw new RangeError("voice output exceeds 64 MiB");
    const samples = new Float32Array(sampleCount);
    let state = 0;
    let at = 0;
    function reset(): void {
      if (state !== 0) celt.destroy(state);
      state = 0;
    }
    try {
      for (const packet of packets) {
        if (packet.at !== at) reset();
        at = packet.at;
        const { frames } = packet;
        for (let from = 0; from < frames.length; from += CELT.frameBytes, at += CELT.frameSamples) {
          if (state === 0) {
            state = celt.create();
            if (state === 0) throw new Error("the voice decoder is out of memory");
          }
          // Creating a state or decoding can grow memory and detach previous views.
          const input = new Uint8Array(celt.memory.buffer, celt.input(), CELT.frameBytes);
          input.set(frames.subarray(from, from + CELT.frameBytes));
          if (celt.decode(state) !== CELT.frameSamples) {
            // Even a short decode changes CELT's prediction and overlap history.
            reset();
            continue;
          }
          samples.set(new Float32Array(celt.memory.buffer, celt.output(), CELT.frameSamples), at);
        }
      }
      return samples;
    } finally {
      reset();
    }
  }

  return {
    decode(frames) {
      if (frames.length % CELT.frameBytes !== 0) {
        throw new RangeError(
          `voice frames are ${CELT.frameBytes} bytes each, got ${frames.length} bytes`,
        );
      }
      return decodePackets(frames.length * SAMPLES_PER_BYTE, [{ at: 0, frames }]);
    },
    decodeSpeech(voice, { player, rows, sampleCount }) {
      checkVoice(voice);
      // A speech can come from storage or a worker. Verify the complete layout
      // before allocating the PCM buffer or handing any bytes to the codec.
      const packets: Packet[] = [];
      let length = 0;
      for (const [i, row] of rows.entries()) {
        if (
          !hasVoiceFrames(voice, row) ||
          voice.player[row] !== player ||
          (i > 0 && row <= rows[i - 1]!)
        ) {
          throw new RangeError(`invalid voice row ${row}`);
        }
        const gap = sampleGap(voice, rows, row, i);
        if (gap === undefined || gap + voice.size[row]! * SAMPLES_PER_BYTE <= 0) {
          throw new RangeError(`discontinuous voice speech at row ${row}`);
        }
        const at = length + Math.max(0, gap);
        const skipBytes = Math.max(0, -gap) / SAMPLES_PER_BYTE;
        const payload = voiceFrame(voice, row);
        if (payload.length !== voice.size[row]) throw new RangeError(`truncated voice row ${row}`);
        const frames = skipBytes === 0 ? payload : payload.subarray(skipBytes);
        length = at + frames.length * SAMPLES_PER_BYTE;
        if (length > MAX_SAMPLES) throw new RangeError("voice output exceeds 64 MiB");
        packets.push({ at, frames });
      }
      if (length === 0 || length !== sampleCount) {
        throw new RangeError("invalid voice sample count");
      }
      return decodePackets(length, packets);
    },
  };
}
