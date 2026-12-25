import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, context, next) => id === 'three' ? { url: new URL('../vendor/three.module.js', import.meta.url).href, shortCircuit: true } : next(id, context) });
const { treeModel, bushModel, flowerModel, SPRUCE, PINE, BIRCH, LEAF, VARIANTS } = await import('../js/tree-models.js');
const triangles = (g) => g.attributes.position.count / 3;

test('puut pysyvät puhelimelle sopivina: lähellä alle 400 ja kaukana alle 100 kolmiota', () => {
  for (const kind of [SPRUCE, PINE, BIRCH, LEAF]) {
    for (let v = 0; v < VARIANTS; v++) assert.ok(triangles(treeModel(kind, 'near', v)) < 400);
    assert.ok(triangles(treeModel(kind, 'far')) < 100);
  }
  assert.ok(triangles(bushModel()) < 120 && triangles(flowerModel()) < 90);
});
test('mallit ovat ehjiä, seisovat maassa ja ovat oikean korkuisia', () => {
  for (const kind of [SPRUCE, PINE, BIRCH, LEAF]) for (const [band, v] of [['near', 0], ['near', 1], ['far', 0]]) {
    const g = treeModel(kind, band, v); g.computeBoundingBox();
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
    assert.ok(Math.abs(g.boundingBox.min.y) < 0.05, `${kind} ${band} ${g.boundingBox.min.y}`);
    assert.ok(g.boundingBox.max.y > 7.5 && g.boundingBox.max.y < 12.5, `${kind} ${band} ${g.boundingBox.max.y}`);
    assert.ok(g.attributes.uv.array.every((t) => t > 0 && t < 1));
  }
});
test('saman lajin kaksi muotoa eroavat, mutta malli on joka kerta sama', () => {
  for (const kind of [SPRUCE, PINE, BIRCH, LEAF]) {
    assert.notDeepEqual(treeModel(kind, 'near', 0).attributes.position.array, treeModel(kind, 'near', 1).attributes.position.array);
    assert.deepEqual(treeModel(kind, 'near', 0).attributes.position.array, treeModel(kind, 'near', 0).attributes.position.array);
  }
});
