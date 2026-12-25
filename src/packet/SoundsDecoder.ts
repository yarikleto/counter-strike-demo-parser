/**
 * Decoder for `CSVCMsg_Sounds`.
 *
 * Each sound in the message lists only the fields that differ from the sound
 * before it (the first one: from the engine's defaults). The generated
 * protobuf codec fills absent fields with 0, which is a legitimate value
 * here, so the message is read field by field instead.
 */
import _m0 from "protobufjs/minimal.js";

/** Bits of {@link SoundData.flags}. */
export const SoundFlags = {
  /** Not a new sound: changes the volume of one that is playing. */
  ChangeVolume: 1,
  /** Not a new sound: changes the pitch of one that is playing. */
  ChangePitch: 2,
  /** Not a new sound: stops one that is playing. */
  Stop: 4,
} as const;

/** One sound with every inherited field filled in. */
export interface SoundData {
  /** Index into the `soundprecache` string table; 0 when `scriptHash` is set. */
  readonly soundIndex: number;
  /** Hash of a game sound script entry; 0 when `soundIndex` is set. */
  readonly scriptHash: number;
  /** Entity the sound belongs to; 0 is the world. */
  readonly entityId: number;
  /** World position, in steps of 8 units. */
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  /** 0..1. */
  readonly volume: number;
  /** Percent of the normal pitch; 100 is unchanged. */
  readonly pitch: number;
  /** Source sound level in dB (how far it carries); 75 is normal, 0 is heard everywhere. */
  readonly soundLevel: number;
  /** Source channel (1 weapon, 2 voice, 3 item, 4 body, 6 static, ...). */
  readonly channel: number;
  /** Raw flag bits, see {@link SoundFlags}. */
  readonly flags: number;
}

const FULL_VOLUME = 127;
const POSITION_STEP = 8;

interface RawSound {
  originX: number;
  originY: number;
  originZ: number;
  volume: number;
  entityIndex: number;
  channel: number;
  pitch: number;
  flags: number;
  soundNum: number;
  soundNumHandle: number;
  soundLevel: number;
}

/**
 * The engine's defaults. On real demos the first sound of a message never
 * spells out these values, it leaves the field out.
 */
const DEFAULTS: RawSound = {
  originX: 0,
  originY: 0,
  originZ: 0,
  volume: FULL_VOLUME,
  entityIndex: 0,
  channel: 6,
  pitch: 100,
  flags: 0,
  soundNum: 0,
  soundNumHandle: 0,
  soundLevel: 75,
};

const SOUNDS_TAG = (2 << 3) | 2;

/** Decode every sound of one message, in wire order. */
export function decodeSounds(payload: Uint8Array): SoundData[] {
  const reader = _m0.Reader.create(payload);
  const out: SoundData[] = [];
  let previous = DEFAULTS;
  while (reader.pos < reader.len) {
    const tag = reader.uint32();
    if (tag !== SOUNDS_TAG) {
      reader.skipType(tag & 7);
      continue;
    }
    const end = reader.uint32() + reader.pos;
    previous = readSound(reader, end, previous);
    out.push(toSoundData(previous));
  }
  return out;
}

function readSound(reader: _m0.Reader, end: number, previous: RawSound): RawSound {
  const sound = { ...previous };
  while (reader.pos < end) {
    const tag = reader.uint32();
    switch (tag) {
      case 1 << 3:
        sound.originX = reader.sint32();
        break;
      case 2 << 3:
        sound.originY = reader.sint32();
        break;
      case 3 << 3:
        sound.originZ = reader.sint32();
        break;
      case 4 << 3:
        sound.volume = reader.uint32();
        break;
      case 7 << 3:
        sound.entityIndex = reader.int32();
        break;
      case 8 << 3:
        sound.channel = reader.int32();
        break;
      case 9 << 3:
        sound.pitch = reader.int32();
        break;
      case 10 << 3:
        sound.flags = reader.int32();
        break;
      case 11 << 3:
        // A sound is a file or a script entry; naming one clears the other.
        sound.soundNum = reader.uint32();
        if (sound.soundNum !== 0) sound.soundNumHandle = 0;
        break;
      case (12 << 3) | 5:
        sound.soundNumHandle = reader.fixed32();
        if (sound.soundNumHandle !== 0) sound.soundNum = 0;
        break;
      case 15 << 3:
        sound.soundLevel = reader.int32();
        break;
      default:
        reader.skipType(tag & 7);
    }
  }
  return sound;
}

function toSoundData(raw: RawSound): SoundData {
  return {
    soundIndex: raw.soundNum,
    scriptHash: raw.soundNumHandle,
    entityId: raw.entityIndex,
    position: {
      x: raw.originX * POSITION_STEP,
      y: raw.originY * POSITION_STEP,
      z: raw.originZ * POSITION_STEP,
    },
    volume: raw.volume / FULL_VOLUME,
    pitch: raw.pitch,
    soundLevel: raw.soundLevel,
    channel: raw.channel,
    flags: raw.flags,
  };
}
