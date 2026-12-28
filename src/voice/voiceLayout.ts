import { NO_PLAYER } from "../convenience/HitRecorder.js";
import { CELT, VoiceFormat } from "../convenience/VoiceRecorder.js";
import type { PlayerVoice } from "../convenience/VoiceRecorder.js";

/** Limit a single PCM allocation to 64 MiB, including any inserted silence. */
export const MAX_SAMPLES = (64 * 1024 * 1024) / Float32Array.BYTES_PER_ELEMENT;
export const SAMPLES_PER_BYTE = CELT.frameSamples / CELT.frameBytes;

export function checkVoice(voice: PlayerVoice): void {
  if (voice.codec !== CELT.codec) {
    throw new Error(`voice codec "${voice.codec}" is not supported, only "${CELT.codec}" is`);
  }
  if (
    voice.frameBytes !== CELT.frameBytes ||
    voice.frameSamples !== CELT.frameSamples ||
    voice.sampleRate !== CELT.sampleRate
  ) {
    throw new RangeError("invalid vaudio_celt frame geometry");
  }
  for (const column of [
    voice.player,
    voice.tick,
    voice.format,
    voice.flags,
    voice.sectionNumber,
    voice.sequenceBytes,
    voice.sampleOffset,
    voice.size,
    voice.offset,
  ]) {
    if (column.length !== voice.length) throw new RangeError("inconsistent voice column lengths");
  }
}

/** Check the byte range before subarray can silently clamp a truncated payload. */
export function hasVoiceFrames(voice: PlayerVoice, row: number): boolean {
  const size = voice.size[row]!;
  return (
    Number.isInteger(row) &&
    row >= 0 &&
    row < voice.length &&
    voice.player[row] !== NO_PLAYER &&
    voice.format[row] === VoiceFormat.Engine &&
    size > 0 &&
    size % CELT.frameBytes === 0 &&
    size * SAMPLES_PER_BYTE <= MAX_SAMPLES &&
    voice.offset[row]! + size <= voice.data.length
  );
}

/** Signed distance from one packet's end to another packet's start. */
function distance(voice: PlayerVoice, previous: number, row: number): number | undefined {
  if (voice.sectionNumber[previous] !== voice.sectionNumber[row]) return undefined;

  const before = voice.sampleOffset[previous]!;
  const now = voice.sampleOffset[row]!;
  const prevSize = voice.size[previous]!;
  const size = voice.size[row]!;
  const prevEnd = voice.sequenceBytes[previous]!;
  const end = voice.sequenceBytes[row]!;
  // sequenceBytes is the cumulative count INCLUDING the current packet.
  const sequenceGap =
    prevEnd >= prevSize &&
    end >= size &&
    prevEnd % CELT.frameBytes === 0 &&
    end % CELT.frameBytes === 0
      ? (end - size - prevEnd) * SAMPLES_PER_BYTE
      : undefined;

  // Subtract modulo 2^32, then interpret short rewinds as negative. When both
  // clocks are absent, only a matching packet at the same tick can be a repeat.
  const clockGap = (now - before - prevSize * SAMPLES_PER_BYTE) | 0;
  if (before === 0 && now === 0) {
    if (sequenceGap !== undefined) return sequenceGap;
    if (voice.tick[previous] !== voice.tick[row]) return undefined;
  }
  if (clockGap < 0 && sequenceGap !== undefined && clockGap !== sequenceGap) return undefined;
  return clockGap;
}

/**
 * Compare a packet with the first `count` accepted rows. Positive means
 * silence, negative a repeated prefix, undefined a new speech.
 */
export function sampleGap(
  voice: PlayerVoice,
  rows: readonly number[],
  row: number,
  count = rows.length,
): number | undefined {
  if (count === 0) return 0;
  const gap = distance(voice, rows[count - 1]!, row);
  if (gap === undefined || gap > CELT.sampleRate) return undefined;
  if (gap >= 0) return gap;

  // An overlap can span several rows. Check its bytes backwards through the
  // covered intervals, relative to the incoming packet. Limit late repeats to
  // one second so a clock reset cannot trigger a scan of the entire speech.
  const size = voice.size[row]!;
  if (-gap > size * SAMPLES_PER_BYTE + CELT.sampleRate) return undefined;
  let remaining = Math.min(size, -gap / SAMPLES_PER_BYTE);
  for (let i = count - 1; i >= 0 && remaining > 0; i--) {
    const previous = rows[i]!;
    const delta = distance(voice, previous, row);
    if (delta === undefined || delta % CELT.frameSamples !== 0) return undefined;
    const end = -delta / SAMPLES_PER_BYTE;
    if (end < remaining) return undefined; // A hole cannot confirm a retransmission.
    const start = end - voice.size[previous]!;
    if (start >= remaining) continue;
    const from = Math.max(0, start);
    for (let j = from; j < remaining; j++) {
      if (voice.data[voice.offset[previous]! + j - start] !== voice.data[voice.offset[row]! + j]) {
        return undefined;
      }
    }
    remaining = from;
  }
  return remaining === 0 ? gap : undefined;
}
