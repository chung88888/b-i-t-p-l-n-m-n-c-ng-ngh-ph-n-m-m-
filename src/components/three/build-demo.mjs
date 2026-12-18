// Mô hình thủ tục nguyên bản Kurogane-07. Chạy bằng node từ thư mục dự án.
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// GLTFExporter dùng FileReader của trình duyệt để ghép các buffer thành GLB.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const scene = new T.Scene();
scene.name = 'Kurogane-07';
const materials = {};
function material(key, color, metalness, roughness, emissive = 0) {
  materials[key] = new T.MeshStandardMaterial({ color, metalness, roughness, emissive });
  materials[key].name = key === 'paint' ? 'forge-paint' : key;
}
material('paint', '#a9b1b8', 0.38, 0.38);
material('steel', '#5c6875', 0.52, 0.36);
material('bare', '#a3a8ae', 0.58, 0.32);
material('frame', '#272d36', 0.38, 0.52);
material('black', '#151a20', 0.14, 0.64);
material('red', '#a42d35', 0.3, 0.43);
material('redEdge', '#ec5450', 0.3, 0.4);
material('gold', '#d4a35c', 0.4, 0.4);
material('glass', '#9e4130', 0.18, 0.23, '#fd4118');
material('white', '#dfded5', 0.18, 0.5);

let section;
let buffers;
function part(id, name, offset, craft) {
  section = new T.Group();
  section.name = name;
  section.userData = { forgePart: id, forgeLabel: name, forgeExplode: offset };
  buffers = new Map();
  craft();
  for (const [key, pieces] of buffers) {
    const mesh = new T.Mesh(mergeVertices(mergeGeometries(pieces)), materials[key]);
    mesh.name = key;
    section.add(mesh);
    pieces.forEach((geometry) => geometry.dispose());
  }
  scene.add(section);
}

function mesh(geometry, materialKey, position, rotation = [0, 0, 0]) {
  const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation));
  matrix.setPosition(new T.Vector3(...position));
  geometry.applyMatrix4(matrix);
  const list = buffers.get(materialKey) ?? [];
  list.push(geometry);
  buffers.set(materialKey, list);
}

function plate(key, x, y, z, w, h, d, cut = 0.07, rz = 0, rx = 0) {
  const a = w / 2;
  const b = h / 2;
  const c = Math.min(cut, w * 0.35, h * 0.35);
  const edge = Math.min(d * 0.17, c * 0.3);
  const shape = new T.Shape();
  const corners = [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]];
  corners.forEach(([px, py], i) => i === 0 ? shape.moveTo(px, py) : shape.lineTo(px, py));
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: d - 2 * edge, steps: 1, bevelEnabled: true,
    bevelThickness: edge, bevelSize: edge, bevelSegments: 1,
  });
  geometry.deleteAttribute('uv');
  geometry.translate(0, 0, -d / 2 + edge);
  mesh(geometry, key, [x, y, z], [rx, 0, rz]);
}

function cylinder(key, radius, length, a, b, segments = 12, radiusEnd = radius) {
  const start = new T.Vector3(...a);
  const end = new T.Vector3(...b);
  const geometry = new T.CylinderGeometry(radiusEnd, radius, length ?? start.distanceTo(end), segments).toNonIndexed();
  geometry.deleteAttribute('uv');
  geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(
    new T.Vector3(0, 1, 0), end.clone().sub(start).normalize(),
  ));
  mesh(geometry, key, start.add(end).multiplyScalar(0.5).toArray());
}

function pin(x, y, z, r = 0.044) {
  cylinder('black', r * 1.18, null, [x, y, z], [x, y, z + 0.017], 6);
  cylinder('bare', r * 0.67, null, [x, y, z + 0.016], [x, y, z + 0.026], 6);
}

function hotspot(id, x, y, z) {
  const marker = new T.Object3D();
  marker.name = id;
  marker.position.set(x, y, z);
  marker.userData.forgeHotspot = id;
  section.add(marker);
}

part('body', 'Khung thân', [0, 0, -0.09], () => {
  plate('frame', 0, 3.86, 0, 1.65, 1.24, 0.85, 0.22);
  plate('steel', 0, 4.16, -0.06, 1.54, 0.7, 0.92, 0.18);
  plate('paint', 0, 4.49, -0.04, 1.25, 0.15, 0.79, 0.07);
  plate('frame', 0, 3.33, 0, 0.82, 0.59, 0.68, 0.12);
  plate('steel', 0, 3.03, 0.03, 1.24, 0.42, 0.70, 0.14);
  plate('paint', 0, 3.05, 0.408, 0.4, 0.38, 0.13, 0.12);
  plate('red', 0, 3.04, 0.494, 0.23, 0.15, 0.04, 0.07);
  for (let i = 0; i < 4; i++) {
    plate(i % 2 === 0 ? 'bare' : 'frame', 0, 3.27 + i * 0.095, 0.36, 0.56 - i * 0.025, 0.047, 0.12);
  }
  for (const s of [-1, 1]) {
    cylinder('black', 0.15, null, [s * 0.81, 3.19, -0.03], [s * 0.25, 3.46, -0.03]);
    cylinder('bare', 0.06, null, [s * 0.56, 3.11, 0.18], [s * 0.65, 3.71, 0.12]);
    plate('red', s * 0.65, 2.94, 0.39, 0.35, 0.46, 0.24, 0.09, -s * 0.18, -0.25);
    plate('steel', s * 0.63, 2.88, -0.32, 0.31, 0.44, 0.26, 0.07, -s * 0.18);
  }
});

part('armor', 'Giáp ngực', [0, 0.16, 0.64], () => {
  plate('black', 0, 4.1, 0.47, 1.55, 0.48, 0.15, 0.16);
  plate('red', 0, 3.99, 0.57, 0.43, 0.77, 0.20, 0.13);
  plate('frame', 0, 4.03, 0.69, 0.25, 0.41, 0.09, 0.09);
  plate('glass', 0, 4.08, 0.747, 0.115, 0.16, 0.026, 0.036);
  for (const s of [-1, 1]) {
    plate('paint', s * 0.52, 4.22, 0.53, 0.84, 0.36, 0.29, 0.14, s * 0.24, 0.2);
    plate('steel', s * 0.59, 3.95, 0.49, 0.54, 0.31, 0.23, 0.09, s * 0.21);
    plate('black', s * 0.54, 3.95, 0.62, 0.40, 0.17, 0.042, 0.07, s * 0.18);
    for (let i = 0; i < 3; i++) {
      plate('gold', s * 0.54, 3.914 + i * 0.042, 0.651, 0.29, 0.015, 0.024, 0.007, s * 0.12);
    }
    pin(s * 0.76, 4.24, 0.66);
  }
  hotspot('chest', -0.28, 3.87, 0.76);
});

part('head', 'Cụm cảm biến đầu', [0, 0.75, 0.05], () => {
  cylinder('steel', 0.22, null, [0, 4.39, 0], [0, 4.66, 0.02]);
  plate('frame', 0, 4.85, 0.04, 0.62, 0.55, 0.55, 0.15);
  plate('paint', 0, 5.04, 0.02, 0.63, 0.28, 0.57, 0.11, 0, -0.18);
  plate('red', 0, 5.14, 0.03, 0.19, 0.16, 0.51, 0.06);
  plate('black', 0, 4.88, 0.368, 0.48, 0.20, 0.23, 0.07, 0, -0.08);
  plate('glass', 0, 4.908, 0.496, 0.386, 0.041, 0.028, 0.017);
  plate('steel', 0, 4.73, 0.33, 0.36, 0.17, 0.22, 0.075, 0, 0.22);
  plate('black', 0, 4.74, 0.449, 0.205, 0.05, 0.022, 0.022);
  for (const s of [-1, 1]) {
    plate('paint', s * 0.25, 4.8, 0.28, 0.18, 0.32, 0.26, 0.075, s * 0.33);
    plate('steel', s * 0.315, 4.91, -0.04, 0.20, 0.36, 0.30, 0.06, s * 0.21);
    cylinder('frame', 0.105, null, [s * 0.36, 4.91, 0.01], [s * 0.434, 4.91, 0.01]);
    cylinder('gold', 0.065, null, [s * 0.425, 4.91, 0.01], [s * 0.45, 4.91, 0.01]);
  }
  cylinder('bare', 0.024, null, [0.31, 5.00, -0.13], [0.48, 5.46, -0.15], 8, 0.013);
  cylinder('gold', 0.023, null, [0.441, 5.355, -0.147], [0.462, 5.411, -0.149], 8);
  hotspot('head', 0.29, 5.21, 0.37);
});

for (const s of [-1, 1]) {
  const side = s < 0 ? 'trái' : 'phải';
  part('armor', 'Giáp vai ' + side, [0.72 * s, 0.39, 0.02], () => {
    plate('frame', s * 1.15, 4.2, -0.03, 0.87, 0.67, 0.63, 0.17, -s * 0.12);
    plate('paint', s * 1.19, 4.42, 0.02, 0.97, 0.43, 0.85, 0.13, -s * 0.27);
    plate('red', s * 1.39, 4.23, 0.16, 0.40, 0.46, 0.55, 0.11, -s * 0.25);
    plate('paint', s * 1.09, 4.22, 0.42, 0.50, 0.27, 0.18, 0.083, -s * 0.18);
    for (let i = 0; i < 3; i++) {
      plate('gold', s * (1.02 + i * 0.091), 4.45 - i * 0.016, 0.462, 0.058, 0.021, 0.012, 0.008, -s * 0.36);
    }
    pin(s * 0.97, 4.22, 0.52);
    if (s < 0) hotspot('shoulder', -1.38, 4.48, 0.57);
  });

  part('arms', 'Cánh tay ' + side, [1.05 * s, 0.11, 0.03], () => {
    const x = s * 1.30;
    const elbow = s * 1.48;
    const wrist = s * 1.57;
    cylinder('frame', 0.30, null, [s * 0.68, 4.13, 0], [x, 4.13, 0]);
    plate('steel', x, 3.89, 0, 0.34, 0.52, 0.40, 0.10, s * 0.20);
    plate('paint', x, 3.79, 0.215, 0.31, 0.39, 0.16, 0.065, s * 0.29);
    cylinder('black', 0.226, null, [elbow, 3.48, -0.24], [elbow, 3.48, 0.21]);
    cylinder('bare', 0.159, null, [elbow, 3.48, 0.20], [elbow, 3.48, 0.286]);
    cylinder('red', 0.092, null, [elbow, 3.48, 0.285], [elbow, 3.48, 0.315], 8);
    cylinder('bare', 0.043, null, [x, 3.85, -0.22], [elbow, 3.42, -0.22], 8);
    plate('steel', wrist, 3.18, 0.06, 0.43, 0.54, 0.45, 0.10, s * 0.15, 0.12);
    plate('paint', wrist, 3.14, 0.3, 0.40, 0.48, 0.18, 0.12, s * 0.12, 0.13);
    plate('redEdge', wrist, 3.28, 0.395, 0.31, 0.044, 0.025, 0.021, s * 0.16);
    pin(wrist + s * 0.105, 3.09, 0.39, 0.035);
    plate('frame', s * 1.60, 2.79, 0.12, 0.30, 0.26, 0.32, 0.045, s * 0.12);
    for (let i = 0; i < 4; i++) {
      plate('steel', s * (1.496 + i * 0.067), 2.75, 0.29, 0.043, 0.12, 0.083, 0.016);
    }
    if (s > 0) hotspot('elbow', 1.53, 3.55, 0.34);
  });

  part('legs', 'Cụm chân ' + side, [0.63 * s, -0.32, 0.09], () => {
    const hip = s * 0.48;
    const knee = s * 0.69;
    const ankle = s * 0.84;
    plate('frame', hip, 2.46, 0, 0.58, 0.93, 0.58, 0.10, s * 0.19);
    plate('paint', hip, 2.48, 0.31, 0.56, 0.69, 0.26, 0.11, s * 0.17);
    plate('steel', hip, 2.38, -0.30, 0.42, 0.62, 0.27, 0.08, s * 0.19);
    cylinder('bare', 0.058, null, [hip - s * 0.21, 2.63, 0.12], [knee - s * 0.26, 1.92, 0.08]);
    cylinder('frame', 0.235, null, [knee - s * 0.27, 1.82, 0.07], [knee + s * 0.27, 1.82, 0.07]);
    cylinder('gold', 0.144, null, [knee + s * 0.26, 1.82, 0.07], [knee + s * 0.32, 1.82, 0.07]);
    plate('red', knee, 1.82, 0.34, 0.51, 0.43, 0.29, 0.115, s * 0.12);
    plate('paint', knee, 1.89, 0.50, 0.37, 0.25, 0.08, 0.068, s * 0.12);
    plate('frame', ankle, 1.09, -0.02, 0.62, 1.09, 0.56, 0.13, s * 0.15);
    plate('steel', ankle, 1.01, -0.16, 0.64, 0.93, 0.46, 0.14, s * 0.11);
    plate('paint', ankle, 1.08, 0.33, 0.62, 0.88, 0.35, 0.15, s * 0.12, -0.13);
    plate('black', ankle, 1.14, 0.521, 0.26, 0.36, 0.035, 0.07, s * 0.12, -0.10);
    for (let i = 0; i < 5; i++) {
      plate(i === 0 ? 'gold' : 'steel', ankle - s * 0.01, 1.03 + i * 0.055, 0.548 - i * 0.005, 0.189, 0.024, 0.018, 0.006, s * 0.13, -0.13);
    }
    pin(ankle - s * 0.18, 1.3, 0.49, 0.036);
    pin(ankle + s * 0.19, 0.82, 0.51, 0.036);
    cylinder('bare', 0.075, null, [ankle + s * 0.30, 0.55, -0.11], [knee + s * 0.32, 1.72, -0.18]);
    plate('frame', ankle, 0.36, 0.04, 0.55, 0.36, 0.58, 0.1);
    plate('black', ankle, 0.15, 0.25, 0.72, 0.19, 1.15, 0.05);
    plate('paint', ankle, 0.29, 0.36, 0.62, 0.21, 0.87, 0.072, 0, 0.18);
    plate('red', ankle, 0.25, 0.725, 0.56, 0.15, 0.23, 0.045);
    for (let i = 0; i < 3; i++) {
      plate('steel', ankle, 0.078, 0.09 + i * 0.24, 0.66, 0.05, 0.11, 0.024);
    }
    if (s > 0) hotspot('legs', 1.11, 1.44, 0.50);
  });
}

part('body', 'Mô-đun lưng', [0, 0.24, -0.9], () => {
  plate('frame', 0, 4.13, -0.56, 1.08, 1.16, 0.53, 0.15);
  plate('paint', 0, 4.12, -0.85, 0.68, 0.83, 0.24, 0.12);
  plate('red', 0, 4.36, -1.00, 0.34, 0.28, 0.08, 0.09);
  for (const s of [-1, 1]) {
    const x = s * 0.68;
    plate('steel', x, 4.3, -0.62, 0.4, 1.13, 0.54, 0.14, -s * 0.15);
    plate('red', x, 4.44, -0.84, 0.37, 0.63, 0.29, 0.10, -s * 0.14);
    plate('frame', x, 4.52, -1.00, 0.24, 0.39, 0.047, 0.061, -s * 0.14);
    for (let i = 0; i < 4; i++) {
      plate('bare', x, 4.41 + i * 0.056, -1.033, 0.18, 0.025, 0.029, 0.006, -s * 0.14);
    }
    cylinder('steel', 0.164, null, [x, 3.64, -0.73], [x, 3.84, -0.66], 12, 0.225);
    cylinder('black', 0.13, null, [x, 3.614, -0.745], [x, 3.66, -0.72]);
  }
  hotspot('backpack', 0.63, 4.61, -1.08);
});

part('weapon', 'Đạo cụ gắn tay', [-0.84, -0.12, 0.43], () => {
  plate('black', -1.68, 2.8, 0.35, 0.20, 0.29, 0.38, 0.04, -0.1);
  plate('steel', -1.70, 2.61, 0.51, 0.30, 0.68, 0.37, 0.07, -0.10);
  plate('paint', -1.71, 2.63, 0.74, 0.31, 0.58, 0.16, 0.075, -0.10);
  plate('red', -1.73, 2.43, 0.82, 0.27, 0.13, 0.06, 0.035, -0.10);
  plate('frame', -1.79, 2.13, 0.52, 0.21, 0.43, 0.30, 0.03, -0.15);
  plate('gold', -1.80, 2.00, 0.687, 0.22, 0.10, 0.04, 0.022, -0.15);
  pin(-1.70, 2.71, 0.83, 0.032);
  hotspot('weapon', -1.90, 2.48, 0.84);
});

const output = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(new URL('../../../public/models/kurogane-07.glb', import.meta.url), Buffer.from(output));
