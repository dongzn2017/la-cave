const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../lib/three.min.js');
const scope = vm.createContext({ THREE, makeTex: () => new THREE.Texture() });
const source = fs.readFileSync(path.join(__dirname, '../specimens.js'), 'utf8');
const { makeSpecimen, poseSpecimen, specimenCatalog } = vm.runInContext(source + '\n;({makeSpecimen,poseSpecimen,specimenCatalog})', scope);

for (const [kind, profile] of Object.entries(specimenCatalog)) {
  test(`${kind}: independent rigs, shared geometry, reachable silhouette`, () => {
    const first = makeSpecimen(kind), second = makeSpecimen(kind), surfaces = [], copies = [];
    first.model.traverse(part => { if (part.isMesh) surfaces.push(part); });
    second.model.traverse(part => { if (part.isMesh) copies.push(part); });
    assert.ok(surfaces.length > 1 && surfaces.length <= 32);
    surfaces.forEach((mesh, index) => assert.equal(mesh.geometry, copies[index].geometry));
    for (const name of Object.keys(first.bones)) assert.notEqual(first.bones[name], second.bones[name]);
    for (const [moving, stunned] of [[false,false],[true,false],[false,true]]) {
      poseSpecimen(kind, first.bones, 1.4, 1.9, moving, stunned);
      const bounds = new THREE.Box3().setFromObject(first.model);
      assert.ok(Number.isFinite(bounds.min.x + bounds.min.y + bounds.min.z + bounds.max.x + bounds.max.y + bounds.max.z));
      assert.ok(bounds.min.y < profile.aim && bounds.max.y > profile.aim);
    }
  });
}

test('coil: skin follows independent skeletons without separating at joints', () => {
  const rig = makeSpecimen('coil'), skin = rig.model.children.find(child => child.isSkinnedMesh);
  const second = makeSpecimen('coil').model.children.find(child => child.isSkinnedMesh);
  assert.notEqual(skin.skeleton, second.skeleton); assert.equal(skin.skeleton.bones.length, 13);
  const weights = skin.geometry.attributes.skinWeight, points = skin.geometry.attributes.position;
  for (const phase of [0,2,4,6,8,10]) {
    poseSpecimen('coil', rig.bones, phase, phase, true, false); rig.model.updateMatrixWorld(true);
    for (let vertex = 32; vertex < weights.count; vertex++) {
      assert.ok(Math.abs(weights.getX(vertex) + weights.getY(vertex) - 1) < 0.0001);
      const before = skin.boneTransform(vertex-32, new THREE.Vector3().fromBufferAttribute(points, vertex-32));
      const after = skin.boneTransform(vertex, new THREE.Vector3().fromBufferAttribute(points, vertex));
      assert.ok(before.distanceTo(after) < 0.23);
    }
  }
});