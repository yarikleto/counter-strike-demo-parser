/**
 * voiceSpeeches — groups the voice messages of `DemoResult.voice` into the
 * stretches a player speaks without a break, ready for
 * `VoiceDecoder.decodeSpeech`.
 */
import { NO_PLAYER } from "../convenience/HitRecorder.js";
import { VoiceFormat } from "../convenience/VoiceRecorder.js";
import type { PlayerVoice } from "../convenience/VoiceRecorder.js";

/** One push-to-talk burst of one player. */
export interface VoiceSpeech {
  /** Speaker: index into `DemoResult.players`. */
  readonly player: number;
  /** Tick at which the first message arrived. Place the first sample here. */
  readonly tick: number;
  /** Length in samples at `voice.sampleRate`, lost packets included. */
  readonly sampleCount: number;
  /** Rows of the `PlayerVoice` this speech consists of, in order. */
  readonly rows: readonly number[];
}

/** A longer gap in the speaker's sample clock is a break, not packet loss. */
const LONGEST_LOSS_SECONDS = 1;

interface OpenSpeech {
  player: number;
  tick: number;
  sampleCount: number;
  rows: number[];
  section: number;
  firstSample: number;
}

/**
 * Every speech, in the order they start. Messages without a known speaker and
 * messages that are not whole engine-codec frames are left out.
 *
 * @throws if the demo's voice codec is not one this library can decode.
 */
export function voiceSpeeches(voice: PlayerVoice): VoiceSpeech[] {
  if (voice.length === 0) return [];
  if (voice.frameBytes === 0) {
    throw new Error(`voice codec "${voice.codec}" is not supported, only "vaudio_celt" is`);
  }
  const longestLoss = LONGEST_LOSS_SECONDS * voice.sampleRate;
  const speeches: OpenSpeech[] = [];
  const open = new Map<number, OpenSpeech>();
  for (let row = 0; row < voice.length; row++) {
    const player = voice.player[row]!;
    const size = voice.size[row]!;
    if (player === NO_PLAYER || voice.format[row] !== VoiceFormat.Engine) continue;
    if (size === 0 || size % voice.frameBytes !== 0) continue;

    const section = voice.sectionNumber[row]!;
    const sample = voice.sampleOffset[row]!;
    let speech = open.get(player);
    const lost = speech ? sample - speech.firstSample - speech.sampleCount : 0;
    if (!speech || speech.section !== section || lost < 0 || lost > longestLoss) {
      speech = {
        player,
        tick: voice.tick[row]!,
        sampleCount: 0,
        rows: [],
        section,
        firstSample: sample,
      };
      open.set(player, speech);
      speeches.push(speech);
    }
    speech.rows.push(row);
    speech.sampleCount =
      sample - speech.firstSample + (size / voice.frameBytes) * voice.frameSamples;
  }
  return speeches.map(({ player, tick, sampleCount, rows }) => ({
    player,
    tick,
    sampleCount,
    rows,
  }));
}
