export interface GifFrameInput {
  rgba: Uint8ClampedArray;
  delayCs: number; // centiseconds (1/100s)
}

/**
 * Pure TypeScript GIF89a encoder with 6x6x6 + grayscale uniform palette quantization
 * and LZW compression. Supports animation looping and transparency.
 */
export function encodeAnimatedGif(
  width: number,
  height: number,
  frames: GifFrameInput[]
): Uint8Array {
  const bytes: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const push16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Build fixed 256-color palette: index 0 = transparent, 1..216 = 6x6x6 cube, 217..255 = grays
  const palette = new Uint8Array(256 * 3);
  let pIdx = 1;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[pIdx * 3] = Math.round((r * 255) / 5);
        palette[pIdx * 3 + 1] = Math.round((g * 255) / 5);
        palette[pIdx * 3 + 2] = Math.round((b * 255) / 5);
        pIdx++;
      }
    }
  }
  while (pIdx < 256) {
    const v = Math.round(((pIdx - 217) * 255) / 38);
    palette[pIdx * 3] = v;
    palette[pIdx * 3 + 1] = v;
    palette[pIdx * 3 + 2] = v;
    pIdx++;
  }

  // Header
  pushStr('GIF89a');
  push16(width);
  push16(height);
  bytes.push(0xf7, 0x00, 0x00); // Global color table flag (1), 8 bits, size=7 (256 colors)
  for (let i = 0; i < palette.length; i++) bytes.push(palette[i]);

  // Netscape 2.0 Application Extension for infinite looping
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  for (const frame of frames) {
    // Graphic Control Extension
    const delay = Math.max(2, Math.round(frame.delayCs));
    bytes.push(0x21, 0xf9, 0x04, 0x09); // dispose=2 (restore bg), transparent flag=1
    push16(delay);
    bytes.push(0x00, 0x00); // transparent index 0

    // Image Descriptor
    bytes.push(0x2c);
    push16(0);
    push16(0);
    push16(width);
    push16(height);
    bytes.push(0x00);

    // Map RGBA pixels to palette indices
    const totalPixels = width * height;
    const indices = new Uint8Array(totalPixels);
    const data = frame.rgba;
    for (let i = 0; i < totalPixels; i++) {
      const a = data[i * 4 + 3];
      if (a < 128) {
        indices[i] = 0;
      } else {
        const r = Math.round((data[i * 4] * 5) / 255);
        const g = Math.round((data[i * 4 + 1] * 5) / 255);
        const b = Math.round((data[i * 4 + 2] * 5) / 255);
        indices[i] = 1 + r * 36 + g * 6 + b;
      }
    }

    // LZW encode (minCodeSize = 8)
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const encoded = lzwEncode(indices, minCodeSize);
    let offset = 0;
    while (offset < encoded.length) {
      const chunkLen = Math.min(255, encoded.length - offset);
      bytes.push(chunkLen);
      for (let k = 0; k < chunkLen; k++) {
        bytes.push(encoded[offset + k]);
      }
      offset += chunkLen;
    }
    bytes.push(0x00); // Block terminator
  }

  bytes.push(0x3b); // GIF Trailer
  return new Uint8Array(bytes);
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let dict = new Map<string, number>();

  const resetDict = () => {
    dict = new Map<string, number>();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  const out: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const writeBits = (code: number, size: number) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  resetDict();
  writeBits(clearCode, codeSize);

  if (indices.length === 0) {
    writeBits(endCode, codeSize);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return out;
  }

  let prefix = String(indices[0]);
  for (let i = 1; i < indices.length; i++) {
    const c = indices[i];
    const key = prefix + ',' + c;
    if (dict.has(key)) {
      prefix = key;
    } else {
      const prefixCode = prefix.includes(',') ? dict.get(prefix)! : Number(prefix);
      writeBits(prefixCode, codeSize);

      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        writeBits(clearCode, codeSize);
        resetDict();
      }
      prefix = String(c);
    }
  }

  const lastCode = prefix.includes(',') ? dict.get(prefix)! : Number(prefix);
  writeBits(lastCode, codeSize);
  writeBits(endCode, codeSize);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  return out;
}
