'use client';

import { AdaptiveDpr, Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ImageIcon, Lightbulb, Maximize, Minimize, RotateCcw, RotateCw } from 'lucide-react';
import {
  Component, Suspense, useCallback, useEffect, useMemo, useRef, useState,
  type ComponentRef, type KeyboardEvent, type ReactNode,
} from 'react';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MathUtils, PerspectiveCamera, Spherical, Vector3, type Group } from 'three';
import { applyFinish, applyLayout, HOTSPOT_INFO, inspectModel, PART_NAMES, type Capabilities, type HotspotId, type Mode, type PaintColors } from './model';
import { BACKGROUNDS, Studio, type Background } from './Studio';
import styles from './viewer.module.css';

type LoadError = 'load' | 'renderer';
type CameraAction = 'left' | 'right' | 'up' | 'down' | 'in' | 'out' | 'reset';
type Controls = ComponentRef<typeof OrbitControls>;

const CAMERA = { position: [7.2, 2.8, 10.7] as [number, number, number], fov: 33, near: 0.1, far: 65 };
const MODES: { id: Mode; label: string }[] = [
  { id: 'full', label: 'Giáp đầy đủ' },
  { id: 'frame', label: 'Khung bên trong' },
  { id: 'assembly', label: 'Lắp giáp' },
  { id: 'exploded', label: 'Tách cụm' },
  { id: 'xray', label: 'X-quang' },
];
const PRESETS: { name: string; colors: PaintColors; metalness: number; gloss: number }[] = [
  { name: 'Xưởng thép', colors: { armor: '#9eafb6', frame: '#3c454b', accent: '#ce9f69' }, metalness: 0.58, gloss: 0.54 },
  { name: 'Đỏ oxit', colors: { armor: '#9e3431', frame: '#4a5057', accent: '#dbb77b' }, metalness: 0.36, gloss: 0.64 },
  { name: 'Than chì', colors: { armor: '#373d46', frame: '#6f777b', accent: '#d18153' }, metalness: 0.45, gloss: 0.43 },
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

function Framing({ hero, spread }: { hero: boolean; spread: boolean }) {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    const aspect = width / height;
    camera.zoom = Math.min(1, aspect * (spread ? 0.88 : 1.36)) * (spread ? 0.83 : 1);
    if (hero && width >= 800) camera.setViewOffset(width, height, -width * 0.20, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, hero, invalidate, spread, width]);
  return null;
}

type AssetProps = {
  source: string;
  colors: PaintColors;
  mode: Mode;
  position: number;
  metalness: number | undefined;
  gloss: number | undefined;
  opacity: number;
  reduced: boolean;
  selected: HotspotId | null;
  showHotspots: boolean;
  onSelect: (id: HotspotId) => void;
  onProgress: (event: ProgressEvent<EventTarget>) => void;
  onReady: (caps: Capabilities) => void;
};

function Asset({ source, colors, mode, position, metalness, gloss, opacity, reduced, selected, showHotspots, onSelect, onProgress, onReady }: AssetProps) {
  const file = useLoader(GLTFLoader, source, undefined, onProgress);
  const model = useMemo(() => inspectModel(file.scene), [file.scene]);
  const invalidate = useThree((state) => state.invalidate);
  const previous = useRef({ mode, position });
  const object = useRef<Group>(null);
  const anchors = useRef<Partial<Record<HotspotId, Group | null>>>({});
  const labels = useRef<Array<Group | null>>([]);
  const showLabels = mode === 'exploded' && position >= 0.35;
  const recenter = useMemo(() => model.center.clone().multiplyScalar(-1), [model]);

  useEffect(() => {
    onReady({
      layered: model.layers.has('frame') && model.layers.has('armor'),
      colors: Array.from(model.paint, ([id, entries]) => ({ id, original: '#' + entries[0].original.getHexString() })),
      exploded: model.parts.map(({ label }) => label),
      hotspots: model.hotspots.map(({ id, detail }) => ({ id, detail })),
    });
    return () => {
      model.finishes.forEach(({ material }) => material.dispose());
    };
  }, [model, onReady]);

  useEffect(() => {
    applyFinish(model, colors, metalness, gloss, mode, opacity);
    const castShadow = mode !== 'xray' || opacity >= 0.6;
    for (const { node } of model.parts) node.traverse((child) => { child.castShadow = castShadow; });
    invalidate();
  }, [colors, gloss, invalidate, metalness, mode, model, opacity]);

  useEffect(() => invalidate(), [invalidate, mode, position, reduced]);

  useFrame((_, delta) => {
    const current = previous.current;
    const finish = reduced || current.mode !== mode || Math.abs(current.position - position) < 0.002;
    current.mode = mode;
    current.position = finish ? position : MathUtils.damp(current.position, position, 22, MathUtils.clamp(delta, 0.01, 0.05));
    applyLayout(model, mode, current.position);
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
  const [mode, setMode] = useState<Mode>('full');
  const [assembly, setAssembly] = useState(0);
  const [exploded, setExploded] = useState(100);
  const [opacity, setOpacity] = useState(28);
  const [metalness, setMetalness] = useState<number>();
  const [gloss, setGloss] = useState<number>();
  const [background, setBackground] = useState<Background>('graphite');
  const [playing, setPlaying] = useState(false);
  const assemblyTime = useRef(0);
  const spread = mode === 'exploded' || mode === 'assembly';
  const shadows = !hero && !economize;
  const assemblyValue = mode === 'assembly' ? assembly : exploded;

  useEffect(() => {
    if (!playing || reduced || !visible) return;
    const started = performance.now();
    const initial = assemblyTime.current;
    const timer = window.setInterval(() => {
      const next = Math.min(100, initial + (performance.now() - started) / 54);
      assemblyTime.current = next;
      setAssembly(Math.round(next));
      if (next === 100) setPlaying(false);
    }, 40);
    return () => window.clearInterval(timer);
  }, [playing, reduced, visible]);

  function stopPlayback() {
    setPlaying(false);
  }

  function seekAssembly(value: number) {
    stopPlayback();
    assemblyTime.current = value;
    setAssembly(value);
  }

  function playAssembly() {
    if (playing) {
      stopPlayback();
      return;
    }
    if (assemblyTime.current >= 100) seekAssembly(0);
    setPlaying(true);
  }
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
            <Canvas camera={CAMERA} dpr={economize ? 1 : [1, 1.5]} performance={{ min: 0.74 }}
              shadows={shadows} frameloop={visible ? (rotating ? 'always' : 'demand') : 'never'}
              gl={{ antialias: !economize, powerPreference: 'default' }}>
              <Studio warm={warm} background={background} shadows={shadows} hero={hero} />
              {!economize && <AdaptiveDpr />}
              <RendererEvents onLost={rendererError} />
              <Framing hero={hero} spread={spread} />
              <OrbitControls regress ref={controls} minDistance={5} maxDistance={19} minPolarAngle={0.16} maxPolarAngle={1.65}
                enableDamping={!reduced} dampingFactor={0.12} autoRotate={rotating} autoRotateSpeed={0.65} enabled={ready && visible} />
              <Boundary onError={loadError}>
                <Suspense fallback={null}>
                  <Asset source={source} colors={colors} mode={mode} position={assemblyValue / 100}
                    metalness={metalness} gloss={gloss} opacity={opacity / 100} reduced={reduced}
                    selected={selected} showHotspots={!hero && showHotspots && mode !== 'exploded'} onSelect={select}
                    onProgress={trackProgress} onReady={setCapabilities} />
                </Suspense>
              </Boundary>
            </Canvas>
          </Boundary>
        </div>
        {ready && !hero && demo && <div className={styles.placard}>
          <strong>Kurogane-07</strong>
          <span>Mecha minh họa nguyên bản</span>
        </div>}
        {!ready && (
          <div className={styles.message}>
            <span role="status">Đang tải mô hình 3D…</span>
            <progress max={100} value={progress} aria-label="Tiến độ tải mô hình" />
          </div>
        )}
      </div>
      {!hero && ready && <div className={styles.modeRail}>
        <span className={styles.station}>Chế độ xem</span>
        <div className={styles.actions} role="group" aria-label="Chế độ xem 3D">
          {MODES.filter(({ id }) => id === 'full' || capabilities.layered
            || (id === 'exploded' && capabilities.exploded.length > 0)).map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => {
                stopPlayback();
                setMode(id);
              }}>{label}</button>
            ))}
        </div>
      </div>}
      {ready && (
        <div className={styles.toolbar}>
          {hero && demo && <span className={styles.identity}>Kurogane-07 · Mecha minh họa nguyên bản</span>}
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
          {!hero && <label className={styles.background}>Nền
            <select value={background} onChange={(event) => setBackground(event.currentTarget.value as Background)}>
              {Object.entries(BACKGROUNDS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          {!hero && <p className={styles.hint}>Kéo để xoay · Cuộn để thu phóng · Kéo chuột phải để dịch chuyển</p>}
        </div>
      )}
      {!hero && capabilities && (capabilities.colors.length > 0 || capabilities.exploded.length > 0 || capabilities.hotspots.length > 0) && (
        <div className={styles.config}>
          {mode === 'assembly' && <fieldset>
            <legend>Lắp giáp</legend>
            <label className={styles.range}>Tiến độ lắp
              <input type="range" min={0} max={100} value={assembly}
                onChange={(event) => seekAssembly(event.currentTarget.valueAsNumber)} />
              <output>{assembly}%</output>
            </label>
            {!reduced && <div className={styles.actions}>
              <button type="button" onClick={playAssembly}>{playing ? 'Tạm dừng' : assembly === 100 ? 'Phát lại quá trình lắp' : 'Phát quá trình lắp'}</button>
            </div>}
            <p className={styles.annotation}>Từ giáp chân đến mô-đun và đạo cụ. Kéo thanh trượt để xem từng bước.</p>
          </fieldset>}
          {mode === 'xray' && <fieldset>
            <legend>X-quang</legend>
            <label className={styles.range}>Độ hiện của giáp
              <input type="range" min={8} max={100} value={opacity}
                onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)} />
              <output>{opacity}%</output>
            </label>
          </fieldset>}
          {capabilities.colors.length > 0 && (
            <fieldset>
              <legend>Màu từng cụm</legend>
              <div className={styles.actions}>
                {capabilities.layered && PRESETS.map(({ name, colors: next, metalness: metal, gloss: sheen }) => (
                  <button type="button" key={name} aria-pressed={preset === name}
                    onClick={() => { setColors(next); setMetalness(metal); setGloss(sheen); setPreset(name); }}>{name}</button>
                ))}
                <button type="button" onClick={() => {
                  setColors({}); setMetalness(undefined); setGloss(undefined); setPreset(undefined);
                }}>Màu gốc</button>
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
              {capabilities.layered && <>
                <label className={styles.range}>Độ kim loại
                  <input type="range" min={0} max={100} value={Math.round((metalness ?? 0.28) * 100)}
                    onChange={(event) => { setMetalness(event.currentTarget.valueAsNumber / 100); setPreset(undefined); }} />
                  <output>{metalness === undefined ? 'Gốc' : Math.round(metalness * 100) + '%'}</output>
                </label>
                <label className={styles.range}>Độ bóng
                  <input type="range" min={0} max={100} value={Math.round((gloss ?? 0.62) * 100)}
                    onChange={(event) => { setGloss(event.currentTarget.valueAsNumber / 100); setPreset(undefined); }} />
                  <output>{gloss === undefined ? 'Gốc' : Math.round(gloss * 100) + '%'}</output>
                </label>
              </>}
            </fieldset>
          )}
          {mode === 'exploded' && capabilities.exploded.length > 0 && (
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
          {mode !== 'exploded' && capabilities.hotspots.length > 0 && (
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
