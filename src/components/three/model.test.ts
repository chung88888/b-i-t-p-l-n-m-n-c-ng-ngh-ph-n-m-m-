import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { applyFinish, applyLayout, inspectModel } from './model';

async function demo() {
  const bytes = Uint8Array.from(readFileSync('public/models/kurogane-07.glb'));
  return (await new GLTFLoader().parseAsync(bytes.buffer, '/models/')).scene;
}

describe('viewer model capabilities', () => {
  it('normalizes untagged models without advertising unsupported controls', () => {
    const scene = new Group();
    scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    const model = inspectModel(scene);
    expect(model.parts).toEqual([]);
    expect(model.hotspots).toEqual([]);
    expect(model.paint.size).toBe(0);
    expect(model.layers.size).toBe(0);
    expect(model.scale).toBeCloseTo(5.2);
    expect(model.scene).not.toBe(scene);
  });

  it('exports a complete nested mechanical frame with separate shells and equipment', async () => {
    const model = inspectModel(await demo());
    expect([...model.paint.keys()].sort()).toEqual(['accent', 'armor', 'frame']);
    expect(model.hotspots).toHaveLength(7);
    expect(model.parts).toHaveLength(16);
    expect(model.layers.get('frame')!.length).toBeGreaterThanOrEqual(14);
    const knee = model.scene.getObjectByName('pivot-knee-phải')!;
    const greave = model.parts.find(({ label }) => label === 'Giáp ống chân phải')!.node;
    const ankle = knee.getObjectByName('pivot-ankle-phải')!;
    const before = ankle.getWorldPosition(new Vector3());
    knee.rotation.x = 0.3;
    expect(ankle.getWorldPosition(new Vector3()).distanceTo(before)).toBeGreaterThan(0.3);
    expect(greave.parent).toBe(knee);
  });

  it('keeps the frame fixed during staged assembly and separates shell visibility from X-ray', async () => {
    const model = inspectModel(await demo());
    const foot = model.parts.find(({ label }) => label === 'Mũi chân trái')!;
    const head = model.parts.find(({ label }) => label === 'Vỏ đầu')!;
    const frame = model.layers.get('frame')!.map((node) => node.position.clone());
    applyLayout(model, 'assembly', 0.45);
    expect(foot.node.position.equals(foot.origin)).toBe(true);
    expect(head.node.position.distanceTo(head.origin)).toBeGreaterThan(0.5);
    applyLayout(model, 'exploded', 1);
    expect(foot.node.position.distanceTo(foot.origin)).toBeCloseTo(foot.offset.length());
    applyLayout(model, 'frame', 0);
    expect(model.parts.every(({ node }) => !node.visible)).toBe(true);
    expect(model.layers.get('frame')!.every((node, index) => node.visible && node.position.equals(frame[index]))).toBe(true);
    applyLayout(model, 'xray', 0);
    expect(model.parts.every(({ node, origin }) => node.visible && node.position.equals(origin))).toBe(true);
  });

  it('isolates X-ray and paint and restores the original PBR values', async () => {
    const source = await demo();
    const model = inspectModel(source);
    const sibling = inspectModel(source);
    const sample = model.paint.get('armor')![0];
    const neighboringMaterial = sibling.paint.get('armor')![0].material;
    applyFinish(model, { armor: '#ee2222' }, 0.9, 0.8, 'xray', 0.25);
    expect(sample.material.color.getHexString()).toBe('ee2222');
    expect(sample.material.metalness).toBe(0.9);
    expect(sample.material.roughness).toBeCloseTo(0.2);
    expect(sample.material.opacity).toBe(0.25);
    expect(sample.material.depthWrite).toBe(false);
    expect(neighboringMaterial.opacity).toBe(1);
    applyFinish(model, {}, undefined, undefined, 'full', 0.25);
    expect(sample.material.color.equals(sample.original)).toBe(true);
    expect(sample.material.roughness).toBe(sample.roughness);
    expect(sample.material.metalness).toBe(sample.metalness);
    expect(sample.material.transparent).toBe(false);
    expect(sample.material.depthWrite).toBe(true);
  });
});
