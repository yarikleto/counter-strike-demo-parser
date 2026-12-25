/**
 * Temporary entities (`CSVCMsg_TempEntities`): one-shot effects the server
 * announces without creating a real entity — fired bullets
 * (`CTEFireBullets`), blood and impacts (`CTEEffectDispatch`), decals
 * (`CTEWorldDecal`, `CTEDecal`), and so on.
 *
 * Wire structure of `entity_data`, per entry:
 *   hasDelay (1 bit), then delay (8-bit signed, 1/100 s) if set
 *   isNewClass (1 bit)
 *     1: classId + 1, then changed props against nothing
 *     0: changed props against the previous entry of this message
 * Props use the same encoding as PacketEntities updates.
 */
import { BitReader } from "../reader/BitReader.js";
import type { ServerClass } from "../datatables/ServerClass.js";
import type { ServerClassRegistry } from "../datatables/ServerClassRegistry.js";
import type { PropertyValue } from "../properties/Property.js";
import type { CSVCMsg_TempEntities } from "../proto/index.js";
import { hasTable, propIndex } from "./propIndex.js";
import { classIdBitsFor, readChangedFieldIndicesAndDecode } from "./PacketEntitiesDecoder.js";

/** One temporary entity. Holds its own values, so it is safe to keep. */
export class TempEntity {
  readonly serverClass: ServerClass;
  /** Seconds the client waits before showing the effect; usually 0. */
  readonly delay: number;
  private readonly values: ReadonlyMap<number, PropertyValue>;

  constructor(serverClass: ServerClass, delay: number, values: ReadonlyMap<number, PropertyValue>) {
    this.serverClass = serverClass;
    this.delay = delay;
    this.values = values;
  }

  /** C++ class name, e.g. `CTEFireBullets`. */
  get className(): string {
    return this.serverClass.className;
  }

  /**
   * Read by SendTable and prop name, e.g.
   * `get("DT_TEFireBullets", "m_iPlayer")`. The server omits props that are
   * zero, so `undefined` normally means zero.
   */
  get(table: string, name: string, tableIndex = 0): PropertyValue | undefined {
    return this.values.get(propIndex(this.serverClass, table, name, tableIndex));
  }

  /** Whether the entity's class includes the given SendTable. */
  hasTable(table: string): boolean {
    return hasTable(this.serverClass, table);
  }

  /** Iterate (flat-prop index, value) over the props that were sent. */
  entries(): IterableIterator<[number, PropertyValue]> {
    return this.values.entries();
  }
}

/** Decode one message, calling `emit` per temporary entity in wire order. */
export function decodeTempEntities(
  msg: CSVCMsg_TempEntities,
  serverClasses: ServerClassRegistry,
  emit: (entity: TempEntity) => void,
): void {
  const data = msg.entityData;
  if (data === undefined || data.length === 0) return;
  const reader = new BitReader(data);
  const classIdBits = classIdBitsFor(serverClasses);

  // Reliable temp entities are sent with a count of 0 but hold one entry.
  const count = msg.numEntries === undefined || msg.numEntries === 0 ? 1 : msg.numEntries;
  let serverClass: ServerClass | undefined;
  let values = new Map<number, PropertyValue>();

  for (let i = 0; i < count; i++) {
    const delay = reader.readBit() === 1 ? reader.readSignedBits(8) / 100 : 0;
    if (reader.readBit() === 1) {
      const classId = reader.readBits(classIdBits) - 1;
      serverClass = serverClasses.byId(classId);
      if (serverClass === undefined) {
        throw new Error(`decodeTempEntities: unknown classId ${classId}`);
      }
      values = new Map();
    } else {
      if (serverClass === undefined) {
        throw new Error("decodeTempEntities: delta without a previous temporary entity");
      }
      values = new Map(values);
    }
    const target = values;
    readChangedFieldIndicesAndDecode(
      reader,
      serverClass.flattenedProps,
      serverClass.className,
      (idx, value) => target.set(idx, value),
    );
    emit(new TempEntity(serverClass, delay, values));
  }
}
