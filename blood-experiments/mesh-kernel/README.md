# Blood experimental mesh kernel

This folder is an isolated language experiment. It is not imported by the live Godot project and does not change the main GDScript/PlayCanvas runtime.

## Why this is the first workload

The Creator terrain builder currently creates each terrain chunk's triangle index buffer in JavaScript. The relevant production path is `WorldBuilderTools.buildTerrainChunk()` and `updateTerrainChunk()` in `src/world-builder-tools.js`. Both construct the same six-index pattern per active grid cell. That makes index-buffer generation a bounded, deterministic CPU workload with an exact JavaScript reference implementation.

The Blood pilot writes the same index order into a caller-owned output buffer, accepts a per-cell active mask, skips inactive cells, rejects invalid dimensions/capacity and exposes a C-ABI entry point for a future native/WebAssembly host bridge. It preserves the current winding/order:
`a, c, b, b, c, d`.

## Scope and safety

- Main game remains Godot 4.4.1 / GDScript; this experiment is not a runtime dependency.
- No scene, mesh quality, triangle resolution, lighting, materials, physics or rendering settings are changed.
- Blood is pinned conceptually to the 0.0.30 toolchain in CI and must be revalidated after compiler upgrades.
- The compiler is pre-alpha and has no pre-1.0 compatibility guarantee. The pilot contains no cryptography, networking or untrusted-input processing.
- A separate GitHub Actions workflow runs Blood checks/tests, builds a native executable and compares its output with the JavaScript reference.

## Second kernel: vertex normals

A second Blood function, `fill_vertex_normals`, now mirrors the current JavaScript `calculateNormals()` path: it clears a caller-owned output buffer, accumulates area-weighted triangle cross products per vertex, then normalizes each result. It rejects malformed position/index/output lengths and out-of-range triangle indices. Its unit tests compare a known triangle against the same cross-product orientation used by the Creator code and exercise invalid-buffer handling.

The normal kernel is compiled into the native and WebAssembly C-ABI targets, but it has **not yet been benchmarked against JavaScript or called from PlayCanvas**. The existing 9.41x timing applies only to index generation; it must not be attributed to normal generation.

## First measured result

The first allocation-free, preallocated-buffer comparison on the GitHub Linux x86-64 runner measured **15,912 ns per Blood call vs 149,697 ns per JavaScript call (9.41x)** for a 128×128 all-active grid (98,304 output indices). Blood and JavaScript produced the same count and rolling checksum. This is one CI sample of the isolated index-generation kernel, not a mobile benchmark or a full terrain-chunk benchmark; it does not include FFI/wasm bridge overhead, vertex generation, normal calculation, mesh upload or rendering.

The CI workflow also successfully compiles the exported C-ABI kernel as a `wasm32-unknown-unknown` shared module. This verifies compilation for the browser-oriented target; the module is **not yet loaded or called by the Godot/browser runtime**.

## Promotion gate

Do not replace JavaScript/GDScript code until the native and WebAssembly paths can be called in the actual target runtime and benchmarks on Android ARM64 and desktop show a repeatable end-to-end improvement. Measure total chunk-build time, allocations/peak memory, frame-time impact and exact index-buffer parity. A faster isolated kernel is not enough if FFI/bridge overhead erases the gain.

## Commands

From this folder:

```sh
blood check .
blood test .
blood build --opt 3 apotheosis.terrain.main -o /tmp/apotheosis-blood-mesh-kernel
node verify.mjs /tmp/apotheosis-blood-mesh-kernel
blood build apotheosis.terrain.wasm_entry --target wasm32-unknown-unknown --emit cdylib -o /tmp/apotheosis-blood-mesh-kernel.wasm
```
