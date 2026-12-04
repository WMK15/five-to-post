import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, generate, simulate } from '../src/puzzle.mjs';

const orders=[];
function permute(order,rest){
  if(!rest.length){orders.push(order);return;}
  for(const card of rest) permute([...order,card],rest.filter(id=>id!==card));
}
permute([],[0,1,2,3,4]);

// Check the route geometry independently of the generator's own solver.
function reachesBox(spec,order){
  const delta=[[0,-1],[1,0],[0,1],[-1,0]];
  let x=spec.start%5,y=Math.floor(spec.start/5);
  const path=[spec.start];
  for(const id of order){
    const {dir,count}=spec.cards[id];
    for(let i=0;i<count;i++){
      x+=delta[dir][0];y+=delta[dir][1];
      if(Math.min(x,y)<0||Math.max(x,y)>4)return false;
      path.push(x+5*y);
    }
  }
  if(path.some(cell=>spec.blocked.includes(cell))||path.indexOf(spec.end)!==path.length-1)return false;
  const [one,two]=spec.stops.map(cell=>path.indexOf(cell));
  return one>0&&two>one;
}

test('a decade of daily puzzles always gives the letter one route through both postmarks to the box',()=>{
  for(let i=0;i<3653;i++){
    const day=dayKey(new Date(Date.UTC(2026,11,4+i)));
    const spec=generate(day), unique=new Set();
    for(const order of orders){
      const delivered=reachesBox(spec,order);
      if(simulate(spec,order).ok!==delivered) assert.fail(day+' '+order.join(',')+' disagrees with the route geometry');
      if(delivered)unique.add(order.map(id=>spec.cards[id].dir+':'+spec.cards[id].count).join(','));
    }
    assert.equal(unique.size,1,day);
  }
});
