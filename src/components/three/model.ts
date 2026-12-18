import { Box3, MathUtils, Mesh, Vector3, type Color, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const PART_NAMES = {
  head: 'Đầu',
  body: 'Thân',
  arms: 'Tay',
  legs: 'Chân',
  armor: 'Giáp',
  frame: 'Khung',
  accent: 'Điểm nhấn',
  weapon: 'Đạo cụ',
};

export const HOTSPOT_INFO = {
  head: { label: 'Đầu', detail: 'Cụm cảm biến với khe quang học và ăng-ten đặt lệch.' },
  shoulder: { label: 'Vai', detail: 'Các tấm giáp xếp lớp để lộ gối đỡ ở gốc cánh tay.' },
  elbow: { label: 'Khuỷu tay', detail: 'Khớp xoay và thanh truyền lộ ra giữa hai tấm giáp.' },
  chest: { label: 'Ngực', detail: 'Hai cửa thông gió nằm hai bên cụm tín hiệu trung tâm.' },
  backpack: { label: 'Lưng', detail: 'Mô-đun phía sau gồm hai cụm tản nhiệt và cổng nối.' },
  weapon: { label: 'Đạo cụ', detail: 'Cụm chi tiết gắn ngoài ở bàn tay trái của mẫu trưng bày.' },
  legs: { label: 'Chân', detail: 'Tấm chắn ống chân để lộ khớp gối và thanh đỡ bên ngoài.' },
};

export type PartId = keyof typeof PART_NAMES;
export type HotspotId = keyof typeof HOTSPOT_INFO;

export type Mode = 'full' | 'frame' | 'assembly' | 'exploded' | 'xray';
export type PaintColors = Partial<Record<PartId, string>>;
type Layer = 'frame' | 'armor' | 'equipment';
type Finish = {
  material: MeshStandardMaterial;
  original: Color;
  paint: PartId | undefined;
  layer: Layer | undefined;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
};
type Part = { node: Object3D; origin: Vector3; offset: Vector3; anchor: Vector3; label: string; stage?: number };

function getLayer(value: unknown): Layer | undefined {
  if (value === 'frame' || value === 'armor' || value === 'equipment') return value;
}

export type Capabilities = {
  layered: boolean;
  colors: { id: PartId; original: string }[];
  exploded: string[];
  hotspots: { id: HotspotId; detail?: string }[];
};

export function inspectModel(source: Object3D) {
  const scene = clone(source);
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const scale = 5.2 / Math.max(size.x, size.y, size.z, 0.0001);
  const parts: Part[] = [];
  const hotspots: { id: HotspotId; node: Object3D; detail?: string }[] = [];
  const paint = new Map<PartId, Finish[]>();
  const layers = new Map<Layer, Object3D[]>();
  const finishes = new Map<string, Map<Material, Finish>>();

  scene.traverse((node) => {
    const { forgePart, forgeExplode, forgeLabel, forgeHotspot, forgeHotspotDetail } = node.userData;
    const layer = getLayer(node.userData.forgeLayer);
    if (layer) {
      const nodes = layers.get(layer) ?? [];
      nodes.push(node);
      layers.set(layer, nodes);
    }
    const taggedPart = typeof forgePart === 'string' && Object.hasOwn(PART_NAMES, forgePart);
    if (
      (taggedPart || layer === 'armor' || layer === 'equipment')
      && Array.isArray(forgeExplode) && forgeExplode.length === 3
      && forgeExplode.every((value) => typeof value === 'number' && Number.isFinite(value))
      && forgeExplode.some((value) => value !== 0)
    ) {
      const partBounds = new Box3().setFromObject(node);
      const anchor = partBounds.getCenter(new Vector3());
      if (!partBounds.isEmpty()) anchor.z = partBounds.max.z + 0.12;
      parts.push({
        node, origin: node.position.clone(), offset: new Vector3(forgeExplode[0], forgeExplode[1], forgeExplode[2]),
        anchor: node.worldToLocal(anchor),
        label: typeof forgeLabel === 'string' && forgeLabel ? forgeLabel : node.name || PART_NAMES[forgePart as PartId],
        stage: typeof node.userData.forgeStage === 'number' && Number.isFinite(node.userData.forgeStage)
          ? MathUtils.clamp(node.userData.forgeStage, 0, 5) : undefined,
      });
    }
    if (
      typeof forgeHotspot === 'string' && Object.hasOwn(HOTSPOT_INFO, forgeHotspot)
      && !hotspots.some(({ id }) => id === forgeHotspot)
    ) {
      hotspots.push({
        id: forgeHotspot as HotspotId, node,
        detail: typeof forgeHotspotDetail === 'string' ? forgeHotspotDetail : undefined,
      });
    }

    if (!(node instanceof Mesh)) return;
    let owner: Object3D | null = node;
    while (owner && !getLayer(owner.userData.forgeLayer) && !Object.hasOwn(PART_NAMES, owner.userData.forgePart)) {
      owner = owner.parent;
    }
    if (!owner) return;
    const meshLayer = getLayer(owner.userData.forgeLayer);
    const legacyPaint = owner.userData.forgePart as PartId | undefined;
    node.castShadow = true;
    node.receiveShadow = true;

    function prepare(material: Material) {
      const standard = material as MeshStandardMaterial;
      if (!standard.isMeshStandardMaterial) return material;
      const paintId = meshLayer
        ? ({ 'forge-paint-ivory': 'armor', 'forge-paint-alloy': 'frame', 'forge-paint-copper': 'accent' } as const)
          [material.name as 'forge-paint-ivory' | 'forge-paint-alloy' | 'forge-paint-copper']
        : /^forge-paint(?:$|-)/.test(material.name) ? legacyPaint : undefined;
      if (!paintId && (!meshLayer || meshLayer === 'frame')) return material;
      const key = `${meshLayer}:${paintId}`;
      const group = finishes.get(key) ?? new Map<Material, Finish>();
      finishes.set(key, group);
      const existing = group.get(material);
      if (existing) return existing.material;
      const entry = {
        material: standard.clone(), original: standard.color.clone(), paint: paintId, layer: meshLayer,
        metalness: standard.metalness, roughness: standard.roughness, opacity: standard.opacity,
        transparent: standard.transparent, depthWrite: standard.depthWrite,
      };
      group.set(material, entry);
      if (paintId) {
        const entries = paint.get(paintId) ?? [];
        entries.push(entry);
        paint.set(paintId, entries);
      }
      return entry.material;
    }

    node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
  });

  return { scene, center, scale, parts, paint, hotspots, layers,
    finishes: [...finishes.values()].flatMap((group) => [...group.values()]) };
}

type Model = ReturnType<typeof inspectModel>;

export function applyLayout(model: Model, mode: Mode, amount: number) {
  for (const layer of ['armor', 'equipment'] as const) {
    for (const node of model.layers.get(layer) ?? []) node.visible = mode !== 'frame';
  }
  for (const { node, origin, offset, stage } of model.parts) {
    let separation = 0;
    if (mode === 'exploded') separation = amount;
    if (mode === 'assembly') {
      const start = (stage ?? 0) * 0.145;
      separation = 1 - MathUtils.smoothstep(amount, start, start + 0.275);
    }
    node.position.copy(origin).addScaledVector(offset, separation);
  }
}

export function applyFinish(model: Model, colors: PaintColors, metalness: number | undefined,
  gloss: number | undefined, mode: Mode, opacity: number) {
  for (const entry of model.finishes) {
    const { material, paint, original, layer } = entry;
    const color = paint && colors[paint];
    if (color) material.color.set(color);
    else material.color.copy(original);
    material.metalness = paint ? metalness ?? entry.metalness : entry.metalness;
    material.roughness = paint && gloss !== undefined ? 1 - gloss : entry.roughness;
    const translucent = mode === 'xray' && opacity < 1 && layer !== undefined && layer !== 'frame';
    const transparent = translucent || entry.transparent;
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.needsUpdate = true;
    }
    material.depthWrite = translucent ? false : entry.depthWrite;
    material.opacity = translucent ? opacity * entry.opacity : entry.opacity;
  }
}
