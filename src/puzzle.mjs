export const size = 5;
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const vectors = [[0,-1],[1,0],[0,1],[-1,0]];
const names = ['North','East','South','West'];
export const arrows = ['↑','→','↓','←'];
const hash = (str) => [...str].reduce((h,c)=>Math.imul(h ^ c.charCodeAt(0),16777619)>>>0,2166136261);
function random(seed) {
  return (n) => { seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5; return (seed>>>0)%n; };
}
const queue = (n) => Array.from({length:n}, (_,i)=>i);
export function generate(day) {
  const rand = random(hash(day) || 1);
  for (let t=0; t<2500; t++) {
    let x=rand(5), y=rand(5), start=y*5+x, previous=-1;
    const visited=[start], cards=[], stops=[];
    for (let i=0; i<5; i++) {
      const options=[];
      for (let dir=0; dir<4; dir++) {
        if (dir===previous || dir===(previous+2)%4 && previous>=0) continue;
        const [dx,dy]=vectors[dir];
        for (let count=1; count<=2; count++) {
          const a=x+dx*count,b=y+dy*count;
          if (a<0||b<0||a>=5||b>=5||visited.includes(b*5+a)) break;
          options.push({dir,count});
        }
      }
      if (!options.length) break;
      const {dir,count}=options[rand(options.length)]; previous=dir;
      const [dx,dy]=vectors[dir];
      for(let j=0;j<count;j++){x+=dx;y+=dy;visited.push(y*5+x);}
      cards.push({dir,count});
      if(i===0 || i===2) stops.push(y*5+x);
    }
    if(cards.length!==5 || visited.length<8) continue;
    for(let i=4;i>0;i--){const j=rand(i+1);[cards[i],cards[j]]=[cards[j],cards[i]];}
    const spare=queue(25).filter(c=>!visited.includes(c));
    const blocked=[];
    while(blocked.length<4) blocked.push(spare.splice(rand(spare.length),1)[0]);
    const spec={day,start,stops,end:visited.at(-1),blocked,cards:cards.map((card,id)=>({...card,id,label:names[card.dir]}))};
    if (simulate(spec,queue(5)).ok) continue;
    const solutions=countSolutions(spec);
    if(solutions===1) return spec;
  }
  // Independently verified fallback; generation bounds startup work.
  return {day,start:6,stops:[11,22],end:19,blocked:[3,13,16,18],cards:[
    {id:0,dir:1,count:2,label:'East'},{id:1,dir:2,count:2,label:'South'},
    {id:2,dir:1,count:1,label:'East'},{id:3,dir:2,count:1,label:'South'},
    {id:4,dir:0,count:1,label:'North'}
  ]};
}
export function simulate(spec, order) {
  let x=spec.start%5,y=Math.floor(spec.start/5),stamp=0;
  const path=[spec.start];
  const result=(ok,message)=>({ok,message,path,stamp});
  if(order.length!==spec.cards.length || new Set(order).size!==order.length || order.some(id=>spec.cards[id]===undefined)) return result(false,'Load all five directions first.');
  for (const id of order) {
    const {dir,count}=spec.cards[id];
    const [dx,dy]=vectors[dir];
    for (let i=0;i<count;i++) {
      x+=dx;y+=dy;const cell=y*5+x;
      if(x<0||y<0||x>=5||y>=5) return result(false,'The letter went off the map.');
      path.push(cell);
      if(spec.blocked.includes(cell)) return result(false,'A shuttered block stopped the route.');
      if(cell===spec.stops[stamp]) stamp++;
      else if(spec.stops.indexOf(cell)>stamp) return result(false,'Postmark 1 has to come before postmark 2.');
    }
  }
  if(stamp<spec.stops.length) return result(false,'The route missed a postmark.');
  return x+y*5===spec.end ? result(true,'Delivered before lights out.') : result(false,'The route didn’t finish at the drop box.');
}
export function countSolutions(spec) {
  const solutions=new Set();
  const visit=(p,remain)=>{
    if(!remain.length){ if(simulate(spec,p).ok) solutions.add(p.map(i=>spec.cards[i].dir+':'+spec.cards[i].count).join(',')); return; }
    for(const id of remain) visit([...p,id],remain.filter(i=>i!==id));
  };
  visit([],queue(5));
  return solutions.size;
}
