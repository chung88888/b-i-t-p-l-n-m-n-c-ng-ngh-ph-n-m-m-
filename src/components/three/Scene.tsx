'use client';

import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ImageIcon, Lightbulb, Maximize, Minimize, RotateCcw, RotateCw } from 'lucide-react';
import {
  Component, Suspense, useCallback, useEffect, useMemo, useRef, useState,
  type ComponentRef, type KeyboardEvent, type ReactNode,
} from 'react';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MathUtils, PerspectiveCamera, Spherical, Vector3, type Group } from 'three';
import { HOTSPOT_INFO, inspectModel, PART_NAMES, type Capabilities, type HotspotId, type PartId } from './model';
import styles from './viewer.module.css';

type LoadError = 'load' | 'renderer';
type PaintColors = Partial<Record<PartId, string>>;
type CameraAction = 'left' | 'right' | 'up' | 'down' | 'in' | 'out' | 'reset';
type Controls = ComponentRef<typeof OrbitControls>;

const CAMERA = { position: [7.2, 2.6, 10.1] as [number, number, number], fov: 33, near: 0.1, far: 65 };
const PRESETS: { name: string; colors: Record<PartId, string> }[] = [
  { name: 'Xưởng thép', colors: { head: '#c2c9d0', body: '#798693', arms: '#8797a4', legs: '#b6c1c7', armor: '#bfc9ce', weapon: '#697580' } },
  { name: 'Đỏ oxit', colors: { head: '#646b72', body: '#414b53', arms: '#9e3337', legs: '#782a30', armor: '#aa3538', weapon: '#373f49' } },
  { name: 'Than chì', colors: { head: '#727b87', body: '#313944', arms: '#4b5665', legs: '#3f4a57', armor: '#424d5b', weapon: '#697280' } },
];
const KEYS: Record<string, CameraAction> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  '+': 'in', '=': 'in', '-': 'out', r: 'reset', R: 'reset',
};

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function RendererEvents({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [canvas, onLost]);
  return null;
}

function HeroFraming() {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    if (width >= 800) camera.setViewOffset(width, height, -width * 0.20, 0, width, height);
    else camera.clearViewOffset();
    invalidate();
  }, [camera, height, invalidate, width]);
  return null;
}

type AssetProps = {
  source: string;
  colors: PaintColors;
  exploded: number;
  reduced: boolean;
  selected: HotspotId | null;
  showHotspots: boolean;
  onSelect: (id: HotspotId) => void;
  onProgress: (event: ProgressEvent<EventTarget>) => void;
  onReady: (caps: Capabilities) => void;
};

function Asset({ source, colors, exploded, reduced, selected, showHotspots, onSelect, onProgress, onReady }: AssetProps) {
  const file = useLoader(GLTFLoader, source, undefined, onProgress);
  const model = useMemo(() => inspectModel(file.scene), [file.scene]);
  const invalidate = useThree((state) => state.invalidate);
  const amount = useRef(0);
  const object = useRef<Group>(null);
  const anchors = useRef<Partial<Record<HotspotId, Group | null>>>({});
  const labels = useRef<Array<Group | null>>([]);
  const showLabels = exploded >= 0.35;
  const recenter = useMemo(() => model.center.clone().multiplyScalar(-1), [model]);

  useEffect(() => {
    onReady({
      colors: Array.from(model.paint, ([id, entries]) => ({ id, original: '#' + entries[0].original.getHexString() })),
      exploded: model.parts.map(({ label }) => label),
      hotspots: model.hotspots.map(({ id, detail }) => ({ id, detail })),
    });
    return () => {
      for (const entries of model.paint.values()) entries.forEach(({ material }) => material.dispose());
    };
  }, [model, onReady]);

  useEffect(() => {
    for (const [id, entries] of model.paint) {
      entries.forEach(({ material, original }) => {
        const color = colors[id];
        if (color) material.color.set(color);
        else material.color.copy(original);
      });
    }
    invalidate();
  }, [colors, invalidate, model]);

  useEffect(() => invalidate(), [exploded, invalidate, reduced]);

  useFrame((_, delta) => {
    const finish = reduced || Math.abs(amount.current - exploded) < 0.001;
    const next = finish ? exploded : MathUtils.damp(amount.current, exploded, 12, Math.max(0.01, Math.min(delta, 0.05)));
    if (next !== amount.current) {
      amount.current = next;
      model.parts.forEach(({ node, origin, offset }) => {
        node.position.copy(origin).addScaledVector(offset, next);
      });
    }
    if (showHotspots) {
      model.hotspots.forEach(({ id, node }) => {
        const anchor = anchors.current[id];
        if (anchor) node.getWorldPosition(anchor.position);
      });
    }
    if (showLabels) {
      model.parts.forEach(({ node, anchor }, index) => {
        const label = labels.current[index];
        if (label) node.localToWorld(label.position.copy(anchor));
      });
    }
    if (!finish) invalidate();
  }, -0.5);

  return (
    <>
      <group ref={object} scale={model.scale} dispose={null}>
        <group position={recenter}>
          <primitive object={model.scene} />
        </group>
      </group>
      {showHotspots && model.hotspots.map(({ id }) => (
        <group key={id} ref={(anchor) => { anchors.current[id] = anchor; }}>
          <Html center zIndexRange={[5, 1]} occlude={[object as React.RefObject<Group>]}>
            <button type="button" tabIndex={-1} className={styles.hotspot} aria-label={HOTSPOT_INFO[id].label}
              aria-pressed={selected === id} onClick={() => onSelect(id)}>+</button>
          </Html>
        </group>
      ))}
      {showLabels && model.parts.map(({ node, label }, index) => (
        <group key={node.uuid} ref={(anchor) => { labels.current[index] = anchor; }}>
          <Html center zIndexRange={[7, 6]} style={{ pointerEvents: 'none' }}>
            <span className={styles.partMarker} aria-hidden="true">{label}</span>
          </Html>
        </group>
      ))}
    </>
  );
}

type SceneProps = {
  source: string;
  hero: boolean;
  demo: boolean;
  reduced: boolean;
  economize: boolean;
  visible: boolean;
  manualFocus: boolean;
  onError: (reason: LoadError) => void;
  onClose: () => void;
};

export default function Scene({ source, hero, demo, reduced, economize, visible, manualFocus, onError, onClose }: SceneProps) {
  const shell = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const controls = useRef<Controls>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [progress, setProgress] = useState<number>();
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [rotate, setRotate] = useState(false);
  const [warm, setWarm] = useState(false);
  const [colors, setColors] = useState<PaintColors>({});
  const [preset, setPreset] = useState<string>();
  const [exploded, setExploded] = useState(0);
  const [selected, setSelected] = useState<HotspotId | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const ready = capabilities !== null;
  const rotating = rotate && !reduced && visible;
  const selectedDetail = selected && (
    capabilities?.hotspots.find(({ id }) => selected === id)?.detail ?? (demo ? HOTSPOT_INFO[selected].detail : undefined)
  );

  const trackProgress = useCallback((event: ProgressEvent<EventTarget>) => {
    if (event.lengthComputable && event.total > 0) setProgress(Math.min(99, Math.round(event.loaded / event.total * 100)));
  }, []);
  const loadError = useCallback(() => {
    useLoader.clear(GLTFLoader, source);
    onError('load');
  }, [onError, source]);
  const rendererError = useCallback(() => onError('renderer'), [onError]);
  const select = useCallback((id: HotspotId) => {
    setSelected((previous) => previous === id ? null : id);
    setShowHotspots(true);
  }, []);

  useEffect(() => {
    if (manualFocus && ready) viewport.current?.focus({ preventScroll: true });
  }, [manualFocus, ready]);

  useEffect(() => {
    setFullscreenAvailable(document.fullscreenEnabled && Boolean(shell.current?.requestFullscreen));
    const update = () => setFullscreen(document.fullscreenElement === shell.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === shell.current) await document.exitFullscreen();
      else await shell.current?.requestFullscreen();
      setFullscreenError(false);
    } catch {
      setFullscreenError(true);
    }
  }

  function moveCamera(action: CameraAction, pan = false) {
    const orbit = controls.current;
    if (!orbit) return;
    if (action === 'reset') {
      setRotate(false);
      orbit.target.set(0, 0, 0);
      orbit.object.position.set(...CAMERA.position);
      orbit.object.lookAt(orbit.target);
      orbit.update();
      return;
    }
    const offset = new Vector3().subVectors(orbit.object.position, orbit.target);
    if (pan && ['left', 'right', 'up', 'down'].includes(action)) {
      const distance = offset.length() * 0.035;
      const movement = new Vector3(
        action === 'left' ? -distance : action === 'right' ? distance : 0,
        action === 'down' ? -distance : action === 'up' ? distance : 0,
        0,
      ).applyQuaternion(orbit.object.quaternion);
      orbit.target.add(movement);
      orbit.object.position.add(movement);
      orbit.update();
      return;
    }
    const sphere = new Spherical().setFromVector3(offset);
    if (action === 'left') sphere.theta -= 0.16;
    if (action === 'right') sphere.theta += 0.16;
    if (action === 'up') sphere.phi -= 0.13;
    if (action === 'down') sphere.phi += 0.13;
    if (action === 'in') sphere.radius *= 0.90;
    if (action === 'out') sphere.radius *= 1.11;
    sphere.phi = MathUtils.clamp(sphere.phi, orbit.minPolarAngle, orbit.maxPolarAngle);
    sphere.radius = MathUtils.clamp(sphere.radius, orbit.minDistance, orbit.maxDistance);
    orbit.object.position.copy(offset.setFromSpherical(sphere).add(orbit.target));
    orbit.update();
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && hero && !fullscreen) onClose();
    const action = KEYS[event.key];
    if (!action) return;
    event.preventDefault();
    moveCamera(action, event.shiftKey);
  }

  return (
    <div ref={shell} className={hero ? styles.heroScene : styles.scene} data-ready={ready} onKeyDown={(event) => {
      if (event.key === 'Escape' && hero && !fullscreen && event.target !== viewport.current) onClose();
    }}>
      <div ref={viewport} className={styles.viewport} tabIndex={ready ? 0 : -1} role="region" onKeyDown={handleKeys}
        aria-label="Xoay bằng phím mũi tên, dịch chuyển bằng Shift và mũi tên, thu phóng bằng dấu cộng hoặc trừ, đặt lại bằng R">
        <div className={styles.canvas}>
          <Boundary onError={rendererError}>
            <Canvas camera={CAMERA} dpr={economize ? 1 : [1, 1.5]} frameloop={visible ? (rotating ? 'always' : 'demand') : 'never'}
              gl={{ antialias: !economize, powerPreference: 'default' }}>
              <color attach="background" args={['#10141b']} />
              <fog attach="fog" args={['#10141b', 15, 28]} />
              <hemisphereLight args={['#dce7ff', '#534550', warm ? 1.65 : 2.05]} />
              <directionalLight position={[-4, 7, 5]} intensity={warm ? 2 : 2.8} color={warm ? '#ffc89b' : '#e9f2ff'} />
              <directionalLight position={[4, 4, -5]} intensity={warm ? 4 : 2.2} color={warm ? '#ff4f38' : '#f48678'} />
              <directionalLight position={[4, -1, 4]} intensity={0.5} color="#7898d7" />
              <gridHelper args={[28, 32, '#51444a', '#252c37']} position={[0, -2.65, 0]} />
              <RendererEvents onLost={rendererError} />
              {hero && <HeroFraming />}
              <OrbitControls ref={controls} minDistance={5} maxDistance={19} minPolarAngle={0.16} maxPolarAngle={1.65}
                enableDamping={!reduced} dampingFactor={0.12} autoRotate={rotating} autoRotateSpeed={0.65} enabled={ready && visible} />
              <Boundary onError={loadError}>
                <Suspense fallback={null}>
                  <Asset source={source} colors={colors} exploded={exploded / 100} reduced={reduced}
                    selected={selected} showHotspots={!hero && showHotspots} onSelect={select}
                    onProgress={trackProgress} onReady={setCapabilities} />
                </Suspense>
              </Boundary>
            </Canvas>
          </Boundary>
        </div>
        {!ready && (
          <div className={styles.message}>
            <span role="status">Đang tải mô hình 3D…</span>
            <progress max={100} value={progress} aria-label="Tiến độ tải mô hình" />
          </div>
        )}
      </div>
      {ready && (
        <div className={styles.toolbar}>
          {demo && <span className={styles.identity}>Kurogane-07 · Mô hình 3D nguyên bản</span>}
          <div className={styles.actions}>
            <button type="button" onClick={() => moveCamera('reset')}><RotateCcw aria-hidden="true" /> Đặt lại góc nhìn</button>
            {!hero && !reduced && <button type="button" onClick={() => setRotate(!rotate)} aria-pressed={rotate}>
              <RotateCw aria-hidden="true" /> Tự xoay
            </button>}
            <button type="button" onClick={() => setWarm(!warm)} aria-pressed={warm}><Lightbulb aria-hidden="true" /> Ánh sáng xưởng</button>
            {!hero && fullscreenAvailable && <button type="button" onClick={toggleFullscreen}>
              {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              {fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            </button>}
            {hero && <button type="button" onClick={onClose}><ImageIcon aria-hidden="true" /> Xem ảnh</button>}
          </div>
          {fullscreenError && <span role="status">Không thể mở toàn màn hình.</span>}
          {!hero && <p className={styles.hint}>Kéo để xoay · Cuộn để thu phóng · Kéo chuột phải để dịch chuyển</p>}
        </div>
      )}
      {!hero && capabilities && (capabilities.colors.length > 0 || capabilities.exploded.length > 0 || capabilities.hotspots.length > 0) && (
        <div className={styles.config}>
          {capabilities.colors.length > 0 && (
            <fieldset>
              <legend>Màu từng cụm</legend>
              <div className={styles.actions}>
                {PRESETS.map(({ name, colors: next }) => <button type="button" key={name} aria-pressed={preset === name}
                  onClick={() => { setColors(next); setPreset(name); }}>{name}</button>)}
                <button type="button" onClick={() => { setColors({}); setPreset(undefined); }}>Màu gốc</button>
              </div>
              <div className={styles.swatches}>
                {capabilities.colors.map(({ id, original }) => (
                  <label key={id}><input type="color" value={colors[id] ?? original}
                    onChange={(event) => {
                      const value = event.currentTarget.value;
                      setColors((current) => ({ ...current, [id]: value }));
                      setPreset(undefined);
                    }} />{PART_NAMES[id]}</label>
                ))}
              </div>
            </fieldset>
          )}
          {capabilities.exploded.length > 0 && (
            <fieldset>
              <legend>Sơ đồ tách cụm</legend>
              <label className={styles.range}>Mức tách cụm
                <input type="range" min={0} max={100} value={exploded}
                  onChange={(event) => setExploded(event.currentTarget.valueAsNumber)} />
                <output>{exploded}%</output>
              </label>
              <ul className={styles.parts}>
                {Array.from(new Set(capabilities.exploded)).map((label) => <li key={label}>{label}</li>)}
              </ul>
            </fieldset>
          )}
          {capabilities.hotspots.length > 0 && (
            <fieldset>
              <legend>Điểm chú thích</legend>
              <div className={styles.actions}>
                <button type="button" aria-pressed={showHotspots} onClick={() => setShowHotspots(!showHotspots)}>Điểm trên mô hình</button>
                {capabilities.hotspots.map(({ id }) => <button type="button" key={id} aria-pressed={selected === id}
                  onClick={() => select(id)}>{HOTSPOT_INFO[id].label}</button>)}
              </div>
              {selectedDetail && <p className={styles.annotation} role="status">{selectedDetail}</p>}
            </fieldset>
          )}
        </div>
      )}
      {hero && !ready && <button type="button" className={styles.cancel} onClick={onClose}>Xem ảnh</button>}
    </div>
  );
}
