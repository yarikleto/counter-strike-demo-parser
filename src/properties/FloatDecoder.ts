/**
 * Float property decoder.
 *
 * Source's `dt_float.cpp` / `Float_Decode` (mirrored by demoinfocs's
 * `decodeFloat`) selects an encoding by checking flags in priority order:
 *
 *   1. SPROP_COORD          → readBitCoord
 *   2. SPROP_COORD_MP       → readBitCoordMP(integral=false, lowPrecision=false)
 *   3. SPROP_COORD_MP_LP    → readBitCoordMP(integral=false, lowPrecision=true)
 *   4. SPROP_COORD_MP_INT   → readBitCoordMP(integral=true,  lowPrecision=false)
 *   5. SPROP_NOSCALE        → readBitFloat (raw 32-bit IEEE 754)
 *   6. SPROP_NORMAL         → readBitNormal
 *   7. SPROP_CELL_COORD     → readBitCellCoord(numBits, integral=false, lowPrecision=false)
 *   8. SPROP_CELL_COORD_LP  → readBitCellCoord(numBits, integral=false, lowPrecision=true)
 *   9. SPROP_CELL_COORD_INT → readBitCellCoord(numBits, integral=true, lowPrecision=false)
 *  10. quantized            → linear map of `numBits` bits to [low, high]
 *
 * Quantized formula:
 *
 *   bits  = readBits(numBits)
 *   value = lowValue + (bits / ((1 << numBits) - 1)) * (highValue - lowValue)
 *
 * ROUNDDOWN / ROUNDUP need no handling here: the server already moved the
 * range by one step before networking it. A 13-bit ROUNDDOWN angle arrives
 * with highValue 359.956..., which is 360 * (1 - 2^-13), not with 360.
 */
import type { BitReader } from "../reader/BitReader.js";
import type { FlattenedSendProp } from "../datatables/ServerClass.js";
import { SPropFlags } from "../datatables/SPropFlags.js";

export function decodeFloat(reader: BitReader, prop: FlattenedSendProp): number {
  const flags = prop.prop.flags;

  if ((flags & SPropFlags.COORD) !== 0) {
    return reader.readBitCoord();
  }
  if ((flags & SPropFlags.COORD_MP) !== 0) {
    return reader.readBitCoordMP(false, false);
  }
  if ((flags & SPropFlags.COORD_MP_LP) !== 0) {
    return reader.readBitCoordMP(false, true);
  }
  if ((flags & SPropFlags.COORD_MP_INT) !== 0) {
    return reader.readBitCoordMP(true, false);
  }
  if ((flags & SPropFlags.NOSCALE) !== 0) {
    return reader.readBitFloat();
  }
  if ((flags & SPropFlags.NORMAL) !== 0) {
    return reader.readBitNormal();
  }
  if ((flags & SPropFlags.CELL_COORD) !== 0) {
    return reader.readBitCellCoord(prop.prop.numBits, false, false);
  }
  if ((flags & SPropFlags.CELL_COORD_LP) !== 0) {
    return reader.readBitCellCoord(prop.prop.numBits, false, true);
  }
  if ((flags & SPropFlags.CELL_COORD_INT) !== 0) {
    return reader.readBitCellCoord(prop.prop.numBits, true, false);
  }

  // Quantized: linear interpolation between [lowValue, highValue].
  return decodeQuantizedFloat(reader, prop);
}

function decodeQuantizedFloat(reader: BitReader, prop: FlattenedSendProp): number {
  const { numBits, lowValue, highValue } = prop.prop;
  const bits = reader.readBits(numBits);
  return lowValue + (bits / ((1 << numBits) - 1)) * (highValue - lowValue);
}
