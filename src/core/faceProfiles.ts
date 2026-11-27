import type { StorageLike } from './settings';

export interface FaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FaceProfile {
  id: string;
  name: string;
  descriptor: number[];
  createdAt: number;
}

export interface FaceMatchResult {
  profile: FaceProfile | null;
  similarity: number;
}

export const FACE_PROFILES_STORAGE_KEY = 'galiboo:faces:v1';

const GRID_SIZE = 8; // 8x8 luminance + 4x4 chrominance = 80 normalized features

/**
 * Extracts a compact, lighting-normalized face descriptor from a cropped RGBA region.
 * 100% on-device pixel math — zero external APIs or raw image storage.
 */
export function extractFaceDescriptor(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  box: FaceBox
): number[] | null {
  if (width <= 0 || height <= 0 || box.w < 4 || box.h < 4) {
    return null;
  }

  const startX = Math.max(0, Math.floor(box.x));
  const startY = Math.max(0, Math.floor(box.y));
  const endX = Math.min(width, Math.ceil(box.x + box.w));
  const endY = Math.min(height, Math.ceil(box.y + box.h));
  const bw = endX - startX;
  const bh = endY - startY;
  if (bw < 4 || bh < 4) {
    return null;
  }

  const lumaGrid: number[] = [];
  let sumLuma = 0;

  for (let gy = 0; gy < GRID_SIZE; gy++) {
    const y0 = startY + Math.floor((gy * bh) / GRID_SIZE);
    const y1 = Math.max(y0 + 1, startY + Math.floor(((gy + 1) * bh) / GRID_SIZE));
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const x0 = startX + Math.floor((gx * bw) / GRID_SIZE);
      const x1 = Math.max(x0 + 1, startX + Math.floor(((gx + 1) * bw) / GRID_SIZE));

      let cellSum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const off = (y * width + x) * 4;
          const lum = (rgba[off] * 77 + rgba[off + 1] * 150 + rgba[off + 2] * 29) >> 8;
          cellSum += lum;
          count++;
        }
      }
      const avg = count > 0 ? cellSum / count : 0;
      lumaGrid.push(avg);
      sumLuma += avg;
    }
  }

  // Zero-mean normalize luminance so room brightness changes don't break matching
  const meanLuma = sumLuma / lumaGrid.length;
  const vector: number[] = lumaGrid.map((v) => v - meanLuma);

  // Add 4x4 red-blue warmth signature for stronger separation between different people
  const chromaGrid = 4;
  for (let gy = 0; gy < chromaGrid; gy++) {
    const y0 = startY + Math.floor((gy * bh) / chromaGrid);
    const y1 = Math.max(y0 + 1, startY + Math.floor(((gy + 1) * bh) / chromaGrid));
    for (let gx = 0; gx < chromaGrid; gx++) {
      const x0 = startX + Math.floor((gx * bw) / chromaGrid);
      const x1 = Math.max(x0 + 1, startX + Math.floor(((gx + 1) * bw) / chromaGrid));

      let rbSum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const off = (y * width + x) * 4;
          rbSum += rgba[off] - rgba[off + 2];
          count++;
        }
      }
      vector.push((count > 0 ? rbSum / count : 0) * 0.6);
    }
  }

  // L2-normalize to unit length
  let normSq = 0;
  for (let i = 0; i < vector.length; i++) {
    normSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm < 1e-5) {
    return null;
  }

  return vector.map((v) => Number((v / norm).toFixed(4)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom < 1e-6) {
    return 0;
  }
  return dot / denom;
}

export function matchFaceProfile(
  descriptor: number[] | null,
  profiles: FaceProfile[],
  threshold = 0.82
): FaceMatchResult {
  if (!descriptor || profiles.length === 0) {
    return { profile: null, similarity: 0 };
  }

  let bestProfile: FaceProfile | null = null;
  let bestScore = -1;

  for (const profile of profiles) {
    const score = cosineSimilarity(descriptor, profile.descriptor);
    if (score > bestScore) {
      bestScore = score;
      bestProfile = profile;
    }
  }

  if (bestProfile && bestScore >= threshold) {
    return { profile: bestProfile, similarity: Number(bestScore.toFixed(3)) };
  }

  return { profile: null, similarity: Number(Math.max(0, bestScore).toFixed(3)) };
}

export function loadFaceProfiles(storage?: StorageLike | null): FaceProfile[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FACE_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FaceProfile =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as FaceProfile).id === 'string' &&
        typeof (item as FaceProfile).name === 'string' &&
        Array.isArray((item as FaceProfile).descriptor)
    );
  } catch {
    return [];
  }
}

export function saveFaceProfiles(
  profiles: FaceProfile[],
  storage?: StorageLike | null
): FaceProfile[] {
  if (storage) {
    try {
      storage.setItem(FACE_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore storage quota errors
    }
  }
  return profiles;
}

export function upsertFaceProfile(
  profiles: FaceProfile[],
  name: string,
  descriptor: number[],
  storage?: StorageLike | null
): FaceProfile[] {
  const trimmed = name.trim().slice(0, 28);
  if (!trimmed || descriptor.length === 0) {
    return profiles;
  }

  const lower = trimmed.toLowerCase();
  const existingIdx = profiles.findIndex((p) => p.name.toLowerCase() === lower);

  const nextProfile: FaceProfile = {
    id:
      existingIdx >= 0
        ? profiles[existingIdx].id
        : `face_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: trimmed,
    descriptor,
    createdAt: Date.now(),
  };

  const next =
    existingIdx >= 0
      ? profiles.map((p, idx) => (idx === existingIdx ? nextProfile : p))
      : [...profiles.slice(-11), nextProfile];

  return saveFaceProfiles(next, storage);
}

export function removeFaceProfile(
  profiles: FaceProfile[],
  id: string,
  storage?: StorageLike | null
): FaceProfile[] {
  const next = profiles.filter((p) => p.id !== id);
  return saveFaceProfiles(next, storage);
}
