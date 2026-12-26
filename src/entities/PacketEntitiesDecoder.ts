/**
 * PacketEntitiesDecoder — decodes a `CSVCMsg_PacketEntities` bit-stream into
 * a stream of entity create / update / delete events against an `EntityList`.
 *
 * Reference: `markus-wa/demoinfocs-golang/pkg/demoinfocs/datatables.go::handlePacketEntities`
 * and `pkg/demoinfocs/sendtables/entity.go::ApplyUpdate`. The architect's brief
 * (`.claude/decisions/TASK-026-impl-brief.md`, Section 4) is the canonical
 * description of this layer.
 *
 * Wire structure (per `entity_data` payload):
 *   entityIndex = -1
 *   for i in 0..updated_entries:
 *     delta = readUBitInt()
 *     entityIndex += delta + 1
 *     opFlag = readBits(2)   // bit 0 = leave-PVS, bit 1 = enter-PVS
 *     - 0b00 (preserve): existing entity update; read changed-prop list and decode.
 *     - 0b01 (leave-PVS): mark dormant; storage preserved, no event in M2.
 *     - 0b10 (enter-PVS): new or returning entity; read classId + serial; apply baseline; read changed-prop list.
 *     - 0b11 (leave + delete): free the slot; emit entityDeleted before bumping the version.
 *   Delta messages end with a UBitInt count and UBitInt deletion deltas from -1.
 *
 * Pure function over its dependencies. State lives entirely in the
 * `EntityList` and the per-class `EntityStore`s; this module owns no fields.
 */
import { BitReader } from "../reader/BitReader.js";
/**
 * Source's `ReadUBitInt` from `bitbuf.cpp` — distinct from `readUBitVar`.
 *
 * Reads 6 bits where bits[4:5] form the selector and bits[0:3] are data:
 *   - selector 0      → 4-bit value
 *   - selector 1 (16) → 4 + 4 more bits = 8-bit value
 *   - selector 2 (32) → 4 + 8 more bits = 12-bit value
 *   - selector 3 (48) → 4 + 28 more bits = up to 32-bit value
 *
 * Used for the per-entity index delta in PacketEntities.
 *
 * Reference: `markus-wa/demoinfocs-golang/pkg/bitread/bitread.go::ReadUBitInt`.
 */
function readUBitInt(reader: BitReader): number {
  const ret = reader.readBits(6);
  const tag = ret & 0x30;
  const low = ret & 0x0f;
  switch (tag) {
    case 0x10:
      return (low | (reader.readBits(4) << 4)) >>> 0;
    case 0x20:
      return (low | (reader.readBits(8) << 4)) >>> 0;
    case 0x30:
      return (low | (reader.readBits(28) << 4)) >>> 0;
    default:
      return ret;
  }
}
import type { CSVCMsg_PacketEntities } from "../proto/index.js";
import type { ServerClassRegistry } from "../datatables/ServerClassRegistry.js";
import type { StringTableManager } from "../stringtables/StringTableManager.js";
import type { FlattenedSendProp } from "../datatables/ServerClass.js";
import type { PropertyValue } from "../properties/Property.js";
import { decodeProp } from "../properties/decodeProp.js";
import type { EntityList } from "./EntityList.js";
import type { Entity } from "./Entity.js";
import { getOrDecodeBaseline, applyBaseline } from "./InstanceBaseline.js";

/**
 * Read the next `flatPropIndex` from the entity's changed-prop bit stream,
 * or `-1` for end-of-list.
 *
 * Wire format per `markus-wa/demoinfocs-golang/pkg/demoinfocs/sendtables/entity.go::readFieldIndex`:
 *
 *   if newWay && readBit():
 *     return lastIndex + 1                    // sequential "+1" fast path
 *
 *   if newWay && readBit():
 *     ret = readBits(3)                       // small-delta, 0..7
 *   else:
 *     ret = readBits(7)
 *     switch (ret & 0x60):                    // bits 5..6 are tag
 *       case 0x20: ret = (ret & 0x1F) | (readBits(2) << 5)
 *       case 0x40: ret = (ret & 0x1F) | (readBits(4) << 5)
 *       case 0x60: ret = (ret & 0x1F) | (readBits(7) << 5)
 *
 *   if ret == 0xFFF: return -1                // terminator
 *   return lastIndex + 1 + ret
 *
 * `newWay` is a one-bit flag read once per entity, BEFORE the field-index
 * loop. Modern CSGO demos always set it; older demos may not.
 */
function readFieldIndex(reader: BitReader, lastIndex: number, newWay: boolean): number {
  if (newWay && reader.readBit() === 1) {
    return lastIndex + 1;
  }
  let ret: number;
  if (newWay && reader.readBit() === 1) {
    ret = reader.readBits(3);
  } else {
    ret = reader.readBits(7);
    const tag = ret & 0x60;
    if (tag === 0x20) {
      ret = (ret & 0x1f) | (reader.readBits(2) << 5);
    } else if (tag === 0x40) {
      ret = (ret & 0x1f) | (reader.readBits(4) << 5);
    } else if (tag === 0x60) {
      ret = (ret & 0x1f) | (reader.readBits(7) << 5);
    }
  }
  if (ret === 0xfff) return -1;
  return lastIndex + 1 + ret;
}

/**
 * Shared core: read a `newWay` flag + changed-prop index list (terminated by
 * `0xFFF`), then decode each prop value in wire order, dispatching each
 * `(propIdx, value)` to `writeProp`. Pure on its inputs other than `reader`
 * (which advances) and `writeProp` (which sinks the values).
 *
 * Used by BOTH live `PacketEntities` updates (sink writes to `EntityStore`)
 * AND `instancebaseline` baseline decode (sink appends to a baseline cache).
 *
 * Per `markus-wa/demoinfocs-golang/pkg/demoinfocs/sendtables/entity.go::ApplyUpdate`,
 * which `initializeBaseline` calls verbatim against the baseline-bytes
 * BitReader. The two formats are identical — the baseline blob is just
 * "an ApplyUpdate against an entity with all-zero props".
 *
 * The two phases (collect indices, then decode values) are sequential on the
 * bit stream — NOT interleaved. The server writes the entire field-index
 * list (with its `0xFFF` terminator) and then writes the prop values
 * back-to-back. Interleaving desynchronises the bit cursor on the very first
 * prop and corrupts everything downstream.
 */
export function readChangedFieldIndicesAndDecode(
  reader: BitReader,
  flattenedProps: readonly FlattenedSendProp[],
  className: string,
  writeProp: (propIdx: number, value: PropertyValue) => void,
): readonly number[] {
  const total = flattenedProps.length;
  const newWay = reader.readBit() === 1;

  // Phase 1: collect all changed-prop indices.
  const indices: number[] = [];
  let lastIndex = -1;
  while (true) {
    lastIndex = readFieldIndex(reader, lastIndex, newWay);
    if (lastIndex === -1) break;
    if (lastIndex < 0 || lastIndex >= total) {
      throw new RangeError(
        `readChangedFieldIndicesAndDecode: decoded prop index ${lastIndex} is out of ` +
          `range [0, ${total}) for ${className} — likely wire-format divergence ` +
          `(TASK-021a) or flatten miscount.`,
      );
    }
    indices.push(lastIndex);
  }

  // Phase 2: decode prop values in the same order.
  for (const idx of indices) {
    const value = decodeProp(reader, flattenedProps[idx]!);
    writeProp(idx, value);
  }
  return indices;
}

/**
 * Read one entity's changed-prop list AND decode each prop value into
 * `entity`'s storage. Returns the changed flat-prop indices.
 *
 * Thin adapter over `readChangedFieldIndicesAndDecode`.
 */
function readAndApplyChangedProps(
  reader: BitReader,
  entity: Entity,
  oldValues: OldValues | undefined,
): readonly number[] {
  return readChangedFieldIndicesAndDecode(
    reader,
    entity.serverClass.flattenedProps,
    entity.serverClass.className,
    (idx, value) => {
      recordOldValue(entity, idx, oldValues);
      entity.store.write(entity.storageSlot, idx, value);
    },
  );
}

type OldValues = Map<number, PropertyValue | undefined>;

function recordOldValue(entity: Entity, idx: number, oldValues: OldValues | undefined): void {
  // The first write wins: a baseline write is followed by the delta's own.
  if (oldValues !== undefined && !oldValues.has(idx)) {
    oldValues.set(idx, entity.store.read(entity.storageSlot, idx));
  }
}

/**
 * Bits used to encode a class ID. Source uses `ceil(log2(numClasses))`, with a
 * floor of 1 for the (degenerate) one-class case.
 */
export function classIdBitsFor(serverClasses: ServerClassRegistry): number {
  return Math.max(1, Math.ceil(Math.log2(Math.max(2, serverClasses.size))));
}

/**
 * Listener triple invoked synchronously by `decodePacketEntities`. The
 * decoder is otherwise side-effect-free; emission is the only observable.
 */
export interface PacketEntitiesEmit {
  onCreate: (entity: Entity) => void;
  onUpdate: (entity: Entity, changed: readonly number[]) => void;
  onDelete: (entity: Entity) => void;
  onChange?: (entity: Entity, oldValues: ReadonlyMap<number, PropertyValue | undefined>) => void;
}

interface EntityBaseline {
  readonly classId: number;
  readonly values: ReadonlyMap<number, PropertyValue>;
}

/**
 * The two sets of per-entity baselines of a connection. While the client
 * reads against one set, the server fills the other (`update_baseline`), then
 * they swap. They matter in recordings where entities leave and re-enter the
 * PVS, that is, those made by a player.
 */
export class EntityBaselines {
  private readonly sets: readonly [Map<number, EntityBaseline>, Map<number, EntityBaseline>] = [
    new Map(),
    new Map(),
  ];

  get(set: number, entityId: number, classId: number): EntityBaseline | undefined {
    const baseline = this.sets[set === 1 ? 1 : 0].get(entityId);
    return baseline?.classId === classId ? baseline : undefined;
  }

  updateOther(set: number, entity: Entity): void {
    this.sets[set === 1 ? 0 : 1].set(entity.id, {
      classId: entity.serverClass.classId,
      values: new Map(entity.entries()),
    });
  }

  clear(): void {
    for (const set of this.sets) set.clear();
  }
}

function deleteEntity(entityList: EntityList, entityId: number, emit: PacketEntitiesEmit): void {
  const existing = entityList.get(entityId);
  if (existing === undefined) return;
  // Listeners can read final values until delete bumps the slot version.
  emit.onDelete(existing);
  entityList.delete(entityId);
}

/**
 * Decode one `CSVCMsg_PacketEntities` message, mutating the `entityList` and
 * the per-class `EntityStore`s, and emitting `onCreate` / `onUpdate` /
 * `onDelete` for each affected entity in wire order.
 */
export function decodePacketEntities(
  msg: CSVCMsg_PacketEntities,
  entityList: EntityList,
  serverClassRegistry: ServerClassRegistry,
  stringTables: StringTableManager,
  emit: PacketEntitiesEmit,
  baselines: EntityBaselines = new EntityBaselines(),
): void {
  const data = msg.entityData ?? new Uint8Array();
  if (data.length === 0) return;
  const reader = new BitReader(data);
  const updatedEntries = msg.updatedEntries ?? 0;
  const isDelta = msg.isDelta ?? false;
  const baselineSet = msg.baseline ?? 0;
  // A full update lists every entity that exists; the others are gone.
  const mentioned = isDelta ? undefined : new Set<number>();
  if (!isDelta) baselines.clear();

  const classIdBits = classIdBitsFor(serverClassRegistry);

  let prevEntityIndex = -1;

  for (let i = 0; i < updatedEntries; i++) {
    const indexDelta = readUBitInt(reader);
    const entityId = prevEntityIndex + 1 + indexDelta;
    prevEntityIndex = entityId;
    mentioned?.add(entityId);

    // 2-bit op flag, read as two single bits in wire order.
    const isLeaving = reader.readBit() === 1;
    if (isLeaving) {
      const isDelete = reader.readBit() === 1;
      if (isDelete) {
        deleteEntity(entityList, entityId, emit);
      } else {
        entityList.leavePVS(entityId);
      }
      continue;
    }

    const isEntering = reader.readBit() === 1;
    if (isEntering) {
      const classId = reader.readBits(classIdBits);
      const serialNumber = reader.readBits(10);

      const serverClass = serverClassRegistry.byId(classId);
      if (serverClass === undefined) {
        throw new Error(`decodePacketEntities: unknown classId ${classId} at entityId ${entityId}`);
      }

      // Same serial and class: the entity we know came back into the PVS (or
      // is repeated by a full update). Anything else took over its slot, and
      // the server does not announce the deletion of the previous one.
      let entity = entityList.get(entityId);
      const returning =
        entity !== undefined &&
        entity.serialNumber === serialNumber &&
        entity.serverClass.classId === serverClass.classId;
      if (entity === undefined || !returning) {
        deleteEntity(entityList, entityId, emit);
        entity = entityList.create(entityId, serverClass, serialNumber);
      } else {
        entity.state = "active";
      }
      const target = entity;
      const oldValues: OldValues | undefined =
        returning && emit.onChange !== undefined ? new Map() : undefined;
      const changed: number[] = [];
      const writeBaselineProp = (propIdx: number, value: PropertyValue): void => {
        recordOldValue(target, propIdx, oldValues);
        target.store.write(target.storageSlot, propIdx, value);
        if (returning) changed.push(propIdx);
      };

      // The server encoded the new state against the entity's own baseline if
      // it has one, and against its class's instance baseline otherwise. The
      // latter may legitimately be missing (its string-table entry can arrive
      // after the first entity); decode failures propagate.
      const own = isDelta ? baselines.get(baselineSet, entityId, classId) : undefined;
      if (own !== undefined) {
        for (const [propIdx, value] of own.values) writeBaselineProp(propIdx, value);
      } else {
        const baseline = getOrDecodeBaseline(serverClass, stringTables);
        if (baseline !== undefined) applyBaseline(baseline, writeBaselineProp);
      }

      const written = readAndApplyChangedProps(reader, target, oldValues);
      if (msg.updateBaseline === true) baselines.updateOther(baselineSet, target);
      if (oldValues !== undefined) emit.onChange?.(target, oldValues);
      if (returning) {
        const all = new Set([...changed, ...written]);
        emit.onUpdate(
          target,
          [...all].sort((a, b) => a - b),
        );
      } else {
        emit.onCreate(target);
      }
      continue;
    }

    // PVS_PRESERVE: standard update — existing entity, just read changed props.
    const entity = entityList.get(entityId);
    if (entity === undefined) {
      throw new Error(`decodePacketEntities: update for unknown entity ${entityId}`);
    }
    const oldValues: OldValues | undefined = emit.onChange === undefined ? undefined : new Map();
    const changed = readAndApplyChangedProps(reader, entity, oldValues);
    if (oldValues !== undefined) emit.onChange?.(entity, oldValues);
    emit.onUpdate(entity, changed);
  }

  if (mentioned !== undefined) {
    for (const [entityId] of [...entityList.entries()]) {
      if (!mentioned.has(entityId)) deleteEntity(entityList, entityId, emit);
    }
    return;
  }

  const deleteCount = readUBitInt(reader);
  let entityId = -1;
  for (let i = 0; i < deleteCount; i++) {
    // Explicit deletions use the exact distance, without the update stream's +1.
    entityId += readUBitInt(reader);
    deleteEntity(entityList, entityId, emit);
  }
}
