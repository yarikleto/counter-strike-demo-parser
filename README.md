<p align="center">
  <img src="./assets/logo.svg" alt="counter-strike-demo-parser" width="800">
</p>

# counter-strike-demo-parser

> TypeScript CS:GO `.dem` parser. Type-safe, streaming, fast.

[![CI](https://github.com/yarikleto/counter-strike-demo-parser/actions/workflows/ci.yml/badge.svg)](https://github.com/yarikleto/counter-strike-demo-parser/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-green)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-417e38)](https://nodejs.org)

Parse CS:GO `.dem` files and extract every kill, entity and event. The
TypeScript parser runs in Node, browsers and Web Workers. It ships as ESM
and CommonJS with no required native dependencies. The optional voice
decoder uses embedded WebAssembly.

## Features

- Runs in Node 22+, browsers and Web Workers. The browser build has no Node
  built-ins and takes a `Uint8Array` / `ArrayBuffer`.
- Two API levels: the one-shot `parseDemo()` / `DemoParser.parse()` returning
  plain data, and a fully typed streaming event emitter.
- Results are plain data (objects, arrays, typed arrays): `postMessage` them
  out of a worker, store them in IndexedDB, or `JSON.stringify` them.
- Replay-ready: columnar player positions (with view angles, health, armor,
  money, active weapon), every shot and hit, grenade throws, trajectories and
  effects, bomb events with positions and sites, all in world coordinates.
- Everything a 3D replay needs while streaming: any networked property,
  animation layers, bullets, blood, decals, sounds, console variables and raw
  user messages.
- Covers what [`demofile`](https://github.com/saul/demofile) 2.10.0 does,
  checked by tests that run both on the same demos: demos recorded by a player,
  encrypted matchmaking chat, live GOTV broadcasts, crosshair codes.
- Opt-in voice: every player's voice packets with speaker and timing, and a
  built-in decoder that turns them into samples.
- Progress reporting and cancellation (`onProgress`, `AbortSignal`).
- Bit-identical to [`demoinfocs-golang`](https://github.com/markus-wa/demoinfocs-golang)
  on the cross-validated kill stream (337/337 kills on the `de_nuke` fixture).
- ~120 MB/s parse throughput on Node 22 (Apple M5).
- Defensive parsing: malformed demos surface via the `parserError` event,
  never throw out of the parse loop.

## Install

```bash
npm install counter-strike-demo-parser
```

Node.js 22 or newer, or any modern browser. The package has two builds,
picked automatically through `package.json` `exports` conditions: the Node
build (file paths, streams) under the `node` condition, and the browser
build everywhere else (bundlers targeting the browser, Web Workers, Deno,
Cloudflare Workers). Import `counter-strike-demo-parser/browser` or
`counter-strike-demo-parser/node` to choose explicitly.

## Quickstart (Node)

```typescript
import { parseDemo } from "counter-strike-demo-parser";

const demo = await parseDemo("match.dem"); // path, Buffer, ArrayBuffer or Readable

for (const kill of demo.kills) {
  const tag = kill.headshot ? " (headshot)" : "";
  console.log(`${kill.attacker?.name ?? "world"} -> ${kill.victim.name} [${kill.weapon}]${tag}`);
}
```

## Browser: parse in a Web Worker

Parsing a 150 MB demo takes about a second and a few hundred MB of memory,
so run it in a worker. The Chrome smoke test (`npm run test:browser`) uses
this pattern and checks the voice decoder against native CELT samples.

```typescript
// demo-worker.ts
import {
  hitBuffers,
  parseDemo,
  positionBuffers,
  shotBuffers,
  voiceBuffers,
} from "counter-strike-demo-parser";

let controller: AbortController | undefined;

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data as { type: "parse"; url: string } | { type: "cancel" };
  if (msg.type === "cancel") return controller?.abort();

  controller = new AbortController();
  try {
    const bytes = new Uint8Array(await (await fetch(msg.url)).arrayBuffer());
    const result = await parseDemo(bytes, {
      collectPlayerPositions: true,
      positionSampleRateTicks: 8, // 16 samples/s on a 128-tick demo
      collectVoice: true, // only if you play voice
      signal: controller.signal,
      onProgress: (p) => self.postMessage({ type: "progress", fraction: p.fraction }),
    });
    // Hand the typed-array columns over without copying them.
    const transfer = [
      ...positionBuffers(result.positions!),
      ...shotBuffers(result.shots),
      ...hitBuffers(result.hits),
      ...voiceBuffers(result.voice!),
    ];
    self.postMessage({ type: "done", result }, { transfer });
  } catch (err) {
    self.postMessage({ type: "error", name: (err as Error).name, message: String(err) });
  }
};
```

```typescript
// main thread
import type { DemoResult } from "counter-strike-demo-parser";

const worker = new Worker(new URL("./demo-worker.ts", import.meta.url), { type: "module" });
worker.onmessage = ({ data }) => {
  if (data.type === "progress") progressBar.value = data.fraction;
  if (data.type === "done") showReplay(data.result as DemoResult); // e.g. cache in IndexedDB first
  if (data.type === "error" && data.name !== "AbortError") showError(data.message);
};
worker.postMessage({ type: "parse", url: "/demos/match.dem" });
// worker.postMessage({ type: "cancel" }) stops the parse; the promise rejects with AbortError.
```

`DemoResult` survives `structuredClone`, so it can go straight into
IndexedDB. Typed arrays serialize to JSON as index-keyed objects; convert
them with `Array.from` if you need JSON arrays.

## API

### `parseDemo(input, options)` / `DemoParser.parse(input, options)`

Parses the demo end-to-end and returns a plain-data `DemoResult`. In the
browser `input` is a `Uint8Array` or `ArrayBuffer`; the Node build also
accepts a file path or a `Readable`.

```typescript
demo.header           // map, playback ticks/time, server name, ...
demo.tickRate         // 64 / 128
demo.players          // PlayerInfo[]: everyone seen, incl. leavers (index, name, steamId, isBot, team)
demo.kills            // KillRecord[]: attacker/victim/assister + both positions
demo.score            // { ct, t }: final scoreboard (team on CT / on T at the end)
demo.rounds           // RoundSummary[]: winner, reason, MVP, ticks, kills, per-player stats + economy, bomb,
                      //   scoreboard after the round, voided (played before a match restart)
demo.bomb             // BombRecord[]: begin/abort plant, planted, defuse steps, exploded, dropped, picked up
demo.grenades         // GrenadeThrow[]: thrower, type, tick, thrower + projectile position
demo.grenadeTrajectories // per-projectile path from throw to detonation
demo.grenadeEffects   // smokes and infernos (start/end), flash/HE/decoy detonations
demo.hostageEvents    // cs_ maps: follows, stops following, rescued, hurt, killed
demo.damage           // DamageRecord[]: full-match attacker -> victim totals
demo.chatMessages     // ChatRecord[]
demo.shots            // columnar: every weapon_fire (gun shots, knife swings, grenade throws)
demo.hits             // columnar: every player_hurt
demo.positions        // opt in: collectPlayerPositions: true
demo.voice            // opt in: collectVoice: true (columnar voice packets + raw payload bytes)
demo.events           // opt in: includeRawEvents: true (each event has its frame tick)
```

Players in records are `PlayerRef`s captured when the event happened
(`{ index, slot, userId, name, steamId, team }`); `index` points into
`demo.players` and is stable across reconnects.

Options:

| Option | Default | |
|---|---|---|
| `collectPlayerPositions` | `false` | Fill `demo.positions`. |
| `positionSampleRateTicks` | `32` | Sample every N ticks. |
| `includeRawEvents` | `false` | Keep every raw game event in `demo.events`. |
| `collectVoice` | `false` | Fill `demo.voice` (large and private: off unless asked for). |
| `onProgress` | – | `({ bytesParsed, totalBytes, tick, totalTicks, fraction }) => void` |
| `signal` | – | `AbortSignal`; the promise rejects with its reason (an `AbortError`). |
| `yieldIntervalMs` | `50` | Parse time between yields to the event loop when `onProgress` or `signal` is set. |

### Positions

`demo.positions` is columnar: row `i` of every typed array is one sample of
one player, ordered by tick. Samples are taken after each frame is fully
applied, for every player on T or CT.

| Column | Type | |
|---|---|---|
| `tick` | `Int32Array` | |
| `player` | `Uint16Array` | index into `demo.players` |
| `slot` | `Uint8Array` | entity slot at the time |
| `x`, `y`, `z` | `Float32Array` | world coordinates |
| `yaw`, `pitch` | `Float32Array` | view angles in degrees |
| `health`, `armor` | `Uint8Array` | |
| `money` | `Uint16Array` | |
| `team` | `Uint8Array` | 2 = T, 3 = CT |
| `flags` | `Uint8Array` | `PositionFlags.Alive`, `HasHelmet`, `HasDefuser` |
| `activeWeapon` | `Uint16Array` | item definition index; `weaponNameForItemDefIndex()` names it |

Dead players keep producing rows (with `Alive` cleared) because their
origin follows their spectator camera: skip them when drawing.
`positionBuffers(positions)` lists the column buffers for a zero-copy
`postMessage` transfer.

### Shots and hits

`demo.shots` has one row per `weapon_fire` event and `demo.hits` one row per
`player_hurt` event, in wire order, as typed-array columns like
`positions` (a match has thousands of shots: about 360 KB as columns versus
about 3 MB as objects). Both are always collected; they cost under 1 % of
parse time. `shotBuffers()` / `hitBuffers()` return the transfer lists.

`demo.shots`:

| Column | Type | |
|---|---|---|
| `tick` | `Int32Array` | frame tick of the event |
| `player` | `Uint16Array` | shooter, index into `demo.players` |
| `x`, `y`, `z` | `Float32Array` | shooter's origin (feet; the eye is ~64 units higher standing, 46 crouched) |
| `yaw`, `pitch` | `Float32Array` | shooter's view angles in degrees |
| `weapon` | `Uint16Array` | index into `shots.weapons`, named like `KillRecord.weapon` (`"ak47"`, `"m4a1_silencer"`, `"knife_t"`) |
| `kind` | `Uint8Array` | `ShotKind.Bullet`, `Knife`, `Grenade` or `Other` (C4, Healthshot) |
| `flags` | `Uint8Array` | `ShotFlags.Silenced` |

GOTV networks `weapon_fire` once per trigger pull (not per shotgun pellet),
for knife swings and grenade throws too; filter on `kind` for tracers.

`demo.hits`:

| Column | Type | |
|---|---|---|
| `tick` | `Int32Array` | frame tick of the event |
| `attacker` | `Uint16Array` | index into `demo.players`, or `NO_PLAYER` (world damage) |
| `victim` | `Uint16Array` | index into `demo.players` |
| `weapon` | `Uint16Array` | index into `hits.weapons`, as `player_hurt` names it (`"ak47"`, `"m4a1"` for both M4s, `"inferno"`, `"hegrenade"`) |
| `damage` | `Uint16Array` | health damage (`dmg_health`) |
| `armorDamage` | `Uint8Array` | `dmg_armor` |
| `hitGroup` | `Uint8Array` | `HitGroup` (1 head, 2 chest, 3 stomach, ...) |
| `health`, `armor` | `Uint8Array` | victim's health and armor after the hit |
| `attackerX`, `attackerY`, `attackerZ` | `Float32Array` | attacker's origin; `NaN` without an attacker |
| `victimX`, `victimY`, `victimZ` | `Float32Array` | victim's origin |

On real demos 99.9 % or more of gun hits share their tick with a shot by the
same attacker, so a replay can draw the tracer from the shot to the hit:

```typescript
import { NO_PLAYER, ShotKind, parseDemo } from "counter-strike-demo-parser";

const { shots, hits, players } = await parseDemo(bytes);

for (let i = 0; i < shots.length; i++) {
  if (shots.kind[i] !== ShotKind.Bullet) continue;
  drawMuzzleFlash(shots.tick[i], shots.x[i], shots.y[i], shots.yaw[i], shots.weapons[shots.weapon[i]]);
}
for (let i = 0; i < hits.length; i++) {
  const by = hits.attacker[i] === NO_PLAYER ? "world" : players[hits.attacker[i]].name;
  drawHitSpark(hits.tick[i], hits.victimX[i], hits.victimY[i], hits.damage[i], by);
}
```

With `includeRawEvents`, every `DecodedGameEvent` in `demo.events` carries
the frame `tick` it was decoded at (ticks never decrease), so raw events such
as `round_announce_match_start` or `begin_new_match` can be placed in time.

### Voice

GOTV demos record players' voice when the server relays it (`tv_relayvoice
1`, the default). With `collectVoice: true`, `demo.voice` keeps every nonempty
`CSVCMsg_VoiceData` message: one row per message in wire order, plus all
payloads concatenated in `voice.data`, still encoded. A talkative
one-hour match holds 3–6 MB of payload; the default parse is unaffected and
collecting costs up to about 3 % of parse time. `voiceBuffers()` returns the
transfer list; `voiceFrame(voice, i)` is row `i`'s payload (a view, no copy).

| Field | Type | |
|---|---|---|
| `codec`, `quality`, `version` | `string`, `number`, `number` | from the server's `svc_VoiceInit`: `"vaudio_celt"`, 5, 3 on CS:GO |
| `sampleRate`, `frameSamples`, `frameBytes` | `number` | codec geometry: 22050, 512, 64 for `vaudio_celt` (0 for codecs it does not know) |
| `tick` | `Int32Array` | frame tick the message arrived at |
| `player` | `Uint16Array` | speaker, index into `demo.players`, or `NO_PLAYER` |
| `format` | `Uint8Array` | `VoiceFormat.Engine` (1, every CS:GO demo seen) or `VoiceFormat.Steam` (0) |
| `flags` | `Uint8Array` | `VoiceFlags.Proximity`, `VoiceFlags.Caster` |
| `sectionNumber` | `Uint32Array` | the speaker's talk burst; +1 each time they press push-to-talk |
| `sequenceBytes` | `Int32Array` | bytes the speaker sent in this section, including this message |
| `sampleOffset` | `Uint32Array` | the speaker's sample clock at the start of this payload, modulo 2³² (zero if absent) |
| `offset`, `size` | `Uint32Array` | where the payload sits in `data` |
| `data` | `Uint8Array` | every payload, concatenated |

The speaker comes from the message's client slot when that slot's userinfo
has the message's SteamID, and from the SteamID otherwise, so a player who
reconnects keeps one roster index. Enabling `collectVoice` can add players
who only spoke (spectators) to `demo.players`.

**Codec facts** (checked on seven 128-tick GOTV demos from a community
server, 324,556 messages, about 399,000 frames; see the sources below):

- `svc_VoiceInit` announces `codec "vaudio_celt"`, quality 5, version 3, and
  every voice message has `format` 1 (`VOICEDATA_FORMAT_ENGINE`).
- An engine-format payload contains 1–5 consecutive 64-byte CELT frames
  without a separate packet header. Most messages (73–92 %) hold one frame.
- Each frame represents 512 mono samples at 22050 Hz (23.2 ms). The built-in
  decoder calls `celt_decode_float` and returns a `Float32Array`. The two
  reference decoders below use the 16-bit `celt_decode` API with the same
  custom mode, `celt_mode_create(22050, 512)` and
  `celt_decoder_create_custom(mode, 1)`.
- `sampleOffset` normally advances by 512 per frame and runs across talk
  bursts. Within a burst, a jump larger than the preceding packet's duration
  indicates lost audio. `sequenceBytes` also advances past missing packets.
- `proximity` and `caster` were 0 and `audible_mask` 3 on every message.

Sources: [akiver/csgo-voice-extractor](https://github.com/akiver/csgo-voice-extractor)
(`csgo/extractor.go`: `SampleRate = 22050`, `PacketSize = 64`, `FrameSize =
512`, and its check for `vaudio_celt` quality 5 version 3; `csgo/decoder.c`:
the CELT calls above, 64 bytes at a time from the start of the payload) and
[ericek111's vaudio_celt decoder gist](https://gist.github.com/ericek111/abe5829f6e52e4b25b3b97a0efd0b22b)
(same mode, 64-byte steps, CELT 0.11.1 headers). `demoinfocs-golang` passes
`CSVCMsg_VoiceData` through without decoding it.

For replay, schedule each speech at the arrival tick of its first packet.
Here `schedule` and `markSpeaking` are application callbacks.

```typescript
import { createVoiceDecoder, parseDemo, voiceSpeeches } from "counter-strike-demo-parser";

const demo = await parseDemo(bytes, { collectVoice: true });
const voice = demo.voice!;
const decoder = await createVoiceDecoder();

for (const speech of voiceSpeeches(voice)) {
  const { name } = demo.players[speech.player];
  const startSeconds = speech.tick / demo.tickRate;
  const samples = decoder.decodeSpeech(voice, speech); // mono Float32Array at voice.sampleRate
  schedule(name, startSeconds, samples);
  markSpeaking(name, startSeconds, speech.sampleCount / voice.sampleRate);
}
```

`voiceSpeeches(voice)` returns `{ player, tick, sampleCount, rows }` entries
in start order. It skips unknown speakers, non-engine packets and incomplete
payloads. Empty input returns `[]`. Nonempty input requires `vaudio_celt`
with the frame geometry above.

Each new section starts a speech. The speaker's sample clock can wrap
through zero. When consecutive clock values are both zero, the decoder
uses the section's cumulative byte counts if available. It trims matching
whole-frame repeats up to a second late. A clock reset, ambiguous overlap or
gap over one second starts a new speech. Gaps up to one second become silence.
The decoder resets after a gap or a frame it rejects. Corruption that CELT
cannot detect may still produce sound.

Decode only the speeches needed for playback. Each decoded frame takes
2048 bytes, plus four bytes per missing sample. `voiceSpeeches` splits
long speeches at packet boundaries to keep each result within 64 MiB.
It skips packets too large to fit on their own and throws `RangeError`
if overlapping packets leave no safe split. Clamp samples to [-1, 1]
before converting to 16-bit PCM.

For streaming, copy and concatenate consecutive `voiceData.data` payloads
from one speaker and section, then call `decoder.decode(frames)` once for
that stretch. Every call starts with fresh state. Raw bytes carry no timing
information, so handle gaps separately. Partial frames and raw inputs over
2 MiB throw `RangeError`.

The bundle embeds CELT 0.11.3 as WebAssembly. There is no separate file
to serve. A restrictive `script-src` policy may need `'wasm-unsafe-eval'`.
ESM bundlers can remove the decoder when unused. CommonJS can retain it.
Include the [decoder notices](./voice-decoder/COPYING) when redistributing it.

### Grenades

GOTV demos do not network the `grenade_thrown` game event (0 occurrences on
every real demo tested), so `demo.grenades` is derived from the grenade
projectile entities instead: one throw per projectile, with the thrower (from
`m_hThrower`), the throw tick, the thrower's position and the projectile's
spawn point. Types come from the projectile class, `m_bIsIncGrenade`
(molotov vs incendiary) and the projectile model (flash vs HE), and are
confirmed by the matching `*_detonate` event. The streaming
`grenade_thrown` event still fires on demos that do carry it.

### Streaming: `DemoParser`

For per-tick control. Event payloads carry live `Player` overlays: read
them inside the handler (or call `player.snapshot()`), don't keep them.

```typescript
import { DemoParser } from "counter-strike-demo-parser";

const parser = DemoParser.fromFile("match.dem"); // Node; anywhere: new DemoParser(bytes)

parser.on("player_death", (e) => {
  console.log(`${e.attacker?.name ?? "world"} -> ${e.victim.name}`);
});
parser.on("frameEnd", (tick) => {
  // every entity update and game event of this tick has been applied
});

parser.parseAll(); // or: await parser.parseAllAsync({ onProgress, signal })
```

`parser.cancel()` stops a running parse after the current frame. To parse a
demo while it downloads, without holding all of it in memory, or to follow a
live GOTV broadcast, create the parser without input:

```typescript
import { DemoParser } from "counter-strike-demo-parser";

const response = await fetch("https://example.com/match.dem");
await new DemoParser().parseStream(response.body!); // or any AsyncIterable<Uint8Array>

await new DemoParser().parseBroadcast("https://example.com/gotv/token"); // as for `playcast`
```

`parseBroadcast` ends with the broadcast, or when no new fragment appeared for
`timeoutMs` (default 60 000).

Chat in official matchmaking demos is encrypted. The key is in the
`match730_*.dem.info` file next to the demo; set it before parsing:

```typescript
import { readFileSync } from "node:fs";
import { DemoParser, extractPublicEncryptionKey } from "counter-strike-demo-parser";

const parser = DemoParser.fromFile("match730_1.dem");
parser.setEncryptionKey(extractPublicEncryptionKey(readFileSync("match730_1.dem.info")));
```

`parser.on(name, ...)` is fully type-inferred via the three-tier
`ParserEventMap`: enriched events resolve to typed payloads (`PlayerDeathEvent`,
`BombPlantedEvent`, etc.); raw game events fall back to the catch-all
`gameEvent` channel.

The streaming `voiceInit` event reports the codec and `voiceData` fires once
per voice message with the speaker (`client`, `xuid`, `player`), the
sequence fields above and the payload (a view into the parser's buffer:
copy it to keep it).

These events have no equivalent among the game events:

| Event | Payload |
|---|---|
| `parseStart` | The demo header, before anything else. |
| `parseEnd` | `{ incomplete, cancelled, error }`. `incomplete`: the demo stops without its end marker. |
| `dataTablesReady` | `{ serverClasses }`: the schema is known, no entity exists yet. |
| `tickStart` | The tick, before its first frame. |
| `tickEnd` | The tick. Once per tick, after everything in it was applied. |
| `itemPurchased` | `{ tick, player, item, itemDefIndex }`: one per item bought, with names like `ak47`, `vesthelm` or `defuser`. Read from networked counters, because GOTV demos lack the `item_purchase` game event; demos recorded by a player have it, and use it. |
| `entityPropsChanged` | `{ tick, entity, changes }`: every changed property with its old and new value. Not for new entities: those have `entityCreated`. |
| `molotovDetonated` | A molotov or incendiary grenade broke. Derived from its sound, because GOTV demos lack `molotov_detonate`. |
| `tempEntity` | `{ tick, entity }`: fired bullets (`CTEFireBullets`), blood and impacts (`CTEEffectDispatch`), decals and other one-shot effects. |
| `sound` | `{ tick, file, scriptHash, entityId, position, volume, pitch, soundLevel, channel, flags }`. Test `flags` with `SoundFlags`: a set flag stops or changes a playing sound. |
| `conVarChanged` | `{ tick, name, value, oldValue }`. The current values are in `parser.conVars`. |
| `serverTick` | `{ tick, serverTick }`: the server's own clock next to the demo's. |
| `userMessage` | `{ tick, id, name, message, data }`: every user message, decoded; narrow `message` by `name`. `data` is a view into the parser's buffer. |
| `netMessage` | `{ tick, name, message }`: every network message, decoded, e.g. `svc_FixAngle`. |
| `userCommand` | Mouse and keyboard of the recording player, decoded in `command`. |
| `baselineUpdated` | `{ serverClass, values }`: what new entities of a class start with. |

Temporary entities and sounds are decoded only when something listens for
them.

#### Players, weapons and raw properties

Besides position, view angle, health, armor and money, a `Player` has
`velocity`, `placeName`, `flags`, `isOnGround`, `isDucking`, `duckAmount`,
`viewOffsetZ`, `isScoped`, `isSpotted`, `isDefusing`, `flashDuration`,
`equipmentValue`, `userId`, `isBot`, `activeWeapon` and `weapons`; the
scoreboard (`kills`, `deaths`, `assists`, `score`, `mvps`, `ping`, `clanTag`)
and `matchStats` of every round; `spotters`, `spottedPlayers`,
`isFriendly(other)`, `isInBombZone`, `isInBuyZone`, `hasC4`,
`cashSpentThisRound`, `crosshairInfo` and more. A value the
demo does not network is `undefined`. `weapon.name` is the name game events
use, without `weapon_` (every knife is `knife`; `itemDefIndex` tells them
apart).

Anything without a getter is available by SendTable and property name:

```typescript
import { DemoParser } from "counter-strike-demo-parser";

const parser = DemoParser.fromFile("match.dem");

parser.on("tickEnd", () => {
  for (const player of parser.players) {
    const bodyYaw = player.entity.get("DT_CSPlayer", "m_flLowerBodyYawTarget");
    // Tables that a class embeds several times are numbered from 0.
    const layer3 = player.entity.get("DT_Animationlayer", "m_flWeight", 3);
  }
});
parser.on("tempEntity", ({ entity }) => {
  if (entity.className !== "CTEFireBullets") return;
  const origin = entity.get("DT_TEFireBullets", "m_vecOrigin");
});
parser.on("gameEvent", ({ name, data }) => {
  if (name === "player_jump") console.log(parser.playerByUserId(Number(data.userid))?.name);
});

parser.parseAll();
console.log(parser.tickRate, parser.conVars.get("mp_maxrounds"));
```

`parser.entityByHandle(handle)` follows networked handles such as
`m_hOwnerEntity`; `entityOwner()`, `entityMoveParent()`, `entityModel()` and
`projectileType()` read the usual ones. `parser.resolveGameEvent(event)` gives
the players, entity, item and finish that a raw game event names by id.
`playerBySlot()`, `playerByAccountId()` and `playerBySteamId64()` find players.
`itemInfo(itemDefIndex)` and `paintKit(index)` have the names shown in the game.

Standalone streaming helpers: `DamageMatrix`, `EconomyTracker` and
`GrenadeTrajectoryTracker`. Attach one to a parser before `parseAll()`.
Per-round indices of `DamageMatrix` and `EconomyTracker` match
`DemoResult.rounds`.

### Rounds and restarts

A round opens on `round_start` or `begin_new_match` and ends on `round_end`.
A `round_end` is never dropped, even when its round started before the
recording (GOTV demos recorded from the live round often lack round 1's
`round_start`); only warmup and the "Game Commencing" pseudo round end are
skipped. GOTV recordings can lack a `round_end`, or a whole stretch of a match:
such a round is closed when the engine's round count moves on, with
`endReason: undefined` and the winner read off the scoreboard (`undefined` if
it doesn't tell). When `begin_new_match` restarts the match (for example
`mp_restartgame` after a first round), the engine resets the scoreboard;
rounds played before it stay in `rounds` with `voided: true` and don't count
toward `score`. Deciding which restart starts "the" match is up to you.

## Status

`v0.7.0`. Validated on the 5v5 `de_nuke` fixture and on 128-tick GOTV demos
of community-server matches with up to 21 players, and bit-identical to
`demoinfocs-golang` on the kill stream of the fixture. The public API may still change before `1.0`; see the
[changelog](./CHANGELOG.md) for breaking changes.

CS2 (Source 2) demo format is not supported — CS:GO / Source 1 only.

## Performance

Apple M5, Node 22. `npm run bench` (80 MB `de_nuke` fixture, `--expose-gc`):

| Metric | Value |
|---|---|
| Parse duration | 666 ms mean |
| Throughput | ~120 MB/s |
| Peak RSS | 233 MB |

156 MB 128-tick `de_dust2` demo:

| | Node 22 | Chrome (Web Worker) |
|---|---|---|
| Parse | 1.2 s | 1.3 s |
| Peak RSS, positions every 8 ticks | 448 MB | 733 MB (whole renderer: page + worker) |

## Native addon (optional)

The repo ships an opt-in N-API native addon scaffold under `native/`. It is
**not** built or required by the default install path. Voice decoding also
works without this addon.

To build the native addon locally:

```bash
npm install
npm run build:native
```

The addon is a toolchain-validation spike (Node build only) — real acceleration
via a batched native pipeline is on the roadmap, not in this release. Most
consumers should ignore the native path; pure TypeScript delivers the
throughput numbers above.

## Contributing / development

**Prerequisites:** Node.js >= 22 and [Git LFS](https://git-lfs.com). The
integration and golden suites parse `test/fixtures/de_nuke.dem`, an ~80 MB demo
tracked via Git LFS. Without it, those suites **skip** automatically (the unit
suite, typecheck, lint, and build all work without it) — but to run the full
suite you must pull the fixture:

```bash
git lfs install           # one-time, enables LFS for your git
git clone https://github.com/yarikleto/counter-strike-demo-parser.git
cd counter-strike-demo-parser
git lfs pull              # fetch test/fixtures/de_nuke.dem (skip and the
                         # integration/golden suites simply report as skipped)
npm install

npm run typecheck          # tsc: src, tests/scripts/examples, browser graph (no Node types)
npm run lint               # eslint + prettier check
npm run test               # full unit + integration suite
npm run build              # tsup -> dist/ (Node + browser builds, CJS + ESM + types)
npm run test:dist          # build, then load and run every published entry point
npm run test:browser       # build, then parse a demo in a Web Worker in Chrome
npm run bench              # benchmark harness, JSON output to bench/
DEMOFILE_DEMOS=<dir> npm run test:integration  # also compare with demofile on every .dem in <dir>
npm run goldens:update     # regenerate test/golden/*.json snapshots
npm run cross-validate     # diff against demoinfocs-golang (Go required)
npm run validate:corpus -- <dir>  # sanity report for every .dem / .dem.gz in <dir>
```

Please open an issue before starting work on anything substantial so we can
discuss the approach.

## License

The parser is [MIT-licensed](./LICENSE). The embedded CELT decoder
includes [BSD-licensed code and its redistribution notices](./voice-decoder/COPYING).
