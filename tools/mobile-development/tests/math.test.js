import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { Vector3 as BabylonVector } from '@babylonjs/core/Maths/math.vector';
describe('isolated 3D math', () => {
  it('computes a Three.js vector length', () => expect(new Vector3(3, 4, 0).length()).toBe(5));
  it('computes a Babylon.js vector length', () => expect(new BabylonVector(3, 4, 0).length()).toBe(5));
});
