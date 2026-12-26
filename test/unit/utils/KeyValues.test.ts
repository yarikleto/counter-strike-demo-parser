import { describe, expect, it } from "vitest";
import { parseBinaryKeyValues } from "../../../src/utils/KeyValues.js";

const text = (value: string): number[] => [...new TextEncoder().encode(value), 0];
const bytes = (array: ArrayBufferView): number[] => [
  ...new Uint8Array(array.buffer, array.byteOffset, array.byteLength),
];
const END = 11;

describe("parseBinaryKeyValues", () => {
  it("parses every type of value", () => {
    const data = Uint8Array.from([
      ...[0, ...text("root")],
      ...[1, ...text("string"), ...text("héllo")],
      ...[2, ...text("int"), ...bytes(Int32Array.of(-5))],
      ...[3, ...text("float"), ...bytes(Float32Array.of(1.5))],
      ...[4, ...text("pointer"), ...bytes(Uint32Array.of(0xffffffff))],
      ...[5, ...text("wide"), 2, 0, ...bytes(Uint16Array.of(0x416, 0x21))],
      ...[6, ...text("color"), 1, 2, 3, 4],
      ...[7, ...text("uint64"), ...bytes(BigUint64Array.of(2n ** 64n - 2n))],
      ...[8, ...text("byte"), 200],
      ...[9, ...text("zero")],
      ...[10, ...text("one")],
      ...[0, ...text("list"), 1, 0, ...text("a"), 1, 0, ...text("b"), END],
      ...[0, ...text("empty"), END],
      END,
    ]);
    expect(parseBinaryKeyValues(data)).toEqual({
      root: {
        string: "héllo",
        int: -5,
        float: 1.5,
        pointer: 0xffffffff,
        wide: "Ж!",
        color: { r: 1, g: 2, b: 3, a: 4 },
        uint64: 2n ** 64n - 2n,
        byte: 200,
        zero: 0,
        one: 1,
        list: ["a", "b"],
        empty: {},
      },
    });
  });

  it("does not let a message touch the prototype", () => {
    const data = Uint8Array.from([
      ...[0, ...text("root"), 0, ...text("__proto__"), 10, ...text("polluted"), END, END],
    ]);
    const { root } = parseBinaryKeyValues(data) as { root: object };
    expect(Object.getPrototypeOf(root)).toBe(Object.prototype);
    expect(Object.keys(root)).toEqual(["__proto__"]);
  });

  it("throws on corrupt data", () => {
    const parse = (...data: number[]): unknown => parseBinaryKeyValues(Uint8Array.from(data));
    expect(() => parse()).toThrow(RangeError);
    expect(() => parse(0, 65, 66)).toThrow("Unterminated string");
    expect(() => parse(0, ...text("root"), 12, ...text("x"))).toThrow("Invalid KeyValues type");
    expect(() => parse(0, ...text("root"), 10, 0, END)).toThrow("must be a string");
    expect(() => parse(0, ...text("root"), 1, 0, ...text("a"), 10, ...text("b"), END)).toThrow(
      "mixes",
    );
    const nested = Array.from({ length: 1000 }, () => [0, 65, 0]).flat();
    expect(() => parse(...nested)).toThrow("too deeply");
  });
});
