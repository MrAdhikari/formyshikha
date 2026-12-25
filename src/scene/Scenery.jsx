import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { rand, list, canvasTexture, night, MOON_DIR } from './utils';

function mesh(pos, index, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  Object.entries(extra).forEach(([name, [data, size]]) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size)));
  g.setIndex(index);
  return g;
}

/* [x, height, steepness] */
const PEAKS = [[-52, 15, 0.45], [-30, 19, 0.6], [-17, 16, 0.5], [8, 23, 0.8], [23, 17, 0.55], [40, 20, 0.6], [64, 15, 0.45]];

const DUAL_COLOR_VERT = `
  attribute vec3 color;
  attribute vec3 nightColor;
  varying vec3 vDay;
  varying vec3 vNight;
  void main() {
    vDay = color;
    vNight = nightColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DUAL_COLOR_FRAG = `
  uniform float uNight;
  varying vec3 vDay;
  varying vec3 vNight;
  void main() {
    gl_FragColor = vec4(mix(vDay, vNight, uNight), 1.0);
    #include <colorspace_fragment>
  }
`;

export function SnowPeaks() {
  const mat = useRef();
  const geometry = useMemo(() => {
    const pos = [], col = [], nCol = [], index = [];
    const mist = new THREE.Color('#d9bab3'), nightMist = new THREE.Color('#48607f');
    for (let i = 0; i <= 500; i += 1) {
      const x = -100 + i * 0.4;
      let h = 7, east = false;
      PEAKS.forEach(([px, ph, slope]) => { const v = ph - Math.abs(x - px) * slope; if (v > h) { h = v; east = x > px; } });
      h += Math.sin(x * 0.9) * 0.3 + Math.sin(x * 0.31) * 0.7 + (rand(i) - 0.5) * 0.45;
      const line = Math.min(h, 10.5 + Math.sin(x * 1.1) * 1.3 + rand(i + 9) * 1.4);
      const snow = new THREE.Color(east ? '#e2c4cd' : '#fff7ef'), rock = new THREE.Color(east ? '#857488' : '#a38d9c');
      const nSnow = new THREE.Color(east ? '#879fc0' : '#dce8f7'), nRock = new THREE.Color(east ? '#2d3e59' : '#405473');
      pos.push(x, h, 0, x, line, 0, x, line, 0, x, -4, 0);
      [snow, snow, rock, mist].forEach((c) => col.push(c.r, c.g, c.b));
      [nSnow, nSnow, nRock, nightMist].forEach((c) => nCol.push(c.r, c.g, c.b));
      if (i < 500) { const k = i * 4; index.push(k, k + 1, k + 4, k + 1, k + 5, k + 4, k + 2, k + 3, k + 6, k + 3, k + 7, k + 6); }
    }
    return mesh(pos, index, { color: [col, 3], nightColor: [nCol, 3] });
  }, []);
  const uniforms = useMemo(() => ({ uNight: { value: 0 } }), []);
  useFrame(() => { if (mat.current) mat.current.uniforms.uNight.value = night.value; });
  return <mesh geometry={geometry} position={[0, 0, -100]}>
    <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={DUAL_COLOR_VERT} fragmentShader={DUAL_COLOR_FRAG} side={THREE.DoubleSide} />
  </mesh>;
}

const BANK_DAY = new THREE.Color('#d8bb92'), BANK_NIGHT = new THREE.Color('#3b4c64');
const BASIN_DAY = [new THREE.Color('#d8bb92'), new THREE.Color('#b79aa6'), new THREE.Color('#dcb4ab')];
const BASIN_NIGHT = [new THREE.Color('#3b4c64'), new THREE.Color('#2a3e5a'), new THREE.Color('#6685ad')];

export function River() {
  const bankMat = useRef();
  const nightWaterRef = useRef();
  const nightWaterMat = useRef();
  const shimmerMat = useRef();
  const basinMats = useRef([]);

  const dayTexture = useMemo(() => {
    const t = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#c4a0a3'; ctx.fillRect(0, 0, s, s);
      list(90, (i) => { ctx.fillStyle = i % 3 ? '#f6d3bd' : '#fff0dc'; ctx.fillRect(rand(i) * s, rand(i + 99) * s, 3 + rand(i + 5) * 5, 14 + rand(i + 7) * 30); });
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);

  const nightTexture = useMemo(() => {
    const t = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#253954'; ctx.fillRect(0, 0, s, s);
      list(95, (i) => {
        ctx.fillStyle = i % 4 === 0 ? '#dbeaff' : i % 2 ? '#7ea0c9' : '#4a6b94';
        ctx.globalAlpha = i % 4 === 0 ? 0.55 : 0.4;
        ctx.fillRect(rand(i) * s, rand(i + 99) * s, 2 + rand(i + 5) * 4, 14 + rand(i + 7) * 34);
      });
      ctx.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);

  const moonReflect = useMemo(() => canvasTexture(256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(220, 236, 255, 0.52)');
    g.addColorStop(0.45, 'rgba(155, 190, 232, 0.22)');
    g.addColorStop(1, 'rgba(120, 160, 210, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    list(28, (i) => {
      const y = 34 + rand(i) * 188;
      const w = 18 + (1 - Math.abs(y - 128) / 100) * 90 * (0.4 + rand(i + 20) * 0.6);
      ctx.fillStyle = 'rgba(235, 245, 255, 0.26)';
      ctx.fillRect(s / 2 - w / 2 + (rand(i + 5) - 0.5) * 18, y, w, 2 + rand(i + 9) * 3);
    });
  }), []);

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

  useFrame(({ clock }, dt) => {
    const n = night.value;
    const speed = 0.08 - n * 0.025;
    dayTexture.offset.y += dt * speed;
    nightTexture.offset.y += dt * speed;
    if (bankMat.current) bankMat.current.color.copy(BANK_DAY).lerp(BANK_NIGHT, n);
    basinMats.current.forEach((m, i) => { if (m) m.color.copy(BASIN_DAY[i]).lerp(BASIN_NIGHT[i], n); });
    if (nightWaterRef.current && nightWaterMat.current) {
      nightWaterRef.current.visible = n > 0.002;
      nightWaterMat.current.opacity = n;
    }
    if (shimmerMat.current) {
      shimmerMat.current.visible = n > 0.002;
      shimmerMat.current.material.opacity = n * (0.85 + Math.sin(clock.elapsedTime * 0.9) * 0.15);
    }
  });

  return <group position={[0, -2.94, 0]}>
    {[0, 1, 2].map((i) => <mesh key={i} geometry={basin[i]} position={[-7, [-0.04, 0, 0.004][i], -25]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshBasicMaterial ref={(el) => { basinMats.current[i] = el; }} color={BASIN_DAY[i]} />
    </mesh>)}
    <mesh ref={shimmerMat} position={[-6.6, 0.015, -25]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <planeGeometry args={[10, 8.5]} />
      <meshBasicMaterial map={moonReflect} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
    <mesh geometry={bank} position={[0, -0.02, 0]}><meshBasicMaterial ref={bankMat} color={BANK_DAY} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={water} position={[0, 0.012, 0]}><meshBasicMaterial map={dayTexture} side={THREE.DoubleSide} /></mesh>
    <mesh ref={nightWaterRef} geometry={water} position={[0, 0.014, 0]} visible={false}>
      <meshBasicMaterial ref={nightWaterMat} map={nightTexture} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  </group>;
}

const ROCK_DAY = [new THREE.Color('#a59a8b'), new THREE.Color('#8b8580')];
const ROCK_NIGHT = [new THREE.Color('#5a6b80'), new THREE.Color('#47566b')];

export function Rocks() {
  const mats = useRef([]);
  const rocks = useMemo(() => [
    ...list(26, (i) => { const a = rand(i) * 6.28; return [-7 + Math.cos(a) * 10, -2.85, -25 + Math.sin(a) * 6.2, 0.25 + rand(i + 30) * 0.55]; }),
    ...list(10, (i) => [-8.5 + rand(i + 60) * 5, -2.85, -7 - rand(i + 70) * 7, 0.2 + rand(i + 80) * 0.35]),
    [-3.4, 0.05, -1.2, 0.34], [-3.9, 0.03, -0.9, 0.2], [3.2, 0.05, -1.25, 0.38], [3.7, 0.03, -0.85, 0.22], [2.7, 0.02, 1.2, 0.18],
  ], []);
  useFrame(() => {
    const n = night.value;
    mats.current.forEach((m, i) => {
      if (!m) return;
      const k = i % 3 ? 1 : 0;
      m.color.copy(ROCK_DAY[k]).lerp(ROCK_NIGHT[k], n);
    });
  });
  return rocks.map(([x, y, z, s], i) => <mesh key={i} position={[x, y, z]} rotation={[0, i, 0]} scale={[s, s * 0.65, s * 0.85]}>
    <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial ref={(el) => { mats.current[i] = el; }} color={i % 3 ? '#8b8580' : '#a59a8b'} flatShading roughness={1} />
  </mesh>);
}

const BIRD_DAY = new THREE.Color('#4d3a45'), BIRD_NIGHT = new THREE.Color('#213047');

export function Birds() {
  const flock = useRef();
  const mats = useRef([]);
  const wing = useMemo(() => mesh([0, 0.1, 0, 0, -0.1, 0, 0.75, 0.02, 0], [0, 1, 2]), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const n = night.value;
    flock.current.position.set(((t * 1.4 + 38) % 90) - 45, 10.5 + Math.sin(t * 0.3) * 0.6, -45);
    flock.current.children.forEach((bird, i) => {
      const flap = Math.sin(t * 5 + i * 0.8) * 0.55;
      bird.children[0].rotation.z = flap;
      bird.children[1].rotation.z = Math.PI - flap;
    });
    mats.current.forEach((m) => {
      if (!m) return;
      m.color.copy(BIRD_DAY).lerp(BIRD_NIGHT, n);
      m.opacity = 1 - n * 0.62;
    });
  });
  return <group ref={flock}>
    {list(11, (i) => {
      const rank = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
      return <group key={i} position={[-rank * 1.5, side * rank * 0.55, rand(i) * 2]}>
        {[0, 1].map((w) => <mesh key={w} geometry={wing}>
          <meshBasicMaterial ref={(el) => { mats.current[i * 2 + w] = el; }} color="#4d3a45" transparent opacity={1} side={THREE.DoubleSide} fog={false} />
        </mesh>)}
      </group>;
    })}
  </group>;
}

const STAR_VERT = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uDpr;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec3 dir = normalize(position);
    float horizon = smoothstep(0.06, 0.25, dir.y);
    float moonAvoid = 1.0 - smoothstep(0.9905, 0.997, dot(dir, vec3(${MOON_DIR.x.toFixed(4)}, ${MOON_DIR.y.toFixed(4)}, ${MOON_DIR.z.toFixed(4)})));
    float twinkle = 0.62 + 0.38 * sin(uTime * (0.7 + fract(aPhase) * 0.9) + aPhase * 6.2831);
    vAlpha = horizon * moonAvoid * twinkle;
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uDpr * (0.9 + 0.2 * twinkle);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAG = `
  uniform float uNight;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float glow = 1.0 - smoothstep(0.05, 0.5, d);
    float core = 1.0 - smoothstep(0.0, 0.22, d);
    float alpha = (glow * 0.65 + core * 0.45) * vAlpha * uNight;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

export function Stars() {
  const ref = useRef();
  const mat = useRef();
  const { gl } = useThree();
  const geometry = useMemo(() => {
    const count = 340;
    const pos = [], sizes = [], phases = [], colors = [];
    const palette = [new THREE.Color('#eef5ff'), new THREE.Color('#cfe0ff'), new THREE.Color('#fff5e4')];
    for (let i = 0; i < count; i += 1) {
      const az = (rand(i * 3 + 1) - 0.5) * Math.PI * 1.45;
      const el = 0.07 + Math.pow(rand(i * 3 + 2), 0.85) * 0.82;
      const r = 140;
      const x = Math.sin(az) * Math.cos(el) * r;
      const y = Math.sin(el) * r;
      const z = -Math.cos(az) * Math.cos(el) * r;
      pos.push(x, y, z);
      const bright = rand(i * 7 + 5);
      sizes.push(bright > 0.92 ? 4.4 + rand(i + 11) * 1.8 : 1.9 + rand(i + 13) * 2.0);
      phases.push(rand(i * 5 + 3));
      const c = palette[i % palette.length];
      colors.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 }, uDpr: { value: 1 } }), []);
  useFrame(({ clock }) => {
    if (!ref.current || !mat.current) return;
    ref.current.visible = night.value > 0.004;
    mat.current.uniforms.uTime.value = clock.elapsedTime;
    mat.current.uniforms.uNight.value = night.value;
    mat.current.uniforms.uDpr.value = gl.getPixelRatio();
  });
  return <points ref={ref} geometry={geometry} visible={false} frustumCulled={false}>
    <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={STAR_VERT} fragmentShader={STAR_FRAG} transparent depthWrite={false} fog={false} />
  </points>;
}

const FIREFLY_VERT = `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uDpr;
  varying float vGlow;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.28 + aPhase * 6.28) * 0.45 + sin(uTime * 0.13 + aPhase * 11.0) * 0.25;
    p.y += sin(uTime * 0.42 + aPhase * 9.1) * 0.26;
    p.z += cos(uTime * 0.24 + aPhase * 5.3) * 0.35;
    vGlow = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.75 + fract(aPhase) * 0.85) + aPhase * 17.0), 2.2);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * uDpr * (18.0 / max(-mv.z, 1.0));
    gl_Position = projectionMatrix * mv;
  }
`;

const FIREFLY_FRAG = `
  uniform float uNight;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float halo = 1.0 - smoothstep(0.0, 0.5, d);
    float core = 1.0 - smoothstep(0.0, 0.2, d);
    float alpha = (halo * 0.62 + core * 0.95) * vGlow * uNight;
    if (alpha < 0.008) discard;
    vec3 col = mix(vec3(1.0, 0.58, 0.08), vec3(1.0, 0.88, 0.34), core);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

export function Fireflies() {
  const ref = useRef();
  const mat = useRef();
  const { gl } = useThree();
  const geometry = useMemo(() => {
    const count = 43;
    const pos = [], phases = [], sizes = [];
    for (let i = 0; i < count; i += 1) {
      const spread = (rand(i * 4 + 1) - 0.5) * 12;
      const x = Math.abs(spread) < 1.1 ? (spread < 0 ? -1.4 - rand(i) * 2.5 : 1.4 + rand(i) * 2.5) : spread;
      const y = 0.45 + rand(i * 4 + 2) * 3.1;
      const z = -2.6 + rand(i * 4 + 3) * 4.4;
      pos.push(x, y, z);
      phases.push(rand(i * 7 + 2));
      sizes.push(2.8 + rand(i * 5 + 9) * 2.4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 }, uDpr: { value: 1 } }), []);
  useFrame(({ clock }) => {
    if (!ref.current || !mat.current) return;
    ref.current.visible = night.value > 0.004;
    mat.current.uniforms.uTime.value = clock.elapsedTime;
    mat.current.uniforms.uNight.value = night.value;
    mat.current.uniforms.uDpr.value = gl.getPixelRatio();
  });
  return <points ref={ref} geometry={geometry} visible={false} frustumCulled={false}>
    <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={FIREFLY_VERT} fragmentShader={FIREFLY_FRAG} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
  </points>;
}
