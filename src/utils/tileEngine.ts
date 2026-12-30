/**
 * Sparse Tiled Canvas Engine for massive canvases (up to 100K × 100K+).
 * Allocates only touched tiles in RAM, tracks dirty tiles for fast redraw,
 * and supports LRU eviction to disk/swap hooks (Rust Tauri tile_store.rs).
 */

export const DEFAULT_TILE_SIZE = 256;

export interface TileCoord {
  tx: number;
  ty: number;
}

export interface SparseTileSwapBackend {
  write: (key: string, tx: number, ty: number, data: Uint8ClampedArray) => Promise<void>;
  read: (key: string, tx: number, ty: number) => Promise<Uint8ClampedArray | null>;
}

export interface TileCacheStats {
  tileSize: number;
  allocatedTiles: number;
  dirtyTiles: number;
  evictedTiles: number;
  memoryBytes: number;
}

export function tileKey(tx: number, ty: number): string {
  return `${tx}:${ty}`;
}

export function parseTileKey(key: string): TileCoord {
  const sep = key.indexOf(':');
  return {
    tx: Number(key.slice(0, sep)),
    ty: Number(key.slice(sep + 1)),
  };
}

export function getCoveredTileCoords(
  x: number,
  y: number,
  w: number,
  h: number,
  tileSize: number = DEFAULT_TILE_SIZE
): TileCoord[] {
  if (w <= 0 || h <= 0 || tileSize <= 0) return [];
  const minTx = Math.floor(x / tileSize);
  const minTy = Math.floor(y / tileSize);
  const maxTx = Math.floor((x + w - 1) / tileSize);
  const maxTy = Math.floor((y + h - 1) / tileSize);
  const out: TileCoord[] = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      out.push({ tx, ty });
    }
  }
  return out;
}

export class SparseTiledLayer {
  public readonly width: number;
  public readonly height: number;
  public readonly tileSize: number;
  public readonly maxResidentTiles: number;

  private tiles = new Map<string, Uint8ClampedArray>();
  private dirty = new Set<string>();
  private evictedCount = 0;
  private swapBackend?: SparseTileSwapBackend;

  constructor(
    width: number,
    height: number,
    options?: {
      tileSize?: number;
      maxResidentTiles?: number;
      swapBackend?: SparseTileSwapBackend;
    }
  ) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.tileSize = Math.max(16, Math.floor(options?.tileSize ?? DEFAULT_TILE_SIZE));
    this.maxResidentTiles = Math.max(4, Math.floor(options?.maxResidentTiles ?? 256));
    this.swapBackend = options?.swapBackend;
  }

  public getTileCountX(): number {
    return Math.ceil(this.width / this.tileSize);
  }

  public getTileCountY(): number {
    return Math.ceil(this.height / this.tileSize);
  }

  public getOrCreateTile(tx: number, ty: number): Uint8ClampedArray {
    const key = tileKey(tx, ty);
    const existing = this.tiles.get(key);
    if (existing) {
      // Refresh LRU order
      this.tiles.delete(key);
      this.tiles.set(key, existing);
      return existing;
    }
    const buf = new Uint8ClampedArray(this.tileSize * this.tileSize * 4);
    this.tiles.set(key, buf);
    this.evictIfNeeded();
    return buf;
  }

  public peekTile(tx: number, ty: number): Uint8ClampedArray | undefined {
    return this.tiles.get(tileKey(tx, ty));
  }

  public markDirty(tx: number, ty: number): void {
    this.dirty.add(tileKey(tx, ty));
  }

  public markRectDirty(x: number, y: number, w: number, h: number): TileCoord[] {
    const coords = getCoveredTileCoords(x, y, w, h, this.tileSize);
    for (const c of coords) this.dirty.add(tileKey(c.tx, c.ty));
    return coords;
  }

  public consumeDirtyTiles(): TileCoord[] {
    const out: TileCoord[] = [];
    for (const key of this.dirty) out.push(parseTileKey(key));
    this.dirty.clear();
    return out;
  }

  public setPixel(x: number, y: number, r: number, g: number, b: number, a: number): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const tx = Math.floor(ix / this.tileSize);
    const ty = Math.floor(iy / this.tileSize);
    const lx = ix - tx * this.tileSize;
    const ly = iy - ty * this.tileSize;
    const tile = this.getOrCreateTile(tx, ty);
    const off = (ly * this.tileSize + lx) * 4;
    tile[off] = r;
    tile[off + 1] = g;
    tile[off + 2] = b;
    tile[off + 3] = a;
    this.dirty.add(tileKey(tx, ty));
  }

  public getPixel(x: number, y: number): [number, number, number, number] {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return [0, 0, 0, 0];
    const tx = Math.floor(ix / this.tileSize);
    const ty = Math.floor(iy / this.tileSize);
    const tile = this.tiles.get(tileKey(tx, ty));
    if (!tile) return [0, 0, 0, 0];
    const lx = ix - tx * this.tileSize;
    const ly = iy - ty * this.tileSize;
    const off = (ly * this.tileSize + lx) * 4;
    return [tile[off], tile[off + 1], tile[off + 2], tile[off + 3]];
  }

  public async restoreTileIfEvicted(tx: number, ty: number): Promise<Uint8ClampedArray | null> {
    const key = tileKey(tx, ty);
    const existing = this.tiles.get(key);
    if (existing) return existing;
    if (!this.swapBackend) return null;
    const loaded = await this.swapBackend.read(key, tx, ty);
    if (!loaded) return null;
    this.tiles.set(key, loaded);
    this.evictIfNeeded();
    return loaded;
  }

  public getStats(): TileCacheStats {
    const tileBytes = this.tileSize * this.tileSize * 4;
    return {
      tileSize: this.tileSize,
      allocatedTiles: this.tiles.size,
      dirtyTiles: this.dirty.size,
      evictedTiles: this.evictedCount,
      memoryBytes: this.tiles.size * tileBytes,
    };
  }

  private evictIfNeeded(): void {
    while (this.tiles.size > this.maxResidentTiles) {
      const oldestKey = this.tiles.keys().next().value;
      if (oldestKey === undefined) break;
      const buf = this.tiles.get(oldestKey);
      this.tiles.delete(oldestKey);
      this.evictedCount++;
      if (buf && this.swapBackend) {
        const { tx, ty } = parseTileKey(oldestKey);
        void this.swapBackend.write(oldestKey, tx, ty, buf).catch(() => undefined);
      }
    }
  }
}
