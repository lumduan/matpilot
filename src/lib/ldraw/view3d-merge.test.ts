import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { mergeStill } from './view3d';

/** A part as LDrawLoader makes one: an unindexed geometry with a group per colour. */
function part(materials: THREE.Material[], at: [number, number, number]) {
  const geometry = new THREE.BufferGeometry();
  // Two triangles, one per colour.
  const positions = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array(18).fill(0), 3));
  geometry.addGroup(0, 3, 0);
  geometry.addGroup(3, 3, 1);
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.position.set(...at);
  return mesh;
}

describe('the robot model, merged for the 3D view', () => {
  const red = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x0000ff });

  it('draws its still parts as one mesh a colour, where they were, and keeps a moving part apart', () => {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.position.set(100, 0, 0);
    body.add(part([red, blue], [10, 0, 0]), part([red, blue], [20, 0, 0]));
    const finger = new THREE.Group();
    finger.name = 'claw-right.ldr';
    finger.add(part([red, blue], [0, 5, 0]));
    root.add(body, finger);

    mergeStill(THREE, mergeGeometries, root, ['claw-right.ldr']);

    const meshes = root.children.filter((child) => (child as THREE.Mesh).isMesh) as THREE.Mesh[];
    expect(meshes.map((mesh) => mesh.material)).toEqual([red, blue]);
    expect(body.children).toHaveLength(0);
    // The finger is still its own group, its part merged inside it by colour, so it can turn.
    const own = root.getObjectByName('claw-right.ldr')!;
    expect(own.children.map((child) => (child as THREE.Mesh).material)).toEqual([red, blue]);
    const fingerReds = (own.children[0] as THREE.Mesh).geometry.getAttribute('position');
    expect(Array.from({ length: fingerReds.count }, (_, i) => fingerReds.getY(i))).toContain(5);
    // Each merged mesh holds both parts' triangles of its colour, moved to where they stood.
    const reds = meshes[0]!.geometry.getAttribute('position');
    expect(reds.count).toBe(6);
    const xs = Array.from({ length: reds.count }, (_, i) => reds.getX(i));
    expect(Math.min(...xs)).toBe(110);
    expect(Math.max(...xs)).toBe(121);
  });

  it('leaves the model as it is when a part has no material yet', () => {
    const root = new THREE.Group();
    const mesh = part([red, blue], [0, 0, 0]);
    (mesh as unknown as { material: unknown }).material = [red, '16'];
    root.add(mesh);
    mergeStill(THREE, mergeGeometries, root, []);
    expect(root.children).toEqual([mesh]);
  });

  it('keeps every submodel a group of its own, even one no part turns yet', () => {
    const root = new THREE.Group();
    const arm = new THREE.Group();
    arm.name = 'arm.ldr';
    arm.userData.type = 'Model';
    arm.add(part([red, blue], [0, 0, 0]), part([red, blue], [0, 0, 10]));
    const brick = new THREE.Group();
    brick.name = '3001.dat';
    brick.userData.type = 'Part';
    brick.add(part([red, blue], [50, 0, 0]));
    root.add(arm, brick);
    mergeStill(THREE, mergeGeometries, root);
    // The part's group is merged away into the model; the submodel keeps its place and its parts.
    expect(root.getObjectByName('3001.dat')?.children ?? []).toHaveLength(0);
    expect(root.getObjectByName('arm.ldr')?.children).toHaveLength(2);
  });
});
