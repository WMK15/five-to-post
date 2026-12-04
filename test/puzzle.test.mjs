import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, generate, countSolutions, simulate } from '../src/puzzle.mjs';
test('daily boards are deterministic, varied and have one distinct winning route', () => {
  const fingerprints = new Set();
  for (let i=0;i<730;i++) {
    const day=dayKey(new Date(Date.UTC(2026,11,1+i)));
    const spec=generate(day);
    assert.deepEqual(generate(day),spec);
    assert.equal(countSolutions(spec),1,day);
    assert.equal(simulate(spec,[0,1,2,3,4]).ok,false,day);
    assert.equal(new Set([spec.start,spec.end,...spec.stops,...spec.blocked]).size,8,day);
    fingerprints.add(JSON.stringify({...spec,day:undefined}));
  }
  assert.ok(fingerprints.size>690);
});
test('rejects tampered or incomplete dispatch orders',()=>{
  const spec=generate('2026-12-04');
  for(const order of [[0,1],[1,1,2,3,4],[0,1,2,3,27]]) assert.equal(simulate(spec,order).ok,false);
});
