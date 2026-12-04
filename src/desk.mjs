import * as T from 'three';

const CELL = 1.04;
const tilePosition = (i) => [(i % 5 - 2) * CELL, (Math.floor(i / 5) - 2) * CELL];

function artwork(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function deskGrain() {
  return artwork(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#61412d'; ctx.fillRect(0, 0, w, h);
    let seed = 331;
    const rnd = () => ((seed = Math.imul(1664525,seed)+1013904223 | 0) >>> 0) / 4294967296;
    for (let n = 0; n < 1450; n++) {
      const y = rnd()*h, x = rnd()*w, d = 28 + rnd()*215;
      ctx.strokeStyle = rnd()>.5 ? 'rgba(225,165,105,.095)' : 'rgba(16,7,4,.13)';
      ctx.lineWidth = .3 + rnd()*2;
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+d*.27,y+2+rnd()*3,x+d*.72,y-4,x+d,y);
      ctx.stroke();
    }
    for (const y of [103, 255, 407]){
      ctx.fillStyle='#2f211b'; ctx.fillRect(0,y,w,2);
      ctx.fillStyle='#a16c45'; ctx.fillRect(0,y+2,w,1);
    }
  });
}

function labelTexture(word, ink, kind) {
  return artwork(192, 192, (ctx,w,h) => {
    ctx.strokeStyle = ink; ctx.fillStyle = ink;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    if (kind === 'stamp') {
      ctx.lineWidth=4;
      for (const r of [72, 62]) {ctx.beginPath();ctx.arc(96,96,r,0,Math.PI*2);ctx.stroke();}
      ctx.font='bold 112px Georgia';ctx.fillText(word,96,103);
      for(let i=0;i<4;i++){
        ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(167,81+i*10);ctx.lineTo(w-4,81+i*10);ctx.stroke();
      }
    } else if (kind === 'grid') {
      ctx.globalAlpha=.7;ctx.font='bold 24px Georgia';ctx.textAlign='left';ctx.fillText(word,14,22);
      ctx.globalAlpha=.5;ctx.lineWidth=2;
      for(const [x,y,dx,dy] of [[8,8,1,1],[184,8,-1,1],[8,184,1,-1],[184,184,-1,-1]]){
        ctx.beginPath();ctx.moveTo(x+dx*15,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*15);ctx.stroke();
      }
    } else {
      ctx.font='900 '+(kind==='box'?54:61)+'px system-ui';
      ctx.fillText(word,w/2,155);
      ctx.lineWidth=4;
      ctx.fillRect(28,181,w-56,4);
    }
  });
}

function envelopeArtwork() {
  return artwork(256, 168, (ctx,w,h) => {
    ctx.fillStyle='#fae8bc';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#a77845';ctx.lineWidth=4;ctx.strokeRect(6,6,w-12,h-12);
    ctx.strokeStyle='#d0ae74';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(6,9);ctx.lineTo(128,96);ctx.lineTo(250,9);
    ctx.moveTo(6,158);ctx.lineTo(93,72);ctx.moveTo(250,158);ctx.lineTo(163,72);ctx.stroke();
    ctx.fillStyle='#a43226';ctx.fillRect(199,17,33,31);
    ctx.strokeStyle='#ffdb9d';ctx.setLineDash([3,3]);ctx.strokeRect(201,19,29,27);ctx.setLineDash([]);
    ctx.font='bold 26px Georgia';ctx.fillStyle='#946d42';ctx.fillText('DL',106,145);
  });
}

export function createDesk(host, puzzle, onLost) {
  const renderer = new T.WebGLRenderer({antialias:true, alpha:false, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor('#221a15');
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.domElement.setAttribute('aria-hidden','true');
  renderer.domElement.addEventListener('webglcontextlost',onLost);
  host.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera();
  camera.position.set(1.13,7.55,7.15);
  camera.lookAt(0,0,0);
  scene.add(new T.HemisphereLight('#ffecd0','#554b5f',1.65));
  const light=new T.DirectionalLight('#ffe1ba',1.9);
  light.position.set(-3,5,-2); scene.add(light);
  const lamp=new T.PointLight('#ffb367',9,7,1.6);
  lamp.position.set(-3.3,2,-2.2);scene.add(lamp);

  const materials=new Map(), geometry=new Map();
  function material(color,roughness=.82,metalness=0){
    const k=[color,roughness,metalness].join('/');
    if(!materials.has(k)) materials.set(k,new T.MeshStandardMaterial({color,roughness,metalness}));
    return materials.get(k);
  }
  function mesh(parent, geom, mat, x,y,z) {
    const m=new T.Mesh(geom,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function block(parent,w,h,d,x,y,z,mat) {
    const k=[w,h,d].join('/');
    if(!geometry.has(k)) geometry.set(k,new T.BoxGeometry(w,h,d));
    return mesh(parent,geometry.get(k),typeof mat==='string'?material(mat):mat,x,y,z);
  }
  function flat(parent,w,d,x,y,z,texture) {
    const m=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    }),x,y,z);
    m.rotation.x=-Math.PI/2;return m;
  }
  const brass=material('#a6763c',.46,.38);
  const edge=material('#39231b');
  block(scene,17,.15,17,0,-.32,0,new T.MeshStandardMaterial({map:deskGrain(),roughness:.92}));
  block(scene,5.55,.37,5.55,0,-.19,.04,edge);
  block(scene,5.46,.14,5.46,0,-.055,0,material('#241c18'));
  for(const side of [-1,1]) {
    block(scene,5.54,.13,.13,0,.02,side*2.69,brass);
    block(scene,.13,.13,5.4,side*2.69,.02,0,brass);
  }
  const rivetGeo=new T.CylinderGeometry(.046,.051,.02,12);
  for(const x of [-2.69,2.69])for(const z of [-2.69,2.69]){
    mesh(scene,rivetGeo,material('#e0ae65',.42,.45),x,.1,z);
    block(scene,.065,.004,.009,x,.112,z,'#573921');
  }

  const plaques = [], footprints=[], shutters=new Map(), failureMarks=[];
  const stampedMaterials=[material('#a14331'),material('#174d45')];
  const borderTexture=artwork(128,128,(ctx)=>{
    ctx.shadowColor='#17120c';ctx.shadowBlur=20;
    ctx.fillStyle='rgba(22,13,8,.31)';ctx.fillRect(15,15,98,98);
  });
  for (let i=0;i<25;i++) {
    const [x,z] = tilePosition(i), p = puzzle.stops.indexOf(i);
    const start=i===puzzle.start, box=i===puzzle.end, closed=puzzle.blocked.includes(i);
    const color=closed?'#434747':box?'#86392c':start?'#37594f':p!==-1?'#bfa079':(i%2?'#a99168':'#ba9f78');
    block(scene,.994,.122,.994,x,.045,z,color);
    if(!closed) {
      const type=start?'start':box?'box':p!==-1?'stamp':'grid';
      const number=String.fromCharCode(65+i%5)+(Math.floor(i/5)+1);
      const label=flat(scene,.93,.93,x,.108,z,labelTexture(start?'IN':box?'BOX':p!==-1?String(p+1):number,start||box?'#fff1ce':p!==-1?'#632416':'#523b24',type));
      label.material.toneMapped=false;
    }
    if (closed) {
      const gate=new T.Group();gate.position.set(x,.1,z);scene.add(gate);shutters.set(i,gate);
      block(gate,.9,.11,.89,0,.053,0,'#303a3a');
      for(let q=-3;q<=3;q++){
        block(gate,.83,.051,.07,0,.123,q*.111,material('#555d56',.64,.19));
        block(gate,.82,.015,.013,0,.149,q*.111,'#798278');
      }
      for(const q of [-1,1]) block(gate,.065,.15,.92,q*.421,.085,0,brass);
      block(gate,.27,.045,.085,0,.165,0,'#262a26');
    }
    if (box) {
      block(scene,.83,.065,.29,x,.129,z-.065,brass);
      block(scene,.695,.031,.153,x,.163,z-.065,'#171211');
      for(const side of [-1,1]) mesh(scene,rivetGeo,brass,x+side*.39,.171,z-.065);
    }
    if(p!==-1) {
      const press=new T.Group();
      press.position.set(x,0,z);scene.add(press);
      mesh(press,new T.CylinderGeometry(.22,.23,.08,20),brass,0,.16,0);
      mesh(press,new T.CylinderGeometry(.075,.085,.27,16),stampedMaterials[p],0,.31,0);
      mesh(press,new T.SphereGeometry(.118,16,10),stampedMaterials[p],0,.46,0).scale.y=.76;
      press.visible=false;plaques[p]=press;
    }
    const trail=block(scene,.27,.012,.045,x,.114,z+.363,material('#34665b'));
    trail.visible=false;footprints[i]=trail;
    const fail=block(scene,.70,.019,.075,x,closed?.276:.122,z+.376,new T.MeshBasicMaterial({color:'#e17755'}));
    fail.visible=false;failureMarks[i]=fail;
  }
  const envelope=new T.Group(); scene.add(envelope);
  const shadow=flat(scene,.82,.58,0,.122,0,borderTexture);
  block(envelope,.63,.027,.429,0,0,0,material('#ddbe8a').clone());
  flat(envelope,.626,.422,0,.015,0,envelopeArtwork());
  const envelopeStamps=[[-.175,-.072],[-.012,-.05]].map(([x,z],i)=>{
    const m=flat(envelope,.138,.138,x,.017,z,labelTexture(String(i+1),i?'#174d45':'#99382b','stamp'));
    m.visible=false;return m;
  });

  // A fixed floor at the mailbox mouth hides paper below the desk, not by shrinking it.
  renderer.localClippingEnabled=true;
  const mailPlane=new T.Plane(new T.Vector3(0,1,0),-.178);
  function hideBelowSlot(active) {
    for(const part of envelope.children){
      const next=active?[mailPlane]:null;
      if(Boolean(part.material.clippingPlanes)===active)continue;
      part.material.clippingPlanes=next;
      part.material.needsUpdate=true;
    }
  }

  let raf=0, renderFrame=0, finished=null, disposed=false, resolvePlayback=null;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const paint=()=>{if(!disposed)renderer.render(scene,camera);};
  function fit() {
    if(disposed)return;
    const w=host.clientWidth, h=host.clientHeight;
    if(!w||!h)return;
    const aspect=w/h;
    const halfHeight=Math.max(2.39,(aspect<1.25?3.36:2.99)/aspect);
    camera.left=-halfHeight*aspect;camera.right=halfHeight*aspect;
    camera.top=halfHeight;camera.bottom=-halfHeight;
    camera.near=.1;camera.far=40;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);paint();
  }
  const resize=new ResizeObserver(fit);resize.observe(host);

  function locate(x,z,y=.157,turn=0,tilt=0) {
    envelope.position.set(x,y,z);envelope.rotation.set(tilt,turn,0);
    shadow.position.x=x;shadow.position.z=z;
  }
  function display(count) {envelopeStamps.forEach((m,i)=>{m.visible=i<count;});}
  function clear() {
    if(raf)cancelAnimationFrame(raf);raf=0;
    if(renderFrame)cancelAnimationFrame(renderFrame);renderFrame=0;
    for(const m of footprints)m.visible=false;
    for(const mark of failureMarks)mark.visible=false;
    hideBelowSlot(false);envelope.scale.setScalar(1);
    for(const m of plaques){m.visible=false;m.position.y=0;}
    for(const m of shutters.values())m.position.y=.1;
    envelope.visible=true;shadow.visible=true;display(0);
    locate(...tilePosition(puzzle.start));
  }
  function shutterImpact(result) {
    const last=result.path.at(-1), prior=result.path.at(-2);
    if(!shutters.has(last)||prior===undefined)return null;
    const [x,z]=tilePosition(prior),[gx,gz]=tilePosition(last);
    return {x,z,dx:gx-x,dz:gz-z};
  }
  function settle(result) {
    clear();finished=result;
    if(result){
      for(const i of result.path)footprints[i].visible=true;
      const last=result.path.at(-1), impact=shutterImpact(result);
      if(impact)locate(impact.x+impact.dx*.20,impact.z+impact.dz*.20);
      else locate(...tilePosition(last));
      display(result.stamp);
      if(result.ok){envelope.visible=false;shadow.visible=false;}
      else {footprints[last].visible=false;failureMarks[last].visible=true;}
    }
    paint();
  }
  const ease=(t)=>t*t*(3-2*t);
  function play(result,cue=()=>{}) {
    clear();finished=result;
    if(reduce.matches) {settle(result);cue(result.ok?'drop':puzzle.blocked.includes(result.path.at(-1))?'shutter':'return');return Promise.resolve();}
    return new Promise((resolve)=>{
      resolvePlayback=resolve;
      const events=[];
      let stamps=0;
      const impact=shutterImpact(result);
      const limit=result.path.length-(impact?1:0);
      for(let j=1;j<limit;j++){
        const a=tilePosition(result.path[j-1]),b=tilePosition(result.path[j]);
        const i=result.path[j];
        events.push({duration:116,cueName:'slide',hit:.09,render(t){
          const u=ease(t), sway=Math.sin(Math.PI*t);
          locate(T.MathUtils.lerp(a[0],b[0],u),T.MathUtils.lerp(a[1],b[1],u),.17+sway*.053,sway*(b[0]-a[0])*.12);
          if(t>.92)footprints[i].visible=true;
        }});
        if(i===puzzle.stops[stamps]){
          const s=stamps++;
          events.push({duration:460,cueName:'stamp',hit:.37,render(t){
            const press=plaques[s];press.visible=t<.85;
            const down=t<.37?ease(t/.37):t<.56?1:1-ease(Math.min(1,(t-.56)/.29));
            press.position.y=T.MathUtils.lerp(.65,.05,down);
            locate(b[0],b[1],.168-.012*down);
            if(t>=.37)display(s+1);
          }});
        }
      }
      const last=result.path.at(-1), [x,z]=tilePosition(last);
      if(result.ok) {
        events.push({duration:490,cueName:'drop',hit:.75,render(t){
          const lift=ease(Math.min(1,t/.44)), feed=ease(Math.max(0,(t-.44)/.56));
          hideBelowSlot(t>.44);
          locate(x,z+.105*(1-lift)-.065*lift,.17+.205*lift-.43*feed,0,-1.46*lift);
          if(t>.49)shadow.visible=false;
          if(t>=1)envelope.visible=false;
        }});
      } else {
        events.push({duration:365,cueName:impact?'shutter':'return',hit:impact?.46:.15,render(t){
          if(impact){
            const touch=impact.dx===0?.37:.31;
            const advance=t<.46?touch*ease(t/.46):touch-(touch-.20)*ease((t-.46)/.54);
            const recoil=Math.max(0,(t-.46)/.54), gate=shutters.get(last);
            gate.position.y=.1+(t>.46?Math.sin(recoil*Math.PI*3)*.038*(1-recoil):0);
            locate(impact.x+impact.dx*advance,impact.z+impact.dz*advance,.168+.036*Math.sin(Math.PI*recoil),.27*Math.sin(Math.PI*recoil));
          } else locate(x,z,.162+.044*Math.sin(Math.PI*t),.17*Math.sin(Math.PI*t));
          if(t>=.46){footprints[last].visible=false;failureMarks[last].visible=true;}
        }});
      }
      let start=performance.now(), j=0;
      function draw(event,t){
        if(!event.heard&&t>=event.hit){event.heard=true;cue(event.cueName);}
        event.render(t);
      }
      const frame=(now)=>{
        if(disposed){resolve();return;}
        while(j<events.length&&now-start>=events[j].duration){
          draw(events[j],1);start+=events[j].duration;j++;
        }
        if(j===events.length){
          envelope.scale.setScalar(1);settle(finished);resolvePlayback=null;resolve();return;
        }
        draw(events[j],Math.max(0,(now-start)/events[j].duration));paint();
        raf=requestAnimationFrame(frame);
      };
      renderFrame=requestAnimationFrame(frame);
    });
  }

  clear();fit();
  return {settle,play,dispose(){
    disposed=true;resolvePlayback?.();resolvePlayback=null;
    if(raf)cancelAnimationFrame(raf);
    if(renderFrame)cancelAnimationFrame(renderFrame);
    resize.disconnect();
    const seen=new Set();
    scene.traverse((obj)=>{
      for(const r of [obj.geometry,obj.material?.map,obj.material]){
        if(r&&!seen.has(r)){seen.add(r);r.dispose();}
      }
    });
    renderer.dispose();renderer.domElement.remove();
  }};
}
