import { describe, it, expect } from "vitest";
import type { ServerClass } from "../../../src/datatables/ServerClass.js";
import { hasTable, propIndex, propsOfTable } from "../../../src/entities/propIndex.js";

const prop = (sourceTableName: string, varName: string, sourceTableIndex?: number) => ({
  prop: { varName },
  sourceTableName,
  ...(sourceTableIndex === undefined ? {} : { sourceTableIndex }),
});

const serverClass = {
  className: "CCSPlayer",
  flattenedProps: [
    prop("DT_Local", "m_vecOrigin"),
    prop("DT_NonLocal", "m_vecOrigin"),
    // Priority sorting can put a later copy first.
    prop("DT_Layer", "m_flWeight", 1),
    prop("DT_Layer", "m_flWeight"),
    prop("m_iAmmo", "000"),
    prop("m_iAmmo", "001"),
  ],
} as unknown as ServerClass;

describe("propIndex", () => {
  it("tells props with the same name apart by table", () => {
    expect(propIndex(serverClass, "DT_Local", "m_vecOrigin")).toBe(0);
    expect(propIndex(serverClass, "DT_NonLocal", "m_vecOrigin")).toBe(1);
  });

  it("finds a copy of a repeated table by its number, not its position", () => {
    expect(propIndex(serverClass, "DT_Layer", "m_flWeight", 0)).toBe(3);
    expect(propIndex(serverClass, "DT_Layer", "m_flWeight", 1)).toBe(2);
  });

  it("returns -1 for an unknown table, prop or copy", () => {
    expect(propIndex(serverClass, "DT_Nope", "m_vecOrigin")).toBe(-1);
    expect(propIndex(serverClass, "DT_Local", "m_nope")).toBe(-1);
    expect(propIndex(serverClass, "DT_Layer", "m_flWeight", 2)).toBe(-1);
  });

  it("lists the props of a table and whether the class has it", () => {
    expect(propsOfTable(serverClass, "m_iAmmo")).toEqual([
      ["000", 4],
      ["001", 5],
    ]);
    expect(propsOfTable(serverClass, "DT_Nope")).toEqual([]);
    expect(hasTable(serverClass, "DT_Layer")).toBe(true);
    expect(hasTable(serverClass, "DT_Nope")).toBe(false);
  });
});
