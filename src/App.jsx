import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { rand, list, damp, canvasTexture, night, MOON_DIR } from './scene/utils';
import Couple from './scene/Couple';
import { SnowPeaks, River, Rocks, Birds, Stars, Fireflies } from './scene/Scenery';
import Keepsakes from './scene/Keepsakes';
import Memories from './memories/Memories';
import { music, tracks } from './music/player';

/* ---------- breeze ---------- */
const wind = { value: 0 };
const sway = (amount) => ({
  onBeforeCompile: (shader) => {
    shader.uniforms.uTime = wind;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float phase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z;
      transformed.x += (sin(uTime * 1.3 + phase) + 0.35 * sin(uTime * 3.0 + phase * 2.3)) * (${amount});`);
  },
  customProgramCacheKey: () => amount,
});

function Instances({ items, geometry, children }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    items.forEach(({ p, s, r = 0, c }, i) => {
      o.position.set(...p);
      o.rotation.z = r;
      o.scale.set(s[0], s[1], 1);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
      ref.current.setColorAt(i, new THREE.Color(c));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, undefined, items.length]} frustumCulled={false}>{children}</instancedMesh>;
}

/* ---------- sky and hazy ridges ---------- */
function Sky() {
  const mat = useRef();
  const uniforms = useMemo(() => ({
    low: { value: new THREE.Color('#ffdfc0') },
    mid: { value: new THREE.Color('#f6b296') },
    high: { value: new THREE.Color('#c79a9e') },
    nLow: { value: new THREE.Color('#567194') },
    nMid: { value: new THREE.Color('#273d5e') },
    nHigh: { value: new THREE.Color('#121e36') },
    uMoonDir: { value: MOON_DIR.clone() },
    uNight: { value: 0 },
    uTime: { value: 0 },
  }), []);
  useFrame(({ clock }) => {
    if (!mat.current) return;
    mat.current.uniforms.uNight.value = night.value;
    mat.current.uniforms.uTime.value = clock.elapsedTime;
  });
  return <mesh>
    <sphereGeometry args={[150, 32, 24]} />
    <shaderMaterial ref={mat} side={THREE.BackSide} depthWrite={false}
      uniforms={uniforms}
      vertexShader="varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"
      fragmentShader={`uniform vec3 low, mid, high, nLow, nMid, nHigh, uMoonDir;
        uniform float uNight, uTime;
        varying vec3 vDir;
        void main(){
          float y = vDir.y;
          float cloud = smoothstep(0.55, 1.0, sin(vDir.x*9.0 + sin(y*40.0)*1.5) * sin(y*55.0 + vDir.x*6.0)) * smoothstep(0.1, 0.22, y);
          vec3 dayCol = mix(low, mid, smoothstep(0.02, 0.17, y));
          dayCol = mix(dayCol, high, smoothstep(0.17, 0.45, y));
          dayCol = mix(dayCol, low, cloud * 0.5);
          float s = max(dot(vDir, normalize(vec3(-0.5, 0.2, -1.0))), 0.0);
          dayCol += vec3(1.0, 0.62, 0.28) * (pow(s, 300.0) * 0.9 + pow(s, 18.0) * 0.3);

          float m = dot(vDir, uMoonDir);
          float nightCloud = smoothstep(0.45, 1.0, sin(vDir.x * 7.5 + uTime * 0.016 + sin(y * 34.0) * 1.4) * sin(y * 46.0 + vDir.x * 5.2)) * smoothstep(0.08, 0.22, y);
          vec3 nightCol = mix(nLow, nMid, smoothstep(0.01, 0.20, y));
          nightCol = mix(nightCol, nHigh, smoothstep(0.20, 0.54, y));
          vec3 cloudTint = mix(vec3(0.03, 0.06, 0.13), vec3(0.27, 0.39, 0.58), pow(max(m, 0.0), 10.0));
          nightCol = mix(nightCol, cloudTint, nightCloud * 0.30);

          float haloOuter = pow(max(m, 0.0), 15.0) * 0.14;
          float haloInner = pow(max(m, 0.0), 150.0) * 0.36;
          nightCol += vec3(0.58, 0.72, 0.92) * haloOuter + vec3(0.84, 0.91, 1.0) * haloInner;

          float moonDisc = smoothstep(0.99924, 0.99940, m);
          vec2 mp = (vDir.xy - uMoonDir.xy) * 28.0;
          float maria = 0.86 + 0.14 * sin(mp.x * 2.7 + sin(mp.y * 2.1)) * cos(mp.y * 2.4 - mp.x * 1.3);
          float limb = 0.90 + 0.10 * (1.0 - smoothstep(0.0, 1.0, length(mp)));
          vec3 moonCol = vec3(0.97, 0.985, 1.0) * maria * limb;
          nightCol = mix(nightCol, moonCol, moonDisc * smoothstep(0.01, 0.06, y) * (1.0 - nightCloud * 0.12));

          gl_FragColor = vec4(mix(dayCol, nightCol, uNight), 1.0);
          #include <colorspace_fragment>
        }`} />
  </mesh>;
}

const RIDGE_VERT = `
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

const RIDGE_FRAG = `
  uniform float uNight;
  varying vec3 vDay;
  varying vec3 vNight;
  void main() {
    gl_FragColor = vec4(mix(vDay, vNight, uNight), 1.0);
    #include <colorspace_fragment>
  }
`;

function Ridge({ z, dip, rise, spread, top, nightTop, nightMist = '#364d6b', seed, trees = 0 }) {
  const mat = useRef();
  const geometry = useMemo(() => {
    const pos = [], col = [], nCol = [], index = [];
    const a = new THREE.Color(top), mist = new THREE.Color('#dfbdb0');
    const na = new THREE.Color(nightTop), nm = new THREE.Color(nightMist);
    for (let i = 0; i <= 500; i += 1) {
      const x = -100 + i * 0.4;
      const h = dip + rise * Math.min(1.15, Math.pow(Math.abs(x + 2) / spread, 1.25))
        + Math.sin(x * 0.13 + seed) * 1.1 + Math.sin(x * 0.37 + seed * 2) * 0.45 + Math.sin(x * 1.3 + seed) * 0.1
        + trees * rand(i + seed);
      pos.push(x, h, 0, x, -4, 0);
      const fade = a.clone().lerp(mist, 0.7);
      const nFade = na.clone().lerp(nm, 0.7);
      col.push(a.r, a.g, a.b, fade.r, fade.g, fade.b);
      nCol.push(na.r, na.g, na.b, nFade.r, nFade.g, nFade.b);
      if (i < 500) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('nightColor', new THREE.Float32BufferAttribute(nCol, 3));
    g.setIndex(index);
    return g;
  }, [dip, rise, spread, top, nightTop, nightMist, seed, trees]);
  const uniforms = useMemo(() => ({ uNight: { value: 0 } }), []);
  useFrame(() => { if (mat.current) mat.current.uniforms.uNight.value = night.value; });
  return <mesh geometry={geometry} position={[0, 0, z]}>
    <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={RIDGE_VERT} fragmentShader={RIDGE_FRAG} side={THREE.DoubleSide} />
  </mesh>;
}

/* ---------- trees and grass ---------- */
const VEG_DAY = new THREE.Color('#ffffff');
const FOLIAGE_NIGHT = new THREE.Color('#7ca3c4');
const GRASS_NIGHT = new THREE.Color('#82a9c9');

function Vegetation() {
  const foliageMat = useRef();
  const grassMat = useRef();
  const card = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const blade = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
    return g;
  }, []);
  const leaf = useMemo(() => canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#fff';
    list(110, (i) => {
      const a = rand(i) * 6.28, r = Math.sqrt(rand(i + 40)) * 54;
      ctx.beginPath(); ctx.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 8, 4, rand(i + 80) * 3.14, 0, 6.28); ctx.fill();
    });
  }), []);

  const { foliage, grass } = useMemo(() => {
    const foliage = [], grass = [];
    // large framing tree on the left
    [[-5.9, 5.3], [-4.6, 5.9], [-6.8, 3.9], [-5, 4.1], [-7, 6], [-3.7, 5.6], [-6.3, 2.6]].forEach(([x, y], k) => list(75, (i) => {
      const n = k * 100 + i, s = 0.25 + rand(n + 3) * 0.3;
      foliage.push({ p: [x + (rand(n) - 0.5) * 1.8, y + (rand(n + 1) - 0.5) * 1.1, -3 + rand(n + 2) * 0.6], s: [s, s], r: rand(n + 4) * 6, c: ['#323a24', '#45472a', '#5b4c2b'][n % 3] });
    }));
    // trees across the valley floor, kept clear of the river
    list(220, (i) => {
      const x = (rand(i + 500) - 0.5) * 70, z = -13 - rand(i + 900) * 37;
      if (((x + 7) / 11) ** 2 + ((z + 25) / 8) ** 2 < 1 || (x > -11 && x < 0) || (x > 5 && x < 16 && z > -30 && i % 4)) return;
      const h = 1.2 + rand(i + 1300) * 2;
      list(7, (j) => {
        const n = i * 7 + j;
        foliage.push({ p: [x + (rand(n) - 0.5) * h * 0.5, -3 + h * (0.3 + j * 0.11), z + rand(n + 2) * 0.3], s: [h * (0.75 - j * 0.05), h * 0.65], r: rand(n + 3) * 6, c: ['#48573c', '#5c6844', '#3d4c38'][i % 3] });
      });
    });
    list(2600, (i) => grass.push({ p: [(rand(i) - 0.5) * 18, 0, -2.2 + rand(i + 1) * 8], s: [0.04, 0.06 + rand(i + 2) * 0.1], r: (rand(i + 3) - 0.5) * 0.5, c: ['#678245', '#7a9150', '#526c38'][i % 3] }));
    list(700, (i) => {
      const x = (rand(i + 7) - 0.5) * 18;
      grass.push({ p: [x, 0, -2.35 + rand(i + 8) * 0.45], s: [0.055, 0.15 + rand(i + 9) * 0.4 * Math.abs(Math.sin(x * 1.7))], r: (rand(i + 10) - 0.5) * 0.7, c: i % 2 ? '#566d38' : '#7d8c4c' });
    });
    return { foliage, grass };
  }, []);

  useFrame(() => {
    const n = night.value;
    if (foliageMat.current) foliageMat.current.color.copy(VEG_DAY).lerp(FOLIAGE_NIGHT, n);
    if (grassMat.current) grassMat.current.color.copy(VEG_DAY).lerp(GRASS_NIGHT, n);
  });

  return <>
    <Instances items={foliage} geometry={card}><meshBasicMaterial ref={foliageMat} map={leaf} alphaTest={0.5} side={THREE.DoubleSide} {...sway('0.05')} /></Instances>
    <Instances items={grass} geometry={blade}><meshBasicMaterial ref={grassMat} side={THREE.DoubleSide} {...sway('position.y * position.y * 0.45')} /></Instances>
  </>;
}

function Falling() {
  const ref = useRef();
  const mat = useRef();
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const n = night.value;
    ref.current.visible = n < 0.99;
    if (mat.current) mat.current.opacity = 1 - n;
    list(22, (i) => {
      o.position.set(((t * (0.35 + rand(i) * 0.4) + rand(i + 1) * 16) % 16) - 8, 0.4 + rand(i + 2) * 3.8 + Math.sin(t + i) * 0.25, -2 + rand(i + 3) * 3);
      o.rotation.set(t + i, t * 1.3 + i, i);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, 22]} frustumCulled={false}>
    <circleGeometry args={[0.035, 6]} /><meshBasicMaterial ref={mat} color="#c9864f" transparent opacity={1} side={THREE.DoubleSide} />
  </instancedMesh>;
}

/* ---------- bench and fence ---------- */
function Wood({ p, s, c = '#7a4a2e' }) {
  return <mesh position={p}><boxGeometry args={s} /><meshStandardMaterial color={c} roughness={0.75} /></mesh>;
}

function Bench() {
  return <group>
    {[-0.28, -0.03, 0.22].map((z) => <Wood key={z} p={[0, 0.68, z]} s={[3.3, 0.08, 0.22]} />)}
    <Wood p={[0, 1.4, 0.39]} s={[3.35, 0.13, 0.09]} c="#8b5836" />
    <Wood p={[0, 0.86, 0.39]} s={[3.3, 0.09, 0.08]} />
    {list(9, (i) => <Wood key={i} p={[-0.96 + i * 0.24, 1.12, 0.39]} s={[0.09, 0.48, 0.05]} />)}
    {[-1.67, 1.67].map((x) => <group key={x}>
      <Wood p={[x, 0.75, 0.39]} s={[0.12, 1.5, 0.12]} />
      <Wood p={[x, 0.5, -0.34]} s={[0.12, 1, 0.12]} />
      <Wood p={[x, 1.02, 0]} s={[0.17, 0.08, 0.9]} c="#8b5836" />
    </group>)}
  </group>;
}

function Fence() {
  return <group position={[0, 0, -1.8]}>
    {[-8.2, -5.9, -3.6, -1.3, 1.3, 3.6, 5.9, 8.2].map((x) => <Wood key={x} p={[x, 0.55, 0]} s={[0.17, 1.1, 0.17]} c="#5e3426" />)}
    {[0.55, 0.9].map((y) => <Wood key={y} p={[0, y, 0]} s={[18, 0.09, 0.09]} c="#6d3d2b" />)}
  </group>;
}

/* ---------- scene ---------- */
const FOG_DAY = new THREE.Color('#d8b3a6'), FOG_NIGHT = new THREE.Color('#3b516e');
const HEMI_SKY_DAY = new THREE.Color('#ffd9c2'), HEMI_SKY_NIGHT = new THREE.Color('#a8c4e8');
const HEMI_GND_DAY = new THREE.Color('#3d4a30'), HEMI_GND_NIGHT = new THREE.Color('#1d2c3a');
const KEY_DAY = new THREE.Color('#ffaa70'), KEY_NIGHT = new THREE.Color('#c8ddff');
const FILL_DAY = new THREE.Color('#ffe3cc'), FILL_NIGHT = new THREE.Color('#aac5ea');
const VALLEY_DAY = new THREE.Color('#7d8d58'), VALLEY_NIGHT = new THREE.Color('#233443');
const LAWN_DAY = new THREE.Color('#526b36'), LAWN_NIGHT = new THREE.Color('#324844');

function Rig({ pose, scenery }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(Math.max(0.364, 0.26 * size.height / size.width))) * 2;
    camera.updateProjectionMatrix();
  }, [camera, size]);
  useFrame((_, dt) => {
    wind.value += dt;
    night.value = damp(night.value, scenery === 'moonlight' ? 1 : 0, 2.2, dt);
    camera.position.z = damp(camera.position.z, pose === 'hug' ? 6.8 : 7.7, 1.6, dt);
    camera.lookAt(0, 2.34, 0);
  });
  return null;
}

function World() {
  const fogRef = useRef();
  const hemiRef = useRef();
  const keyRef = useRef();
  const fillRef = useRef();
  const valleyMat = useRef();
  const lawnMat = useRef();

  useFrame(() => {
    const n = night.value;
    if (fogRef.current) fogRef.current.color.copy(FOG_DAY).lerp(FOG_NIGHT, n);
    if (hemiRef.current) {
      hemiRef.current.color.copy(HEMI_SKY_DAY).lerp(HEMI_SKY_NIGHT, n);
      hemiRef.current.groundColor.copy(HEMI_GND_DAY).lerp(HEMI_GND_NIGHT, n);
      hemiRef.current.intensity = THREE.MathUtils.lerp(1.9, 1.35, n);
    }
    if (keyRef.current) {
      keyRef.current.color.copy(KEY_DAY).lerp(KEY_NIGHT, n);
      keyRef.current.intensity = THREE.MathUtils.lerp(2.0, 1.45, n);
      keyRef.current.position.set(
        THREE.MathUtils.lerp(-6, -2.5, n),
        THREE.MathUtils.lerp(5, 7.5, n),
        THREE.MathUtils.lerp(-5, -8, n),
      );
    }
    if (fillRef.current) {
      fillRef.current.color.copy(FILL_DAY).lerp(FILL_NIGHT, n);
      fillRef.current.intensity = THREE.MathUtils.lerp(0.6, 0.78, n);
    }
    if (valleyMat.current) valleyMat.current.color.copy(VALLEY_DAY).lerp(VALLEY_NIGHT, n);
    if (lawnMat.current) lawnMat.current.color.copy(LAWN_DAY).lerp(LAWN_NIGHT, n);
  });

  return <>
    <fog ref={fogRef} attach="fog" args={['#d8b3a6', 16, 75]} />
    <hemisphereLight ref={hemiRef} args={['#ffd9c2', '#3d4a30', 1.9]} />
    <directionalLight ref={keyRef} position={[-6, 5, -5]} intensity={2} color="#ffaa70" />
    <directionalLight ref={fillRef} position={[3, 4, 6]} intensity={0.6} color="#ffe3cc" />
    <Sky />
    <Stars />
    <SnowPeaks />
    <Birds />
    <Rocks />
    <Ridge z={-90} dip={3} rise={6} spread={45} top="#d99c99" nightTop="#4a6384" nightMist="#425978" seed={1} />
    <Ridge z={-70} dip={0.5} rise={11} spread={48} top="#b58791" nightTop="#3a5170" nightMist="#394f6e" seed={4} />
    <Ridge z={-55} dip={-3} rise={13} spread={34} top="#877381" nightTop="#2b3f5b" nightMist="#324764" seed={2} />
    <Ridge z={-43} dip={-5} rise={10} spread={24} top="#5d6055" nightTop="#203347" nightMist="#2b3f57" seed={6} trees={0.6} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3, -35]}><planeGeometry args={[220, 70]} /><meshBasicMaterial ref={valleyMat} color="#7d8d58" /></mesh>
    <River />
    {/* the lawn: a raised overlook above the valley */}
    <mesh position={[0, -1.55, 3.3]}><boxGeometry args={[40, 3.1, 11.4]} /><meshStandardMaterial ref={lawnMat} color="#526b36" roughness={1} /></mesh>
    <Wood p={[0, 0.01, 0]} s={[4.1, 0.04, 1.2]} c="#8d806c" />
    {[[-5.9, -3, 0.24], [-5.1, -3.1, 0.14]].map(([x, z, r]) => <mesh key={x} position={[x, 1, z]} rotation={[0, 0, r * -0.3]}>
      <cylinderGeometry args={[r * 0.6, r, 8, 9]} /><meshStandardMaterial color="#3b2a20" roughness={1} />
    </mesh>)}
    <Vegetation />
    <Fence />
    <Bench />
    <Falling />
    <Fireflies />
  </>;
}

function SceneryIcon({ moonlight }) {
  return moonlight ? (
    <svg className="scenery-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8Z" />
    </svg>
  ) : (
    <svg className="scenery-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2.5 12h2M19.5 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
    </svg>
  );
}

export default function App() {
  const [pose, setPose] = useState('together');
  const [scenery, setScenery] = useState('sunset');
  const [open, setOpen] = useState(null);
  const [trackIndex, setTrackIndex] = useState(-1);
  const isMoonlight = scenery === 'moonlight';

  useEffect(() => () => { music.stop(); }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isMoonlight ? '#1b2b44' : '#f2b68e');
  }, [isMoonlight]);

  const currentTrack = trackIndex >= 0 ? tracks[trackIndex] : null;
  const nextTrack = trackIndex < tracks.length - 1 ? tracks[trackIndex + 1] : null;
  const musicHint = !currentTrack
    ? (nextTrack ? `Play "${nextTrack.name}"` : 'Play music')
    : nextTrack
      ? `Playing "${currentTrack.name}" — click for "${nextTrack.name}"`
      : `Playing "${currentTrack.name}" — click to turn off`;

  const cycleMusic = () => {
    music.cycle().then(setTrackIndex);
  };

  const toggleScenery = () => {
    setScenery((s) => (s === 'sunset' ? 'moonlight' : 'sunset'));
  };

  const sceneryHint = isMoonlight ? 'Switch to Sunset scenery' : 'Switch to Moonlight scenery';

  return <main className="experience" data-scenery={scenery}>
    <Canvas flat dpr={[1, 1.75]} camera={{ position: [0, 2.9, 7.7], fov: 40, far: 400 }}>
      <Rig pose={pose} scenery={scenery} /><World /><Couple pose={pose} /><Keepsakes onOpen={setOpen} />
    </Canvas>
    <header className="topbar"><div className="brand-mark">♡</div><div><p className="eyebrow">A LITTLE PLACE FOR TWO</p><h1>Our Little World</h1></div></header>
    <nav className="pose-selector" aria-label="Controls">
      {[['together', 'Together'], ['hug', 'Hug']].map(([value, label]) => <button key={value} type="button" aria-pressed={pose === value} onClick={() => setPose(value)}>{label}</button>)}
      <span className="nav-divider" aria-hidden="true" />
      <button type="button" className="scenery-btn" aria-pressed={isMoonlight} aria-label={sceneryHint} title={sceneryHint} onClick={toggleScenery}>
        <SceneryIcon moonlight={isMoonlight} />
        <span className="scenery-label">{isMoonlight ? 'Moonlight' : 'Sunset'}</span>
      </button>
      {tracks.length > 0 && <>
        <button type="button" className="music-btn" aria-pressed={Boolean(currentTrack)} aria-label={musicHint} title={musicHint} onClick={cycleMusic}>
          <span className="music-bars" aria-hidden="true"><i /><i /><i /></span>
          <span className="music-label">{currentTrack ? currentTrack.name : 'Music'}</span>
        </button>
      </>}
    </nav>
    {open && <Memories type={open} onClose={() => setOpen(null)} />}
    <div className="scene-caption">
      <span className="tiny-line" />
      <p>{isMoonlight ? 'Under the quiet moon' : 'Somewhere in the mountains'}</p>
      <span className="caption-subtitle">Just you, me, and a little quiet.</span>
    </div>
    <div className="bottom-note">Take a breath. Stay a while. <span>♡</span></div>
  </main>;
}
