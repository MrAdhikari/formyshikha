import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { damp, list } from './utils';

const POSES = {
  together: { boy: { x: -0.43, lean: -0.05, yaw: -0.55, tilt: -0.08, drop: 0 }, girl: { x: 0.43, lean: 0.09, yaw: 0.2, tilt: 0.24, drop: 0.03 } },
  hug: { boy: { x: -0.35, lean: -0.09, yaw: -0.9, tilt: -0.22, drop: 0 }, girl: { x: 0.35, lean: 0.16, yaw: 0.6, tilt: 0.42, drop: 0.12 } },
};
const BODY = [[0.001, -0.04], [0.5, 0], [0.45, 0.25], [0.39, 0.55], [0.41, 0.76], [0.31, 0.93], [0.12, 1.01], [0.001, 1.02]].map(([x, y]) => new THREE.Vector2(x, y));
const HIS_ARM = [[-0.14, 1.6, 0.14], [0.12, 1.56, 0.28], [0.42, 1.54, 0.27], [0.62, 1.57, 0.13], [0.66, 1.56, -0.06]];

function Mat({ c, m = 0 }) { return <meshStandardMaterial color={c} roughness={m ? 0.35 : 0.85} metalness={m} />; }
function Ball({ p = [0, 0, 0], r, c, s = 1, m }) {
  return <mesh position={p} scale={s}><sphereGeometry args={[r, 20, 16]} /><Mat c={c} m={m} /></mesh>;
}
function Box({ p, s, c }) {
  return <mesh position={p}><boxGeometry args={s} /><Mat c={c} /></mesh>;
}

function HisHead() {
  return <>
    <Ball r={0.215} s={[0.95, 1.08, 0.95]} c="#b67f5c" />
    <Ball p={[0, -0.01, -0.21]} r={0.04} c="#b67f5c" />
    <Ball p={[0, 0.07, 0.055]} r={0.228} s={[1.02, 0.96, 1]} c="#151112" />
    {[[-0.1, 0.24, -0.07, 0.1], [0.02, 0.28, -0.08, 0.115], [0.12, 0.25, -0.02, 0.1], [-0.02, 0.26, 0.08, 0.12]].map(([x, y, z, r]) => <Ball key={x} p={[x, y, z]} r={r} c="#151112" />)}
    {[-1, 1].map((d) => <group key={d}>
      <Ball p={[d * 0.21, -0.02, 0]} r={0.05} s={[0.5, 1, 0.8]} c="#b67f5c" />
      <Ball p={[d * 0.24, -0.06, 0]} r={0.012} c="#f2f2f2" m={0.6} />
      <mesh position={[d * 0.085, 0.015, -0.218]}><torusGeometry args={[0.062, 0.013, 8, 24]} /><Mat c="#6b4b2b" /></mesh>
      <mesh position={[d * 0.085, 0.015, -0.219]} rotation={[0, Math.PI, 0]}><circleGeometry args={[0.058, 20]} /><Mat c="#9aa3a6" m={0.6} /></mesh>
      <Box p={[d * 0.2, 0.02, -0.11]} s={[0.014, 0.018, 0.21]} c="#6b4b2b" />
    </group>)}
    <Box p={[0, 0.03, -0.222]} s={[0.045, 0.012, 0.012]} c="#6b4b2b" />
    <Ball p={[0, -0.08, -0.2]} r={0.028} s={[2.3, 0.55, 0.8]} c="#1c1513" />
    <Ball p={[0, -0.17, -0.14]} r={0.07} s={[1.35, 0.75, 0.9]} c="#241b18" />
  </>;
}

function HerHead() {
  const hair = '#3a1520';
  return <>
    <Ball r={0.205} s={[0.95, 1.08, 0.95]} c="#cb936f" />
    <Ball p={[0, -0.02, -0.2]} r={0.032} c="#cb936f" />
    <Ball p={[0.028, -0.035, -0.228]} r={0.008} c="#ffd777" m={0.6} />
    <Ball p={[0, 0.07, -0.19]} r={0.01} c="#3a1418" />
    <Ball p={[0, 0.05, 0.05]} r={0.228} c={hair} />
    <Ball p={[0, -0.18, 0.11]} r={0.22} s={[1.05, 1.5, 0.62]} c={hair} />
    {[-1, 1].map((d) => <group key={d}>
      <Ball p={[d * 0.2, -0.03, 0]} r={0.045} s={[0.5, 1, 0.8]} c="#cb936f" />
      <Ball p={[d * 0.232, -0.08, -0.02]} r={0.018} c="#e2ad45" m={0.5} />
      <mesh position={[d * 0.232, -0.135, -0.02]}><coneGeometry args={[0.042, 0.065, 14]} /><Mat c="#e2ad45" m={0.5} /></mesh>
    </group>)}
  </>;
}

function Person({ role, pose }) {
  const man = role === 'boy';
  const body = useRef(), head = useRef();
  const x = man ? -0.43 : 0.43;
  const cloth = man ? '#1f332d' : '#b51235';
  const sleeve = man ? '#1f332d' : '#c9a15c';

  useFrame(({ clock }, dt) => {
    const to = POSES[pose][role], b = body.current, h = head.current;
    b.position.x = damp(b.position.x, to.x, 2.2, dt);
    b.rotation.z = damp(b.rotation.z, to.lean, 2.2, dt);
    b.scale.y = 1 + Math.sin(clock.elapsedTime * 1.4 + (man ? 0 : 1)) * 0.006;
    h.position.y = damp(h.position.y, 1.2 - to.drop, 1.8, dt);
    h.rotation.y = damp(h.rotation.y, to.yaw, 1.8, dt);
    h.rotation.z = damp(h.rotation.z, to.tilt, 1.8, dt);
  });

  return <>
    <group ref={body} position={[x, 0.72, 0]}>
      <mesh scale={[man ? 1 : 0.94, 1, 0.62]}><latheGeometry args={[BODY, 32]} /><Mat c={cloth} /></mesh>
      {[-1, 1].map((d) => <mesh key={d} position={[d * (man ? 0.41 : 0.38), 0.55, 0]} rotation={[0, 0, d * 0.13]}>
        <capsuleGeometry args={[0.085, 0.42, 4, 10]} /><Mat c={sleeve} />
      </mesh>)}
      <mesh position={[0, 1.03, 0]}><cylinderGeometry args={[0.085, 0.095, 0.14, 16]} /><Mat c={man ? '#b67f5c' : '#cb936f'} /></mesh>
      <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.11, 0.035, 8, 24]} /><Mat c={man ? '#d8ccbd' : '#c9a15c'} /></mesh>
      {!man && <>
        {[-1, 1].map((d) => <Ball key={d} p={[d * 0.27, 0.79, 0]} r={0.15} s={[1, 1, 0.75]} c={sleeve} />)}
        <group position={[0.02, 0.6, 0.262]} rotation={[0, 0, -0.6]}>
          <Box p={[0, 0, 0]} s={[0.24, 0.86, 0.025]} c="#c91940" />
          <Box p={[0.12, 0, 0.003]} s={[0.022, 0.86, 0.028]} c="#e2ad45" />
        </group>
      </>}
      <group ref={head} position={[0, 1.2, 0]}>{man ? <HisHead /> : <HerHead />}</group>
    </group>
    {[-0.14, 0.14].map((d) => <Box key={d} p={[x * 0.93 + d, 0.34, -0.42]} s={[0.17, 0.68, 0.18]} c={man ? '#23262b' : '#8d0f2a'} />)}
  </>;
}

/* an arm that reaches around the other person during the hug */
function Reach({ pose, points, cloth, skin }) {
  const hand = useRef(), amount = useRef(0);
  const [curve, tube] = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(c, 40, 0.072, 10);
    g.setDrawRange(0, 0);
    return [c, g];
  }, [points]);
  useFrame((_, dt) => {
    amount.current = damp(amount.current, pose === 'hug' ? 1 : 0, 2.2, dt);
    tube.setDrawRange(0, Math.round(amount.current * 40) * 60);
    curve.getPointAt(Math.min(1, amount.current), hand.current.position);
    hand.current.visible = amount.current > 0.04;
  });
  return <>
    <mesh geometry={tube}><Mat c={cloth} /></mesh>
    <group ref={hand} visible={false}><Ball r={0.085} s={[1.1, 0.85, 1]} c={skin} /></group>
  </>;
}

function Hearts({ pose }) {
  const group = useRef();
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.07);
    s.bezierCurveTo(-0.14, 0.02, -0.07, 0.12, 0, 0.045);
    s.bezierCurveTo(0.07, 0.12, 0.14, 0.02, 0, -0.07);
    return s;
  }, []);
  useFrame(({ clock }, dt) => {
    group.current.children.forEach((heart, i) => {
      const t = (clock.elapsedTime * 0.22 + i / 6) % 1;
      heart.position.set(Math.sin(i * 2.4 + t * 3) * 0.4, 2.2 + t, 0);
      heart.scale.setScalar(damp(heart.scale.x, pose === 'hug' ? Math.sin(t * Math.PI) : 0, 4, dt));
    });
  });
  return <group ref={group}>{list(6, (i) => <mesh key={i} scale={0}><shapeGeometry args={[shape]} /><meshBasicMaterial color="#ff8f9b" side={THREE.DoubleSide} /></mesh>)}</group>;
}

export default function Couple({ pose }) {
  const group = useRef();
  useFrame(({ clock }, dt) => {
    group.current.rotation.z = damp(group.current.rotation.z, pose === 'hug' ? Math.sin(clock.elapsedTime * 0.9) * 0.015 : 0, 3, dt);
  });
  return <group ref={group}>
    <Person role="boy" pose={pose} />
    <Person role="girl" pose={pose} />
    <Reach pose={pose} points={HIS_ARM} cloth="#1f332d" skin="#b67f5c" />
    <Hearts pose={pose} />
  </group>;
}
