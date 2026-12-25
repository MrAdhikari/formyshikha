import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { rand, list, canvasTexture } from './utils';

function mesh(pos, index, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  Object.entries(extra).forEach(([name, [data, size]]) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size)));
  g.setIndex(index);
  return g;
}

/* [x, height, steepness] */
const PEAKS = [[-52, 15, 0.45], [-30, 19, 0.6], [-17, 16, 0.5], [8, 23, 0.8], [23, 17, 0.55], [40, 20, 0.6], [64, 15, 0.45]];

export function SnowPeaks() {
  const geometry = useMemo(() => {
    const pos = [], col = [], index = [];
    const mist = new THREE.Color('#d9bab3');
    for (let i = 0; i <= 500; i += 1) {
      const x = -100 + i * 0.4;
      let h = 7, east = false;
      PEAKS.forEach(([px, ph, slope]) => { const v = ph - Math.abs(x - px) * slope; if (v > h) { h = v; east = x > px; } });
      h += Math.sin(x * 0.9) * 0.3 + Math.sin(x * 0.31) * 0.7 + (rand(i) - 0.5) * 0.45;
      const line = Math.min(h, 10.5 + Math.sin(x * 1.1) * 1.3 + rand(i + 9) * 1.4);
      const snow = new THREE.Color(east ? '#e2c4cd' : '#fff7ef'), rock = new THREE.Color(east ? '#857488' : '#a38d9c');
      pos.push(x, h, 0, x, line, 0, x, line, 0, x, -4, 0);
      [snow, snow, rock, mist].forEach((c) => col.push(c.r, c.g, c.b));
      if (i < 500) { const k = i * 4; index.push(k, k + 1, k + 4, k + 1, k + 5, k + 4, k + 2, k + 3, k + 6, k + 3, k + 7, k + 6); }
    }
    return mesh(pos, index, { color: [col, 3] });
  }, []);
  return <mesh geometry={geometry} position={[0, 0, -100]}><meshBasicMaterial vertexColors side={THREE.DoubleSide} fog={false} /></mesh>;
}

export function River() {
  const texture = useMemo(() => {
    const t = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#c4a0a3'; ctx.fillRect(0, 0, s, s);
      list(90, (i) => { ctx.fillStyle = i % 3 ? '#f6d3bd' : '#fff0dc'; ctx.fillRect(rand(i) * s, rand(i + 99) * s, 3 + rand(i + 5) * 5, 14 + rand(i + 7) * 30); });
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);
  const { water, bank, basin } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([[-6, -6], [-5, -15], [-9, -23], [-3, -32], [-8, -42], [-4, -55]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const ribbon = (extra) => {
      const pos = [], uv = [], index = [];
      for (let i = 0; i <= 100; i += 1) {
        const p = curve.getPointAt(i / 100), t = curve.getTangentAt(i / 100);
        const w = 2.4 - i * 0.012 + extra * (1 + Math.sin(i * 0.6) * 0.3);
        pos.push(p.x + t.z * w, 0, p.z - t.x * w, p.x - t.z * w, 0, p.z + t.x * w);
        uv.push(0, i / 12, 1, i / 12);
        if (i < 100) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      return mesh(pos, index, { uv: [uv, 2] });
    };
    const pool = (size) => new THREE.ShapeGeometry(new THREE.Shape(list(48, (i) => {
      const a = (i / 48) * Math.PI * 2, r = size * (1 + 0.14 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7));
      return new THREE.Vector2(Math.cos(a) * r * 9, Math.sin(a) * r * 5.5);
    })));
    return { water: ribbon(0), bank: ribbon(1), basin: [pool(1.15), pool(1), pool(0.6)] };
  }, []);
  useFrame((_, dt) => { texture.offset.y += dt * 0.08; });
  return <group position={[0, -2.94, 0]}>
    {['#d8bb92', '#b79aa6', '#dcb4ab'].map((c, i) => <mesh key={c} geometry={basin[i]} position={[-7, [-0.04, 0, 0.004][i], -25]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshBasicMaterial color={c} />
    </mesh>)}
    <mesh geometry={bank} position={[0, -0.02, 0]}><meshBasicMaterial color="#d8bb92" side={THREE.DoubleSide} /></mesh>
    <mesh geometry={water} position={[0, 0.012, 0]}><meshBasicMaterial map={texture} side={THREE.DoubleSide} /></mesh>
  </group>;
}

export function Rocks() {
  const rocks = useMemo(() => [
    ...list(26, (i) => { const a = rand(i) * 6.28; return [-7 + Math.cos(a) * 10, -2.85, -25 + Math.sin(a) * 6.2, 0.25 + rand(i + 30) * 0.55]; }),
    ...list(10, (i) => [-8.5 + rand(i + 60) * 5, -2.85, -7 - rand(i + 70) * 7, 0.2 + rand(i + 80) * 0.35]),
    [-3.4, 0.05, -1.2, 0.34], [-3.9, 0.03, -0.9, 0.2], [3.2, 0.05, -1.25, 0.38], [3.7, 0.03, -0.85, 0.22], [2.7, 0.02, 1.2, 0.18],
  ], []);
  return rocks.map(([x, y, z, s], i) => <mesh key={i} position={[x, y, z]} rotation={[0, i, 0]} scale={[s, s * 0.65, s * 0.85]}>
    <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color={i % 3 ? '#8b8580' : '#a59a8b'} flatShading roughness={1} />
  </mesh>);
}

export function Birds() {
  const flock = useRef();
  const wing = useMemo(() => mesh([0, 0.1, 0, 0, -0.1, 0, 0.75, 0.02, 0], [0, 1, 2]), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flock.current.position.set(((t * 1.4 + 38) % 90) - 45, 10.5 + Math.sin(t * 0.3) * 0.6, -45);
    flock.current.children.forEach((bird, i) => {
      const flap = Math.sin(t * 5 + i * 0.8) * 0.55;
      bird.children[0].rotation.z = flap;
      bird.children[1].rotation.z = Math.PI - flap;
    });
  });
  return <group ref={flock}>
    {list(11, (i) => {
      const rank = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
      return <group key={i} position={[-rank * 1.5, side * rank * 0.55, rand(i) * 2]}>
        {[0, 1].map((w) => <mesh key={w} geometry={wing}><meshBasicMaterial color="#4d3a45" side={THREE.DoubleSide} fog={false} /></mesh>)}
      </group>;
    })}
  </group>;
}
