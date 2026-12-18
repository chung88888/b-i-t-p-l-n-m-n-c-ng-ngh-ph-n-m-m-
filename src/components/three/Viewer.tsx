'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Box, ImageIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import styles from './viewer.module.css';

const Scene = dynamic(() => import('./Scene'), {
  ssr: false,
  loading: () => <p className={styles.message} role="status">Đang khởi tạo trình xem 3D…</p>,
});

const DEMO = '/models/kurogane-07.glb';
const DEMO_TITLE = 'Kurogane-07 · Mecha minh họa nguyên bản';

export type ViewerProps = { hero?: boolean; model?: string | null; poster?: string };

function checkDevice() {
  try {
    const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!context) return 'unsupported';
    const info = context.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    const conservative = /intel|swiftshader|llvmpipe|software rasterizer/i.test(renderer);
    context.getExtension('WEBGL_lose_context')?.loseContext();
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    return conservative || saveData || (memory !== undefined && memory <= 2) || navigator.hardwareConcurrency <= 2 ? 'low' : 'ready';
  } catch {
    return 'unsupported';
  }
}

export default function Viewer({ hero = false, model = 'demo', poster }: ViewerProps) {
  if (!hero && model === null && !poster) return null;
  const source = model === 'demo' ? DEMO : model;
  const image = poster ?? (model === 'demo' ? `/textures/kurogane-${hero ? 'hero' : 'studio'}.webp` : undefined);
  return <ViewerInstance key={`${hero}:${source}`} hero={hero} source={source} poster={image} demo={model === 'demo'}
    posterAlt={!poster && model === 'demo' ? 'Mô hình mecha Kurogane-07' : 'Ảnh mô hình'} />;
}

function ViewerInstance({ hero, source, poster, posterAlt, demo }: {
  hero: boolean; source: string | null; poster?: string; posterAlt: string; demo: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const launchButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [visible, setVisible] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [reduced, setReduced] = useState(true);
  const [device, setDevice] = useState<ReturnType<typeof checkDevice> | 'pending'>('pending');
  const [launch, setLaunch] = useState<'closed' | 'auto' | 'manual'>('closed');
  const [error, setError] = useState<'load' | 'renderer' | null>(null);
  const active = Boolean(source && launch !== 'closed' && !error);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReduced(query.matches);
    const updateVisibility = () => setTabVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    query.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      query.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    let probed = false;
    function updateVisibility(inView: boolean) {
      setVisible(inView);
      if (!inView || probed || hero || !source) return;
      probed = true;
      const capability = checkDevice();
      setDevice(capability);
      if (capability === 'ready') setLaunch('auto');
    }

    if (typeof IntersectionObserver !== 'function') {
      const frame = requestAnimationFrame(() => updateVisibility(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => updateVisibility(entry.isIntersecting));
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, [hero, source]);

  useEffect(() => {
    const element = root.current;
    const image = art.current;
    if (!hero || active || reduced || !visible || !tabVisible || !element || !image) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const signal = new AbortController();
    let cleanup: (() => void) | undefined;
    void import('gsap').then(({ gsap }) => {
      if (signal.signal.aborted) return;
      const motion = gsap.context(() => {
        gsap.set(image, { scale: 1.035 });
        const x = gsap.quickTo(image, 'x', { duration: 0.65, ease: 'power3.out' });
        const y = gsap.quickTo(image, 'y', { duration: 0.65, ease: 'power3.out' });
        let pointerY = 0;
        let scrollY = 0;
        const scroll = () => {
          scrollY = Math.max(-9, Math.min(9, -element.getBoundingClientRect().top * 0.035));
          y(pointerY + scrollY);
        };
        element.addEventListener('pointermove', (event) => {
          const rect = element.getBoundingClientRect();
          pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 10;
          x(((event.clientX - rect.left) / rect.width - 0.5) * 14);
          y(pointerY + scrollY);
        }, { signal: signal.signal, passive: true });
        element.addEventListener('pointerleave', () => {
          x(0);
          pointerY = 0;
          y(scrollY);
        }, { signal: signal.signal });
        window.addEventListener('scroll', scroll, { signal: signal.signal, passive: true });
        scroll();
      }, element);
      cleanup = () => motion.revert();
    }).catch(() => {});
    return () => {
      signal.abort();
      cleanup?.();
    };
  }, [active, hero, reduced, tabVisible, visible]);

  useEffect(() => {
    if (!active && restoreFocus.current) {
      launchButton.current?.focus();
      restoreFocus.current = false;
    }
  }, [active]);

  function activate() {
    const capability = device === 'pending' || error === 'renderer' ? checkDevice() : device;
    setDevice(capability);
    if (capability === 'unsupported') return;
    setError(null);
    setLaunch('manual');
  }

  const message = device === 'unsupported' ? 'Thiết bị không hỗ trợ WebGL 2.'
    : error === 'renderer' ? 'Kết nối đồ họa bị gián đoạn.'
    : error === 'load' ? 'Không tải được mô hình 3D.'
    : device === 'low' ? 'Đang hiển thị ảnh để tiết kiệm tài nguyên.' : null;

  return (
    <section ref={root} className={hero ? styles.hero : styles.viewer} aria-label="Trình xem mô hình 3D">
      <div className={hero ? styles.heroStage : styles.stage} data-viewer-active={active}>
        <div ref={art} className={styles.poster} aria-hidden={active || undefined}>
          {poster
            ? <Image src={poster} alt={posterAlt} fill
              preload={hero} sizes={hero ? '100vw' : '(max-width: 760px) 100vw, 900px'} />
            : <ImageIcon aria-hidden="true" className={styles.placeholder} />}
        </div>
        {active && source && (
          <Scene source={source} hero={hero} demo={demo} reduced={reduced} economize={device === 'low'}
            visible={visible && tabVisible} onError={setError} manualFocus={launch === 'manual'}
            onClose={() => {
              restoreFocus.current = true;
              setLaunch('closed');
            }} />
        )}
        {!active && (
          <div className={styles.launch}>
            {demo && <span className={styles.identity}>{DEMO_TITLE}</span>}
            {message && <p className={styles.fallback} role="status">{message}</p>}
            {source && device !== 'unsupported' && (hero || error || device === 'low') && (
              <button ref={launchButton} type="button" className={styles.launchButton} onClick={activate}>
                <Box size={17} aria-hidden="true" />
                {error ? 'Tải lại 3D' : 'Bật chế độ 3D'}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
