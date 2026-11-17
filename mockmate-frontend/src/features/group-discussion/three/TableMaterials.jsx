import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Rich brown wood for the conference table — generated in the browser, so
 * no texture download is needed.
 *
 * The grain is built from layered value noise: long growth rings that
 * wander along the board, fine pores, a few darker figure streaks and
 * subtle plank joints. A matching roughness map makes the lacquer catch
 * the light unevenly, like a real polished veneer.
 */

function makeNoise(seed) {
  const size = 256;
  const values = new Float32Array(size * size);
  let s = seed;
  for (let i = 0; i < values.length; i += 1) {
    s = (s * 16807) % 2147483647;
    values[i] = s / 2147483647;
  }
  const at = (x, y) => values[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
    return a + (b - a) * v;
  };
}

function fbm(noise, x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise(x * f, y * f) * amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function paintWood(width, height) {
  const noise = makeNoise(1337);
  const pores = makeNoise(4242);
  const color = document.createElement('canvas');
  const rough = document.createElement('canvas');
  color.width = rough.width = width;
  color.height = rough.height = height;
  const cImg = color.getContext('2d').createImageData(width, height);
  const rImg = rough.getContext('2d').createImageData(width, height);

  const dark = [40, 19, 9];
  const mid = [92, 46, 22];
  const light = [138, 78, 40];
  const plank = height / 5;

  for (let y = 0; y < height; y += 1) {
    const plankIndex = Math.floor(y / plank);
    const plankShift = plankIndex * 37.7;
    for (let x = 0; x < width; x += 1) {
      const nx = x / width;
      const ny = y / height;
      const warp = fbm(noise, nx * 3 + plankShift, ny * 6, 4) * 9;
      const rings = Math.sin((ny * 46 + warp + plankShift) * Math.PI);
      const ring = Math.pow(Math.abs(rings), 0.45);
      const fine = fbm(noise, nx * 90 + plankShift, ny * 340, 2);
      const pore = pores(nx * 900, ny * 260) > 0.965 ? 0.8 : 1;
      const figure = fbm(noise, nx * 8 + 11, ny * 2.2 + plankShift, 3);

      let t = 0.25 + ring * 0.5 + (fine - 0.5) * 0.35 + (figure - 0.5) * 0.4;
      t = Math.min(1, Math.max(0, t));
      const base = t < 0.5
        ? dark.map((d, i) => d + (mid[i] - d) * (t / 0.5))
        : mid.map((m, i) => m + (light[i] - m) * ((t - 0.5) / 0.5));
      const joint = y % plank < 1.2 ? 0.72 : 1;
      const k = pore * joint;
      const o = (y * width + x) * 4;
      cImg.data[o] = base[0] * k;
      cImg.data[o + 1] = base[1] * k;
      cImg.data[o + 2] = base[2] * k;
      cImg.data[o + 3] = 255;
      const r = 70 + (1 - ring) * 50 + (fine - 0.5) * 40 + (pore < 1 ? 50 : 0) + (joint < 1 ? 60 : 0);
      rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = Math.min(255, Math.max(0, r));
      rImg.data[o + 3] = 255;
    }
  }
  color.getContext('2d').putImageData(cImg, 0, 0);
  rough.getContext('2d').putImageData(rImg, 0, 0);
  return { color, rough };
}

let woodCache = null;
/** The generated wood textures (built once per page). */
export function getWoodTextures(maxAnisotropy = 8) {
  if (!woodCache) {
    const { color, rough } = paintWood(1024, 512);
    const map = new THREE.CanvasTexture(color);
    map.colorSpace = THREE.SRGBColorSpace;
    const roughnessMap = new THREE.CanvasTexture(rough);
    woodCache = { map, roughnessMap };
  }
  woodCache.map.anisotropy = maxAnisotropy;
  woodCache.roughnessMap.anisotropy = maxAnisotropy;
  return woodCache;
}

/** Returns a physically based lacquered-walnut material for the table body. */
export function useWoodMaterial(maxAnisotropy = 8) {
  const material = useMemo(() => {
    const { map, roughnessMap } = getWoodTextures(maxAnisotropy);
    return new THREE.MeshPhysicalMaterial({
      map,
      roughnessMap,
      roughness: 0.62,
      metalness: 0,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      sheen: 0.15,
      sheenColor: new THREE.Color('#7a4a2a'),
    });
  }, [maxAnisotropy]);

  useEffect(() => () => material.dispose(), [material]);
  return material;
}

/** Darker, satin wood for the table edge band and base. */
export function useEdgeMaterial() {
  const material = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#3d2213', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  return material;
}
