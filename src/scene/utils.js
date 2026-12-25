import * as THREE from 'three';

export const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
export const damp = THREE.MathUtils.damp;
export const night = { value: 0 };
export const MOON_DIR = new THREE.Vector3(-0.11, 0.195, -1.0).normalize();

export function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
