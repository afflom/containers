Linux x86-64 bootstrap. From this directory run

    cc -DNDEBUG -Os -s -Wl,--build-id=none -DBLAKE3_NO_SSE2 -DBLAKE3_NO_SSE41 -DBLAKE3_NO_AVX2 -DBLAKE3_NO_AVX512 -I. launcher.c blake3.c blake3_dispatch.c blake3_portable.c -l:liblzma.so.5 -o ../run

The engine is the XZ-compressed unmodified @oven/bun-linux-x64-baseline 1.4.5 executable. BLAKE3 sources are from BLAKE3 1.8.2.
