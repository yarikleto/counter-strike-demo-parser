/**
 * voiceSpeeches — groups the voice messages of `DemoResult.voice` into the
 * stretches a player speaks without a break, ready for
 * `VoiceDecoder.decodeSpeech`.
 */
import type { PlayerVoice } from "../convenience/VoiceRecorder.js";
import {
  checkVoice,
  hasVoiceFrames,
  MAX_SAMPLES,
  sampleGap,
  SAMPLES_PER_BYTE,
} from "./voiceLayout.js";

/** One decodable stretch of one player's push-to-talk burst. */
export interface VoiceSpeech {
  /** Speaker: index into `DemoResult.players`. */
  readonly player: number;
  /** Tick at which the first message arrived. Place the first sample here. */
  readonly tick: number;
  /** Length in samples at `voice.sampleRate`, lost packets included. */
  readonly sampleCount: number;
  /** Contributing rows in wire order. A repeated prefix is decoded only once. */
  readonly rows: readonly number[];
}

interface OpenSpeech extends VoiceSpeech {
  sampleCount: number;
  rows: number[];
}

/**
 * A chunk cannot start in the middle of a retransmission. Move the covered
 * packets to the new chunk so it can still identify and trim the repeat.
 */
function splitOverlap(
  voice: PlayerVoice,
  speech: OpenSpeech,
  row: number,
  overlap: number,
): OpenSpeech {
  const added = voice.size[row]! * SAMPLES_PER_BYTE - overlap;
  let needed = overlap;
  let tail = 0;
  for (let i = speech.rows.length - 1; i > 0; i--) {
    const previous = speech.rows[i]!;
    tail += voice.size[previous]! * SAMPLES_PER_BYTE;
    const gap = sampleGap(voice, speech.rows, previous, i)!;
    if (gap >= 0 && tail >= needed) {
      if (tail + added > MAX_SAMPLES) break;
      const rows = speech.rows.splice(i);
      speech.sampleCount -= tail + gap;
      rows.push(row);
      return {
        player: speech.player,
        tick: voice.tick[previous]!,
        sampleCount: tail + added,
        rows,
      };
    }
    // A packet in the tail may itself repeat an even earlier frame.
    needed = Math.max(needed, tail);
    tail += gap;
  }
  throw new RangeError("overlapping voice packets cannot fit in 64 MiB");
}

/**
 * Speeches in start order. A new section, clock reset, gap over one second or
 * 64 MiB output limit starts a new speech. Unknown speakers, non-engine
 * packets, malformed payloads and fully retransmitted packets are omitted.
 *
 * @throws for an unsupported codec, inconsistent columns or an uninterrupted
 * chain of overlapping packets that cannot fit in a single output buffer.
 */
export function voiceSpeeches(voice: PlayerVoice): VoiceSpeech[] {
  if (voice.length === 0) return [];
  checkVoice(voice);
  const speeches: OpenSpeech[] = [];
  const open = new Map<number, OpenSpeech>();
  let movedBoundary = false;
  for (let row = 0; row < voice.length; row++) {
    if (!hasVoiceFrames(voice, row)) continue;
    const player = voice.player[row]!;
    const samples = voice.size[row]! * SAMPLES_PER_BYTE;
    let speech = open.get(player);
    const gap = speech && sampleGap(voice, speech.rows, row);
    if (speech && gap !== undefined && speech.sampleCount + gap + samples <= MAX_SAMPLES) {
      if (gap + samples > 0) {
        speech.rows.push(row);
        speech.sampleCount += gap + samples;
      }
      continue;
    }
    if (speech && gap !== undefined && gap < 0) {
      speech = splitOverlap(voice, speech, row, -gap);
      movedBoundary = true;
    } else {
      speech = { player, tick: voice.tick[row]!, sampleCount: samples, rows: [row] };
    }
    open.set(player, speech);
    speeches.push(speech);
  }
  if (movedBoundary) speeches.sort((a, b) => a.rows[0]! - b.rows[0]!);
  return speeches;
}
