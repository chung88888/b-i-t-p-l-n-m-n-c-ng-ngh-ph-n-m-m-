import { Box3, Mesh, Vector3, type Color, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const PART_NAMES = {
  head: 'Đầu',
  body: 'Thân',
  arms: 'Tay',
  legs: 'Chân',
  armor: 'Giáp',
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

type Paint = { material: MeshStandardMaterial; original: Color };
type Part = { node: Object3D; origin: Vector3; offset: Vector3; anchor: Vector3; label: string };

export type Capabilities = {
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
  const paint = new Map<PartId, Paint[]>();
  const clones = new Map<PartId, Map<Material, MeshStandardMaterial>>();

  scene.traverse((node) => {
    const { forgePart, forgeExplode, forgeLabel, forgeHotspot, forgeHotspotDetail } = node.userData;
    if (
      typeof forgePart === 'string' && Object.hasOwn(PART_NAMES, forgePart)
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
        label: typeof forgeLabel === 'string' && forgeLabel ? forgeLabel : PART_NAMES[forgePart as PartId],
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
    while (owner && !Object.hasOwn(PART_NAMES, owner.userData.forgePart)) owner = owner.parent;
    if (!owner) return;
    const id = owner.userData.forgePart as PartId;

    function prepare(material: Material) {
      const standard = material as MeshStandardMaterial;
      if (!standard.color || !/^forge-paint(?:$|-)/.test(material.name)) return material;
      const group = clones.get(id) ?? new Map<Material, MeshStandardMaterial>();
      clones.set(id, group);
      const existing = group.get(material);
      if (existing) return existing;
      const copy = standard.clone();
      group.set(material, copy);
      const entries = paint.get(id) ?? [];
      entries.push({ material: copy, original: standard.color.clone() });
      paint.set(id, entries);
      return copy;
    }

    node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
  });

  return { scene, center, scale, parts, paint, hotspots };
}
