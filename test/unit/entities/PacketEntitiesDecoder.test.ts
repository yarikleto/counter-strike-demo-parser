import { describe, expect, it, vi } from "vitest";
import { SendPropType } from "../../../src/datatables/SendTable.js";
import type { ServerClass } from "../../../src/datatables/ServerClass.js";
import { ServerClassRegistry } from "../../../src/datatables/ServerClassRegistry.js";
import { EntityList } from "../../../src/entities/EntityList.js";
import { StaleEntityError } from "../../../src/entities/errors.js";
import { decodePacketEntities } from "../../../src/entities/PacketEntitiesDecoder.js";
import { StringTableManager } from "../../../src/stringtables/StringTableManager.js";

describe("decodePacketEntities explicit deletions", () => {
  it("reads deltas from -1 after the updated entries and emits before freeing each slot", () => {
    const serverClass: ServerClass = {
      classId: 0,
      className: "CTest",
      dtName: "DT_Test",
      sendTable: undefined,
      flattenedProps: [
        {
          sourceTableName: "DT_Test",
          prop: {
            type: SendPropType.INT,
            varName: "m_iHealth",
            flags: 0,
            priority: 0,
            numElements: 0,
            lowValue: 0,
            highValue: 0,
            numBits: 8,
          },
        },
      ],
      entityStore: null,
      propColumnLayout: null,
      cachedBaseline: undefined,
    };
    const entities = new EntityList();
    const first = entities.create(3, serverClass, 1);
    const second = entities.create(23, serverClass, 1);
    first.store.write(first.storageSlot, 0, 90);
    second.store.write(second.storageSlot, 0, 75);
    const deleted: unknown[] = [];

    // Leave PVS for id 3, then UBitInt count 2 and deltas 4, 20 (6, 6, 10 bits).
    const entityData = Uint8Array.of(0x43, 0x02, 0x41, 0x05);
    decodePacketEntities(
      { isDelta: true, updatedEntries: 1, entityData },
      entities,
      new ServerClassRegistry(),
      new StringTableManager(),
      {
        onCreate: vi.fn(),
        onUpdate: vi.fn(),
        onDelete: (entity) => deleted.push([entity.id, entity.state, entity.prop(0)]),
      },
    );

    expect(deleted).toEqual([
      [3, "dormant", 90],
      [23, "active", 75],
    ]);
    expect(entities.size).toBe(0);
    expect(() => first.prop(0)).toThrow(StaleEntityError);
    expect(() => second.prop(0)).toThrow(StaleEntityError);
  });

  it("does not read a deletion count after a non-delta message", () => {
    const entityData = Uint8Array.of(0x43); // Leave PVS, no trailing bits.
    decodePacketEntities(
      { isDelta: false, updatedEntries: 1, entityData },
      new EntityList(),
      new ServerClassRegistry(),
      new StringTableManager(),
      { onCreate: vi.fn(), onUpdate: vi.fn(), onDelete: vi.fn() },
    );
  });
});
