import { describe, it, expect } from "vitest";
import { SPropFlags } from "../../../src/datatables/SPropFlags.js";
import { SendPropType } from "../../../src/datatables/SendTable.js";
import type { ServerClass } from "../../../src/datatables/ServerClass.js";
import { ServerClassRegistry } from "../../../src/datatables/ServerClassRegistry.js";
import { decodeTempEntities, type TempEntity } from "../../../src/entities/TempEntity.js";
import { CSVCMsg_TempEntities } from "../../../src/proto/index.js";

/** Four classes, so class ids take two bits; each has byte props `a`, `b`, `c`. */
const registry = new ServerClassRegistry();
["CTEBullets", "CTEBlood", "CTEDecal", "CTEOther"].forEach((className, classId) => {
  registry.register({
    classId,
    className,
    flattenedProps: ["a", "b", "c"].map((varName) => ({
      prop: {
        type: SendPropType.INT,
        varName,
        flags: SPropFlags.UNSIGNED,
        priority: 0,
        numElements: 0,
        lowValue: 0,
        highValue: 0,
        numBits: 8,
      },
      sourceTableName: "DT_TE",
      sourceTableIndex: 0,
    })),
  } as unknown as ServerClass);
});

interface Entry {
  /** Omitted: a delta against the previous entry. */
  classId?: number;
  /** In 1/100 s. */
  delay?: number;
  /** Prop index -> value, ascending. */
  props: Record<number, number>;
}

function encode(entries: Entry[]): Uint8Array {
  const bits: number[] = [];
  const write = (value: number, count: number) => {
    for (let i = 0; i < count; i++) bits.push((value >>> i) & 1);
  };
  for (const { classId, delay, props } of entries) {
    write(delay === undefined ? 0 : 1, 1);
    if (delay !== undefined) write(delay, 8);
    write(classId === undefined ? 0 : 1, 1);
    if (classId !== undefined) write(classId + 1, 2);
    write(0, 1); // the plain ("old way") index encoding
    let last = -1;
    for (const index of Object.keys(props).map(Number)) {
      write(index - last - 1, 7);
      last = index;
    }
    write(0x3fff, 14); // end of the index list
    for (const value of Object.values(props)) write(value, 8);
  }
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((bit, i) => (bytes[i >> 3]! |= bit << (i & 7)));
  return bytes;
}

function decode(entries: Entry[], numEntries = entries.length): TempEntity[] {
  const out: TempEntity[] = [];
  const msg = CSVCMsg_TempEntities.fromPartial({ numEntries, entityData: encode(entries) });
  decodeTempEntities(msg, registry, (entity) => out.push(entity));
  return out;
}

const valuesOf = (entity: TempEntity) => ["a", "b", "c"].map((name) => entity.get("DT_TE", name));

describe("decodeTempEntities", () => {
  it("decodes several entries of different classes", () => {
    const entities = decode([
      { classId: 0, props: { 0: 7, 2: 9 } },
      { classId: 2, delay: 25, props: { 1: 3 } },
    ]);
    expect(entities.map((e) => [e.className, e.delay, valuesOf(e)])).toEqual([
      ["CTEBullets", 0, [7, undefined, 9]],
      ["CTEDecal", 0.25, [undefined, 3, undefined]],
    ]);
  });

  it("inherits what a delta entry leaves out, without changing the earlier entry", () => {
    const [first, second] = decode([
      { classId: 1, props: { 0: 1, 1: 2 } },
      { props: { 1: 5, 2: 6 } },
    ]);
    expect(second!.className).toBe("CTEBlood");
    expect(valuesOf(second!)).toEqual([1, 5, 6]);
    expect(valuesOf(first!)).toEqual([1, 2, undefined]);
  });

  it("does not inherit from an entry that announced a new class", () => {
    const [, second] = decode([
      { classId: 1, props: { 0: 1 } },
      { classId: 1, props: { 1: 2 } },
    ]);
    expect(valuesOf(second!)).toEqual([undefined, 2, undefined]);
  });

  it("reads one entry when the count is zero, as in reliable messages", () => {
    expect(decode([{ classId: 0, props: { 0: 4 } }], 0).map(valuesOf)).toEqual([
      [4, undefined, undefined],
    ]);
  });

  it("does nothing for an empty message", () => {
    decodeTempEntities(CSVCMsg_TempEntities.fromPartial({}), registry, () => {
      throw new Error("nothing to emit");
    });
  });

  it("rejects a delta without a previous entry", () => {
    expect(() => decode([{ props: { 0: 1 } }])).toThrow(/delta without a previous/);
  });

  it("answers table membership and unknown props", () => {
    const [entity] = decode([{ classId: 0, props: { 0: 1 } }]);
    expect(entity!.hasTable("DT_TE")).toBe(true);
    expect(entity!.hasTable("DT_Nope")).toBe(false);
    expect(entity!.get("DT_TE", "nope")).toBeUndefined();
  });
});
