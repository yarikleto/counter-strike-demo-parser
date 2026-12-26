export class BitWriter {
  private readonly bytes: number[] = [];
  private bitCursor = 0;

  get length(): number {
    return this.bitCursor;
  }

  writeBit(bit: 0 | 1): this {
    return this.writeBits(bit, 1);
  }

  writeBits(value: number, n: number): this {
    let rest = value >>> 0;
    for (let i = 0; i < n; i++) {
      const at = this.bitCursor >>> 3;
      this.bytes[at] = (this.bytes[at] ?? 0) | ((rest & 1) << (this.bitCursor & 7));
      rest >>>= 1;
      this.bitCursor++;
    }
    return this;
  }

  writeBytes(bytes: Uint8Array): this {
    for (const byte of bytes) this.writeBits(byte, 8);
    return this;
  }

  writeNullTerminatedString(text: string): this {
    return this.writeBytes(new TextEncoder().encode(`${text}\0`));
  }

  writeFloat32(value: number): this {
    return this.writeBytes(new Uint8Array(Float32Array.of(value).buffer));
  }

  /** Source's `WriteUBitInt`, for values below 4096. */
  writeUBitInt(value: number): this {
    if (value < 16) return this.writeBits(value, 6);
    if (value < 256) return this.writeBits((value & 15) | 16, 6).writeBits(value >> 4, 4);
    return this.writeBits((value & 15) | 32, 6).writeBits(value >> 4, 8);
  }

  toUint8Array(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}
