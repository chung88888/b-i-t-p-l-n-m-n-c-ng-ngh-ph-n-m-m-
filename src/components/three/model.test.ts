import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { inspectModel } from './model';

describe('viewer model capabilities', () => {
  it('does not advertise custom controls for an untagged model', () => {
    const scene = new Group();
    scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    const model = inspectModel(scene);
    expect(model.parts).toEqual([]);
    expect(model.hotspots).toEqual([]);
    expect(model.paint.size).toBe(0);
    expect(model.scale).toBeCloseTo(5.2);
    expect(model.scene).not.toBe(scene);
  });

  it('loads the original GLB with six paint groups and seven hotspots', async () => {
    const bytes = Uint8Array.from(readFileSync('public/models/kurogane-07.glb'));
    const { scene } = await new GLTFLoader().parseAsync(bytes.buffer, '/models/');
    const model = inspectModel(scene);
    expect([...model.paint.keys()].sort()).toEqual(['armor', 'arms', 'body', 'head', 'legs', 'weapon']);
    expect(model.hotspots.map(({ id }) => id).sort()).toEqual([
      'backpack', 'chest', 'elbow', 'head', 'legs', 'shoulder', 'weapon',
    ]);
    expect(model.parts.length).toBeGreaterThan(8);
    const sample = model.paint.get('head')?.[0];
    expect(sample?.material.color).not.toBe(sample?.original);
    const sibling = inspectModel(scene).paint.get('head')?.[0];
    expect(sample?.material).not.toBe(sibling?.material);
  });
});
