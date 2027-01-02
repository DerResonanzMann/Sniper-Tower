import assert from 'node:assert/strict';
import { waldNetz } from '../waldobjekte.js';
for (const holz of [false,true]) {
  const mesh = waldNetz(holz);
  const {min,max} = mesh.boundingBox;
  assert.ok(Math.abs(Math.max(max.x-min.x,max.z-min.z)-2)<1e-5);
  assert.equal(min.y,0);
  assert.ok(mesh.index.count/3 <= 241);
  for (const attr of Object.values(mesh.attributes)) assert.ok(attr.array.every(Number.isFinite));
  assert.ok(mesh.attributes.uv.array.every(v => v>=0 && v<=1));
  assert.ok(mesh.index.array.every(i => i<mesh.attributes.position.count));
  console.log(holz ? 'Stumpf' : 'Fels', mesh.index.count/3, 'Dreiecke');
}
