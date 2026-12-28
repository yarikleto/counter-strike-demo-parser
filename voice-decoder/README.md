# Voice decoder

CS:GO demos hold the voice chat as CELT 0.11, which neither Node nor browsers can play. `build.sh` compiles the
decoder to WebAssembly and writes it, as base64, to `src/generated/celtWasm.ts`, so it is bundled without a separate
file to load.

- Source: `https://downloads.xiph.org/releases/celt/celt-0.11.3.tar.gz`, unchanged, under the BSD license in
  `COPYING`. The library is no longer maintained. `glue.c` is the interface to it.
- Compiler: Zig 0.17.1, for example from `pip download ziglang==0.17.1`.
- Older versions of CELT decode without an error but sound wrong.
