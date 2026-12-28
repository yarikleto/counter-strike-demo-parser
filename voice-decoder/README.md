# Voice decoder

`build.sh` compiles the CS:GO `vaudio_celt` decoder and `glue.c` to
WebAssembly, then embeds the bytes as base64 in `src/generated/celtWasm.ts`.
The generated file is checked in. Normal package builds only need Node.

To regenerate it, unpack the unchanged [CELT 0.11.3 release](https://downloads.xiph.org/releases/celt/celt-0.11.3.tar.gz)
and use Zig 0.17.1. The source archive's SHA-256 is
`7e64815d4a8a009d0280ecd235ebd917da3abdcfd8f7d0812218c085f9480836`.

```sh
ZIG=/path/to/zig CELT=/path/to/celt-0.11.3 ./voice-decoder/build.sh
npm run test:dist
```

`test/fixtures/voice-reference.json` contains two consecutive frames of
synthetic noise and selected samples from a native CELT 0.11.3 build with
the postfilter enabled. The samples on both sides of the frame boundary
check that the decoder preserves state. The tests use this reference in
Node and a browser worker without requiring a voice recording.

The npm package includes [COPYING](./COPYING), which collects the release
notice and the file-specific terms for libcelt, KISS FFT and `os_support.h`.
