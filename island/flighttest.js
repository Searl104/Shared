// Two thumbs, the motion switch, reckless pilots and layout. node sticktest.js
const {chromium,devices}=require('playwright'),fs=require('fs'),root=__dirname;
(async()=>{
 const make=light=>{let h=fs.readFileSync(root+'/index.html','utf8').replace(/renderer\.debug\.onShaderError = .*\n/,'\n').replace('/* rig */','window.__f={camera,controls,island,input,sticks,speed,facing,fly,takeOff,floorAt,flying:()=>flying,tilt:()=>tilt};'+(light?'setPaused(true);sharp=.4;resize();':''));return light?h.replace('\n  paintAll();\n','\n'):h;};
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const open=async(opt,light,init)=>{const c=await b.newContext(opt),p=await c.newPage();p.err=[];p.on('pageerror',e=>p.err.push(e.message));if(init)await p.addInitScript(init);
  await p.route('https://rig.test/**',r=>r.fulfill({body:make(light),contentType:'text/html'}));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
  await p.goto('https://rig.test/');await p.waitForFunction(()=>window.__f&&!document.getElementById('reset').disabled,null,{timeout:30000});p.cdp=await c.newCDPSession(p);return p;};
 const phone={...devices['iPhone 14'],deviceScaleFactor:1};
 const see=p=>p.evaluate(()=>{const f=__f,q=f.camera.position,d=f.camera.getWorldDirection(q.clone());window.__was??=q.clone();const m=q.clone().sub(window.__was),flat=Math.hypot(d.x,d.z);window.__was=q.clone();
   return{ahead:+((m.x*d.x+m.z*d.z)/flat).toFixed(1),right:+((-m.x*d.z+m.z*d.x)/flat).toFixed(1),up:+m.y.toFixed(1),head:Math.round(Math.atan2(d.x,-d.z)*57.3),flying:f.flying()};});
 const thumbs=async(p)=>{const at=async id=>{const r=await p.locator(id).boundingBox();return{x:r.x+r.width/2,y:r.y+r.height/2};},L=await at('#left'),R=await at('#right'),pts={};
   const send=type=>p.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:Object.values(pts)});
   return{down:async s=>{pts[s]={...(s==='L'?L:R),id:s==='L'?1:2};await send('touchStart');},move:async(s,dx,dy)=>{const o=s==='L'?L:R;pts[s]={x:o.x+dx,y:o.y+dy,id:s==='L'?1:2};await send('touchMove');},up:async s=>{delete pts[s];await send(Object.keys(pts).length?'touchMove':'touchEnd');}};};
 const steer=async()=>{const p=await open(phone,true),t=await thumbs(p),out=[];const go=async(n,s,dx,dy)=>{await see(p);await t.down(s);await t.move(s,dx,dy);await p.waitForTimeout(1500);out.push([n,await see(p)]);await t.move(s,0,0);await t.up(s);await p.waitForFunction(()=>!__f.flying(),null,{timeout:9000});};
   await see(p);await go('right stick up','R',0,-60);await go('right stick down','R',0,60);await go('right stick right','R',60,0);await go('left stick up','L',0,-60);await go('left stick down','L',0,60);await go('left stick right','L',60,0);await go('left stick left','L',-60,0);
   await see(p);await t.down('L');await t.down('R');await t.move('L',50,-30);await t.move('R',0,-60);await p.waitForTimeout(1500);out.push(['both: turn, rise, go',await see(p)]);
   const live=await p.evaluate(()=>JSON.stringify(__f.sticks));await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.waitForFunction(()=>!__f.flying(),null,{timeout:9000});const a=await see(p);await p.waitForTimeout(500);out.push(['after letting go',await see(p)]);
   return'STICKS '+live+'\n'+out.map(o=>'  '+o[0].padEnd(22)+JSON.stringify(o[1])).join('\n')+'\n  errors '+JSON.stringify(p.err);};
 const motion=async()=>{const p=await open(phone,true,()=>{window.claude={use:async()=>({state:async()=>'granted',request:async()=>{}})};window.__b=40;window.__g=0;const ask=async()=>{window.__ok=1;return'granted'};DeviceOrientationEvent.requestPermission=ask;DeviceMotionEvent.requestPermission=ask;setInterval(()=>window.__ok&&dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:window.__b,gamma:window.__g})),30);}),out=[];
   await p.touchscreen.tap(195,250);await p.locator('#motion').tap();await p.waitForFunction(()=>__f.tilt()==='on',null,{timeout:6000});await p.waitForTimeout(500);await see(p);await p.waitForTimeout(800);out.push(['held level',await see(p)]);
   for(const[n,bb,g]of[['tip away',14,0],['tip toward',66,0],['tip right',40,28],['tip left',40,-28]]){await p.evaluate(([x,y])=>{__b=x;__g=y;},[bb,g]);await p.waitForTimeout(500);await see(p);await p.waitForTimeout(1200);out.push([n,await see(p)]);await p.evaluate(()=>{__b=40;__g=0;});await p.waitForTimeout(900);}
   await p.touchscreen.tap(195,250);await p.locator('#motion').tap();await p.waitForFunction(()=>!__f.flying(),null,{timeout:9000});out.push(['switched off',await see(p)]);return'MOTION\n'+out.map(o=>'  '+o[0].padEnd(22)+JSON.stringify(o[1])).join('\n')+'\n  errors '+JSON.stringify(p.err);};
 const crash=async()=>{const p=await open({viewport:{width:320,height:320}},true);return'RECKLESS '+JSON.stringify(await p.evaluate(()=>{const f=__f,c=f.camera.position,S=f.sticks,I=f.island;let s=11;const R=()=>(s=s*16807%2147483647)/2147483647;const cols=I.monoliths.filter(m=>m.kind>6),low=I.monoliths.filter(m=>m.kind===5||m.kind===6);
   let gnd=1e9,n=0,bad=0,inGroup=0,inCol=0,inFallen=0,jump=0,skim=0,far=0,gapG=99,minCol=99;const was=c.clone();
   for(let k=0;k<50;k++){const a=R()*6.28,r=60+R()*270;c.set(Math.cos(a)*r,80,Math.sin(a)*r);f.takeOff();f.facing.set(-.1,R()*6.28,0);f.speed.set(0,0,0);was.copy(c);
    for(let i=0;i<1800;i++){if(i%70===0){S.right.x=(R()*2-1)*.8;S.right.y=k%5?-1:R()*2-1;S.left.x=(R()*2-1)*.7;S.left.y=k%3?1:R()*2-1;}
     f.fly(1/60);n++;const g=c.y-Math.max(I.height(c.x,c.z),0);gnd=Math.min(gnd,g);if(g<6)skim++;far=Math.max(far,Math.hypot(c.x,c.z));if(!isFinite(c.x+c.y+c.z))bad++;
     const d=c.distanceTo(was);if(d>jump)jump=d;was.copy(c);
     for(const m of I.groups){const q=Math.hypot(c.x-m.x,c.z-m.z)-m.size;if(c.y<m.top){gapG=Math.min(gapG,q);if(q<1.2)inGroup++;}}
     if(i%3===0){for(const m of cols)if(Math.abs(c.x-m.x)<5&&Math.abs(c.z-m.z)<5&&Math.hypot(c.x-m.x,c.z-m.z)<4.8){minCol=Math.min(minCol,c.y-m.top);if(c.y<m.top+1)inCol++;}
      for(const m of low)if(Math.hypot(c.x-m.x,c.z-m.z)<m.size*.5&&c.y<m.top+.8)inFallen++;}}
    S.left.x=S.left.y=S.right.x=S.right.y=0;let m=0;while(f.flying()&&m++<900)f.fly(1/60);if(f.flying())bad+=1000;}
   return{minutes:Math.round(n/3600),lowest:+gnd.toFixed(1),timeSkimmingPct:Math.round(skim/n*100),insideStanding:inGroup,closestStanding:+gapG.toFixed(1),insideColumns:inCol,closestOverColumn:+minCol.toFixed(1),insideFallen:inFallen,biggestStepPerFrame:+jump.toFixed(2),farthest:Math.round(far),broken:bad};}));};
 const fit=async(w,h,touch=true)=>{const p=await open({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch},false);await p.evaluate(()=>document.getElementById('left').classList.add('live'));await p.waitForTimeout(300);await p.screenshot({path:`s-${w}.png`});
   return`FIT ${w}x${h} `+JSON.stringify(await p.evaluate(()=>{const r=[...document.querySelectorAll('button,.stick')].filter(e=>e.offsetWidth).map(e=>[e.id,e.getBoundingClientRect()]);const m=r.find(x=>x[0]==='motion')?.[1];return{inside:r.every(([,b])=>b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&b.top>=0),overlap:r.flatMap(([i,a],x)=>r.slice(x+1).filter(([,q])=>a.left<q.right-1&&q.left<a.right-1&&a.top<q.bottom-1&&q.top<a.bottom-1).map(([j])=>i+'/'+j)),motionOff:m?Math.round(m.left+m.width/2-innerWidth/2):'hidden'};}));};
 for(const batch of process.argv[2]==='fit'?[[()=>fit(320,568)],[()=>fit(390,664)],[()=>fit(844,390)]]:[[steer,motion,crash]])console.log((await Promise.all(batch.map(f=>f().catch(e=>'FAILED '+e.message.slice(0,300))))).join('\n'));
 await b.close();
})();
