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
scene.userData = { forgeIllustration: true, forgeRevision: 2 };
const materials = {};
function material(key, color, metalness, roughness, emissive = 0) {
  materials[key] = new T.MeshStandardMaterial({ color, metalness, roughness, emissive });
  materials[key].name = ['ivory', 'alloy', 'copper'].includes(key) ? 'forge-paint-' + key : key;
}
material('ivory', '#c6c4b7', 0.28, 0.38);
material('alloy', '#575d64', 0.65, 0.32);
material('copper', '#aa4a30', 0.48, 0.38);
material('gunmetal', '#22282d', 0.52, 0.45);
material('rubber', '#13171b', 0.05, 0.72);
material('pin', '#a7aeb4', 0.75, 0.24);
material('signal', '#ff9a48', 0.25, 0.30, '#d45912');
material('ink', '#33352f', 0.1, 0.64);

const origins = new Map([[scene, new T.Vector3()]]);
function pivot(parent, name, xyz) {
  const group = new T.Group();
  group.name = name;
  const origin = new T.Vector3(...xyz);
  origins.set(group, origin);
  group.position.copy(origin).sub(origins.get(parent));
  parent.add(group);
  return group;
}

let section;
let buffers;
function part(parent, name, layer, craft, offset, step) {
  section = new T.Group();
  section.name = name;
  section.userData = layer === 'frame'
    ? { forgeLayer: layer, forgeLabel: name }
    : { forgeLayer: layer, forgeLabel: name, forgeExplode: offset, forgeStage: step };
  buffers = new Map();
  craft();
  const origin = origins.get(parent);
  section.children.forEach((marker) => marker.position.sub(origin));
  for (const [key, pieces] of buffers) {
    const geometry = mergeVertices(mergeGeometries(pieces));
    geometry.translate(-origin.x, -origin.y, -origin.z);
    const mesh = new T.Mesh(geometry, materials[key]);
    mesh.name = key;
    section.add(mesh);
    pieces.forEach((piece) => piece.dispose());
  }
  parent.add(section);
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
  cylinder('gunmetal', r * 1.18, null, [x, y, z], [x, y, z + 0.017], 6);
  cylinder('pin', r * 0.67, null, [x, y, z + 0.016], [x, y, z + 0.026], 6);
}

function hotspot(id, x, y, z) {
  const marker = new T.Object3D();
  marker.name = id;
  marker.position.set(x, y, z);
  marker.userData.forgeHotspot = id;
  section.add(marker);
}

function link(key, width, depth, a, b) {
  const [x, y, z] = a.map((coordinate, index) => (coordinate + b[index]) / 2);
  plate(key, x, y, z, width, Math.hypot(b[0] - a[0], b[1] - a[1]), depth, width * 0.25,
    Math.atan2(a[0] - b[0], b[1] - a[1]));
}

function piston(a, b, radius) {
  const end = a.map((value, index) => T.MathUtils.lerp(value, b[index], 0.6));
  cylinder('alloy', radius, null, a, end);
  cylinder('pin', radius * 0.58, null, end, b);
  const collar = a.map((value, index) => T.MathUtils.lerp(value, b[index], 0.13));
  cylinder('copper', radius * 1.14, null, a, collar, 10);
}

function bearing(axis, point, radius, width) {
  const ends = (distance) => [-1, 1].map((side) =>
    point.map((value, index) => value + (index === axis ? side * distance : 0)));
  cylinder('gunmetal', radius, null, ...ends(width / 2), 20);
  cylinder('alloy', radius * 0.75, null, ...ends(width / 2 + 0.026), 16);
  cylinder('copper', radius * 0.55, null, ...ends(width / 2 + 0.039), 12);
  cylinder('pin', radius * 0.23, null, ...ends(width / 2 + 0.055), 8);
}

function vents(x, y, z, width, count, rake = 0) {
  const height = count * 0.052;
  plate('gunmetal', x, y, z, width + 0.046, height + 0.052, 0.038, 0.035, rake);
  for (let i = 0; i < count; i++) {
    const rise = (i - (count - 1) / 2) * 0.052;
    plate(i ? 'alloy' : 'copper', x - Math.sin(rake) * rise, y + Math.cos(rake) * rise,
      z + 0.028, width, 0.022, 0.034, 0.008, rake, 0.2);
  }
}

// Each pivot owns its stationary bearing and the mechanism that rotates with it.
const pelvis = pivot(scene, 'pivot-pelvis', [0, 2.87, 0]);
const torso = pivot(pelvis, 'pivot-waist', [0, 3.28, 0]);
const head = pivot(torso, 'pivot-neck', [0, 4.50, 0]);
part(pelvis, 'Cụm hông', 'frame', () => {
  plate('gunmetal', 0, 2.91, 0, 1.12, 0.43, 0.65, 0.135);
  bearing(0, [0, 2.85, 0], 0.19, 1.13);
  bearing(1, [0, 3.21, 0], 0.25, 0.24);
});
part(torso, 'Lồng ngực và sống lưng', 'frame', () => {
  plate('gunmetal', 0, 3.94, 0, 0.55, 0.96, 0.56, 0.16);
  for (const s of [-1, 1]) {
    link('alloy', 0.17, 0.38, [s * 0.24, 3.53, 0], [s * 0.87, 4.19, 0]);
    link('gunmetal', 0.20, 0.47, [s * 0.20, 4.36, 0], [s * 0.98, 4.20, 0]);
    piston([s * 0.56, 3.91, 0.25], [s * 0.26, 3.22, 0.25], 0.063);
    piston([s * 0.62, 4.08, -0.27], [s * 0.23, 3.55, -0.27], 0.052);
    for (let i = 0; i < 4; i++) {
      plate('alloy', s * 0.26, 3.57 + i * 0.155, -0.32, 0.29, 0.082, 0.13, 0.031, s * 0.18);
    }
  }
  for (let i = 0; i < 6; i++) {
    plate(i % 2 ? 'alloy' : 'gunmetal', 0, 3.26 + i * 0.106, 0.24, 0.42, 0.053, 0.26, 0.025);
  }
  cylinder('copper', 0.154, null, [0, 4.03, 0.23], [0, 4.03, 0.38], 14);
  cylinder('signal', 0.068, null, [0, 4.03, 0.38], [0, 4.03, 0.396], 12);
  bearing(0, [0, 4.42, 0], 0.142, 0.46);
});
part(head, 'Khung cảm biến', 'frame', () => {
  plate('alloy', 0, 4.72, 0, 0.39, 0.46, 0.41, 0.10);
  bearing(0, [0, 4.72, 0.01], 0.115, 0.43);
  plate('gunmetal', 0, 4.78, 0.23, 0.38, 0.15, 0.13, 0.049);
  plate('signal', 0, 4.79, 0.304, 0.217, 0.046, 0.015, 0.013);
  hotspot('head', 0.20, 5.03, 0.42);
});
part(head, 'Vỏ đầu', 'armor', () => {
  plate('ivory', 0, 4.99, -0.005, 0.66, 0.24, 0.56, 0.11, 0, -0.16);
  plate('gunmetal', 0, 4.86, -0.229, 0.57, 0.36, 0.19, 0.085);
  plate('ivory', 0, 4.63, 0.25, 0.43, 0.16, 0.20, 0.052, 0, 0.23);
  for (const s of [-1, 1]) {
    plate('ivory', s * 0.276, 4.79, 0.13, 0.166, 0.29, 0.38, 0.055, -s * 0.20);
    plate('copper', s * 0.229, 4.93, 0.27, 0.122, 0.08, 0.067, 0.025, s * 0.24);
    pin(s * 0.27, 4.73, 0.337, 0.027);
  }
  cylinder('gunmetal', 0.037, null, [-0.26, 4.94, -0.19], [-0.41, 5.30, -0.28], 8, 0.020);
  cylinder('copper', 0.021, null, [-0.409, 5.28, -0.274], [-0.429, 5.34, -0.288], 8);
}, [0.02, 0.76, 0.08], 4);

part(torso, 'Giáp ngực', 'armor', () => {
  plate('copper', 0, 3.92, 0.47, 0.29, 0.64, 0.15, 0.10, 0, 0.24);
  plate('gunmetal', 0, 4.066, 0.572, 0.18, 0.175, 0.046, 0.069);
  pin(0, 4.066, 0.601, 0.055);
  for (const s of [-1, 1]) {
    plate('ivory', s * 0.51, 4.18, 0.37, 0.96, 0.41, 0.40, 0.16, s * 0.21, 0.23);
    plate('ivory', s * 0.47, 3.91, 0.395, 0.73, 0.27, 0.31, 0.09, s * 0.27, -0.18);
    plate('ink', s * 0.48, 4.257, 0.583, 0.23, 0.019, 0.012, 0.006, s * 0.21);
    vents(s * 0.53, 3.998, 0.583, 0.34, 3, s * 0.21);
    pin(s * 0.79, 4.11, 0.566, 0.05);
  }
}, [0, 0.12, 0.93], 2);
hotspot('chest', -0.25, 4.41, 0.67);
part(pelvis, 'Giáp hông', 'armor', () => {
  for (const s of [-1, 1]) {
    plate('ivory', s * 0.344, 2.95, 0.38, 0.57, 0.42, 0.27, 0.14, s * 0.19, 0.20);
    plate('copper', s * 0.465, 2.83, 0.506, 0.21, 0.07, 0.041, 0.023, s * 0.18);
    pin(s * 0.21, 3.05, 0.55, 0.037);
  }
}, [0, -0.28, 0.75], 1);

for (const s of [-1, 1]) {
  const side = s < 0 ? 'trái' : 'phải';
  const shoulder = [s * 1.13, 4.14, 0];
  const elbow = [s * 1.39, 3.52, 0.016];
  const wrist = [s * 1.52, 2.88, 0.14];
  const arm = pivot(torso, 'pivot-shoulder-' + side, shoulder);
  const forearm = pivot(arm, 'pivot-elbow-' + side, elbow);
  const hand = pivot(forearm, 'pivot-wrist-' + side, wrist);
  part(arm, 'Khung cánh tay ' + side, 'frame', () => {
    bearing(0, shoulder, 0.214, 0.41);
    link('gunmetal', 0.30, 0.33, [shoulder[0], 4.12, 0], elbow);
    for (const z of [-0.22, 0.20]) {
      piston([shoulder[0] - s * 0.058, 4.06, z], [elbow[0] + s * 0.07, 3.48, z], 0.069);
    }
  });
  part(forearm, 'Khung cẳng tay ' + side, 'frame', () => {
    bearing(2, elbow, 0.154, 0.43);
    link('gunmetal', 0.25, 0.33, elbow, wrist);
    for (const dx of [-0.10, 0.10]) {
      piston([elbow[0] + dx, 3.45, 0.19], [wrist[0] + dx, 2.94, 0.23], 0.049);
    }
    if (s > 0) hotspot('elbow', elbow[0] + 0.16, elbow[1] + 0.03, 0.34);
  });
  part(hand, 'Bàn tay ' + side, 'frame', () => {
    bearing(1, wrist, 0.112, 0.19);
    plate('alloy', wrist[0], 2.74, 0.16, 0.26, 0.224, 0.25, 0.05);
    for (let i = 0; i < 4; i++) {
      const x = wrist[0] + (i - 1.5) * 0.060;
      plate('gunmetal', x, 2.66, 0.24, 0.048, 0.134, 0.105, 0.014);
      plate('pin', x, 2.69, 0.289, 0.043, 0.048, 0.018, 0.013);
    }
  });
  part(arm, 'Giáp vai ' + side, 'armor', () => {
    const x = shoulder[0];
    plate('gunmetal', x, 4.24, -0.02, 0.72, 0.52, 0.64, 0.17, -s * 0.22);
    plate('ivory', x + s * 0.17, 4.38, 0.01, 0.88, 0.36, 0.82, 0.125, -s * 0.33);
    plate('ivory', x + s * 0.31, 4.20, -0.017, 0.45, 0.51, 0.70, 0.12, -s * 0.17);
    plate('copper', x + s * 0.32, 4.24, 0.37, 0.28, 0.28, 0.075, 0.082, -s * 0.24);
    for (let i = 0; i < 3; i++) {
      plate('ink', x + s * (0.03 + i * 0.085), 4.484 - i * 0.027, 0.442,
        0.043, 0.024, 0.013, 0.007, -s * 0.33);
    }
    pin(x + s * 0.07, 4.24, 0.428, 0.038);
  }, [s * 0.88, 0.50, 0.06], 3);
  if (s < 0) {
    part(arm, 'Điểm vai', 'frame', () => hotspot('shoulder', shoulder[0] - 0.27, 4.52, 0.55));
  }
  part(forearm, 'Giáp tay ' + side, 'armor', () => {
    const x = (wrist[0] + elbow[0]) / 2;
    plate('ivory', x, 3.18, 0.287, 0.43, 0.55, 0.20, 0.098, s * 0.17, 0.12);
    plate('ivory', x + s * 0.14, 3.17, -0.11, 0.33, 0.51, 0.40, 0.086, s * 0.16);
    plate('copper', x, 3.32, 0.407, 0.32, 0.106, 0.045, 0.032, s * 0.17);
    pin(x + s * 0.09, 3.06, 0.397);
  }, [s * 0.92, 0.07, 0.38], 3);

  const hip = [s * 0.54, 2.81, 0];
  const knee = [s * 0.73, 1.79, 0.095];
  const ankle = [s * 0.84, 0.48, -0.075];
  const thigh = pivot(pelvis, 'pivot-hip-' + side, hip);
  const shin = pivot(thigh, 'pivot-knee-' + side, knee);
  const foot = pivot(shin, 'pivot-ankle-' + side, ankle);
  part(thigh, 'Khung đùi ' + side, 'frame', () => {
    bearing(0, hip, 0.19, 0.39);
    link('gunmetal', 0.30, 0.44, hip, knee);
    for (const dx of [-0.19, 0.19]) {
      piston([hip[0] + dx, 2.67, 0.14], [knee[0] + dx, 1.86, 0.18], 0.074);
    }
  });
  part(shin, 'Khung ống chân ' + side, 'frame', () => {
    bearing(0, knee, 0.223, 0.46);
    link('gunmetal', 0.32, 0.39, knee, ankle);
    for (const dx of [-0.21, 0.21]) {
      piston([knee[0] + dx, 1.65, 0.18], [ankle[0] + dx, 0.56, 0.14], 0.075);
      piston([knee[0] + dx, 1.66, -0.19], [ankle[0] + dx, 0.54, -0.19], 0.056);
    }
    for (let i = 0; i < 4; i++) {
      plate('alloy', ankle[0] - s * 0.06, 0.84 + i * 0.17, -0.24, 0.50, 0.057, 0.118, 0.023, s * 0.16);
    }
    if (s > 0) hotspot('legs', ankle[0] + 0.36, 1.45, 0.58);
  });
  part(foot, 'Khung bàn chân ' + side, 'frame', () => {
    bearing(0, ankle, 0.147, 0.44);
    plate('gunmetal', ankle[0], 0.22, 0.10, 0.59, 0.36, 0.78, 0.12);
    for (let i = 0; i < 4; i++) {
      plate('rubber', ankle[0], 0.085, -0.22 + 0.24 * i, 0.70, 0.12, 0.19, 0.035);
    }
  });
  part(thigh, 'Giáp đùi ' + side, 'armor', () => {
    const x = (hip[0] + knee[0]) / 2;
    plate('ivory', x, 2.37, 0.297, 0.55, 0.72, 0.24, 0.105, s * 0.17, 0.07);
    plate('gunmetal', x + s * 0.24, 2.30, -0.015, 0.22, 0.64, 0.54, 0.075, s * 0.19);
    plate('copper', x, 2.49, 0.441, 0.35, 0.074, 0.044, 0.025, s * 0.18);
    pin(x - s * 0.13, 2.21, 0.43, 0.038);
  }, [s * 0.62, 0.0, 0.71], 1);
  part(shin, 'Giáp ống chân ' + side, 'armor', () => {
    plate('copper', knee[0], 1.82, 0.376, 0.48, 0.43, 0.26, 0.12, s * 0.11);
    plate('ivory', ankle[0], 1.14, 0.315, 0.67, 1.00, 0.31, 0.164, s * 0.12, -0.11);
    plate('ivory', ankle[0] + s * 0.255, 1.04, -0.036, 0.26, 0.81, 0.68, 0.113, s * 0.18);
    vents(ankle[0], 1.10, 0.52, 0.28, 5, s * 0.12);
    pin(ankle[0] + s * 0.17, 1.41, 0.496, 0.044);
    pin(ankle[0] - s * 0.17, 0.80, 0.477, 0.036);
  }, [s * 0.77, -0.25, 0.42], 0);
  part(foot, 'Mũi chân ' + side, 'armor', () => {
    plate('ivory', ankle[0], 0.263, 0.32, 0.64, 0.26, 0.62, 0.09, 0, 0.22);
    plate('copper', ankle[0], 0.155, 0.59, 0.53, 0.17, 0.29, 0.055);
  }, [s * 0.35, 0.06, 0.94], 0);

  if (s > 0) {
    part(forearm, 'Khiên', 'equipment', () => {
      const x = 1.81;
      plate('gunmetal', x, 3.10, -0.02, 0.66, 1.45, 0.23, 0.205, 0.17, 0.21);
      plate('ivory', x, 3.11, 0.132, 0.57, 1.36, 0.16, 0.173, 0.17, 0.21);
      plate('copper', x, 3.38, 0.295, 0.31, 0.53, 0.065, 0.09, 0.17, 0.21);
      vents(x + 0.043, 2.94, 0.23, 0.26, 4, 0.17);
      pin(x - 0.19, 3.35, 0.278);
      pin(x + 0.21, 2.96, 0.253);
      plate('gunmetal', x - 0.27, 3.15, -0.094, 0.40, 0.23, 0.26, 0.06);
    }, [1.20, -0.19, -0.42], 5);
  } else {
    part(hand, 'Đạo cụ tay', 'equipment', () => {
      plate('gunmetal', -1.65, 2.71, 0.27, 0.31, 0.31, 0.40, 0.060);
      plate('ivory', -1.73, 2.39, 0.40, 0.38, 0.71, 0.37, 0.12, -0.10, 0.10);
      plate('copper', -1.72, 2.51, 0.61, 0.32, 0.15, 0.11, 0.040, -0.10);
      vents(-1.78, 2.27, 0.617, 0.205, 4, -0.10);
      for (const dx of [-0.09, 0.09]) {
        cylinder('gunmetal', 0.072, null, [-1.80 + dx, 1.81, 0.42], [-1.77 + dx, 2.16, 0.42]);
        cylinder('copper', 0.081, null, [-1.80 + dx, 1.87, 0.42], [-1.796 + dx, 1.95, 0.42]);
      }
      hotspot('weapon', -1.96, 2.44, 0.68);
    }, [-1.08, -0.36, 0.33], 5);
  }
}

part(torso, 'Mô-đun lưng', 'equipment', () => {
  plate('gunmetal', 0, 3.99, -0.55, 1.17, 0.85, 0.55, 0.15);
  plate('ivory', 0, 4.09, -0.845, 0.66, 0.71, 0.20, 0.12);
  for (const s of [-1, 1]) {
    const x = s * 0.63;
    plate('ivory', x, 4.19, -0.65, 0.46, 1.18, 0.55, 0.13, -s * 0.21);
    plate('copper', x, 4.52, -0.89, 0.32, 0.23, 0.13, 0.083, -s * 0.21);
    for (let i = 0; i < 5; i++) {
      plate('alloy', x, 3.98 + i * 0.062, -0.957 - i * 0.004, 0.29, 0.026, 0.083, 0.008, -s * 0.16);
    }
    cylinder('alloy', 0.195, null, [x, 3.51, -0.78], [x, 3.72, -0.67], 16, 0.22);
    cylinder('gunmetal', 0.15, null, [x, 3.48, -0.80], [x, 3.53, -0.774], 16);
    cylinder('copper', 0.10, null, [x, 3.472, -0.805], [x, 3.50, -0.789], 12);
  }
  hotspot('backpack', 0.63, 4.71, -1.01);
}, [0, 0.32, -1.20], 5);

const output = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(new URL('../../../public/models/kurogane-07.glb', import.meta.url), Buffer.from(output));
