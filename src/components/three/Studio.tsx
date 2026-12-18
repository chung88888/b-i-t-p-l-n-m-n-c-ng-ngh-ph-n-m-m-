'use client';

import { Environment, Lightformer } from '@react-three/drei';

export const BACKGROUNDS = {
  graphite: { label: 'Than chì', color: '#11151a', ground: '#171a1f' },
  slate: { label: 'Xanh đá', color: '#1d2c3a', ground: '#263343' },
  porcelain: { label: 'Sứ xám', color: '#626064', ground: '#5d5b5d' },
};

export type Background = keyof typeof BACKGROUNDS;

export function Studio({ warm, background, shadows, hero }: {
  warm: boolean; background: Background; shadows: boolean; hero: boolean;
}) {
  const tone = BACKGROUNDS[background];
  const wall = hero ? '#101115' : tone.color;
  return (
    <>
      <color attach="background" args={[wall]} />
      <fog attach="fog" args={[wall, 16, 28]} />
      <hemisphereLight args={['#dceaf5', '#6c5a57', 1.25]} />
      <directionalLight position={[-3.5, 7, 5]} intensity={warm ? 3.2 : 2.8}
        color={warm ? '#ffd2a2' : '#e9f4ff'} castShadow={shadows}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5}
        shadow-camera-top={5} shadow-camera-bottom={-5} shadow-normalBias={0.025} shadow-bias={-0.0002} />
      <directionalLight position={[4, 4, -5]} intensity={warm ? 4 : 2.65} color={warm ? '#ff7248' : '#b7d7ff'} />
      <directionalLight position={[4, 0.5, 4]} intensity={0.55} color="#f1b28c" />
      <Environment resolution={64} frames={1} environmentIntensity={0.76}>
        <Lightformer form="rect" intensity={3.8} position={[-3, 4, 5]} scale={[4, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.5} position={[3, 6, -2]} scale={[5, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.3} position={[5, 0, 2]} scale={[2, 5, 1]} target={[0, 0, 0]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.665, 0]} receiveShadow={shadows}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={hero ? '#111216' : tone.ground} roughness={0.94} />
      </mesh>
      {!hero && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.655, 0]}>
          <ringGeometry args={[2.50, 2.52, 96]} />
          <meshBasicMaterial color="#a8866e" transparent opacity={0.44} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}
