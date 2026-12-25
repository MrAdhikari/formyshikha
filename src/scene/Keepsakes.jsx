import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { canvasTexture, night } from './utils';

const COVER_DAY = new THREE.Color('#ffffff');
const COVER_NIGHT = new THREE.Color('#9db3cf');

function Book({ x, title, color, onClick }) {
  const [hover, setHover] = useState(false);
  const coverMat = useRef();
  const cover = useMemo(() => canvasTexture(256, (ctx) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#f0cd86'; ctx.lineWidth = 8; ctx.strokeRect(16, 16, 224, 224);
    ctx.fillStyle = '#ffe6b0'; ctx.textAlign = 'center'; ctx.font = '600 48px serif'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 128, 192);
  }), [color, title]);
  useFrame(() => {
    if (coverMat.current) coverMat.current.color.copy(COVER_DAY).lerp(COVER_NIGHT, night.value);
  });
  const point = (value) => { setHover(value); document.body.style.cursor = value ? 'pointer' : ''; };
  return <group position={[x, 0.74, 0.08]} rotation={[-0.12, 0, x * -0.04]} scale={hover ? 1.12 : 1}
    onClick={(e) => { e.stopPropagation(); point(false); onClick(); }} onPointerOver={() => point(true)} onPointerOut={() => point(false)}>
    <mesh position={[0, 0.26, 0]}><boxGeometry args={[0.46, 0.52, 0.09]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[0, 0.26, 0.047]}><planeGeometry args={[0.45, 0.51]} /><meshBasicMaterial ref={coverMat} map={cover} /></mesh>
  </group>;
}

export default function Keepsakes({ onOpen }) {
  return <>
    <Book x={-1.31} title="Diary" color="#6d2434" onClick={() => onOpen('diary')} />
    <Book x={1.31} title="Memories" color="#1f4a44" onClick={() => onOpen('album')} />
  </>;
}
