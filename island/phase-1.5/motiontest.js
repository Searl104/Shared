// Every way the permission can go, each on its own emulated iPhone.
const {chromium,devices}=require('playwright'),fs=require('fs'),root=__dirname;
(async()=>{
 const html=fs.readFileSync(root+'/index.html','utf8').replace('\n  paintAll();\n','\n').replace('/* rig */','window.__f={input,tilt:()=>tilt};setPaused(true);sharp=.4;resize();');
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 // o: gate state, iPhone reply, which sensor speaks
 const run=async([name,o,taps=1])=>{const c=await b.newContext({...devices['iPhone 14'],deviceScaleFactor:1}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));
  await p.addInitScript(o=>{const key='gate';window.__log=[];const get=()=>sessionStorage[key]||o.gate;
   window.claude={use:async()=>o.gate==='absent'?null:{state:async()=>get(),request:async()=>{__log.push('gate asked');if(o.reload){sessionStorage[key]='granted';location.reload();await new Promise(()=>{});}else sessionStorage[key]=o.after||get();}}};
   const ask=async()=>{__log.push('phone asked, live '+navigator.userActivation.isActive+', same tick '+!!window.__tap);if(o.throws&&!window.__threw){setTimeout(()=>window.__threw=1);throw new DOMException('x','NotAllowedError');}window.__ok=o.phone==='granted';return o.phone;};
   DeviceOrientationEvent.requestPermission=o.noMagnet?async()=>{throw new DOMException('x','NotAllowedError')}:ask;DeviceMotionEvent.requestPermission=ask;
   addEventListener('click',()=>{window.__tap=1;queueMicrotask(()=>0);setTimeout(()=>window.__tap=0,0)},true);
   window.__lean=(roll)=>{const g=roll*Math.PI/180;if(o.sensor==='turn')dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:40,gamma:roll}));
     if(o.sensor==='move'){const bb=40*Math.PI/180;dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:9.8*Math.cos(bb)*Math.sin(g),y:-9.8*Math.sin(bb),z:-9.8*Math.cos(bb)*Math.cos(g)},interval:16}));}};
   window.__roll=0;setInterval(()=>window.__ok&&__lean(window.__roll),50);},o);
  await p.route('https://rig.test/**',r=>r.fulfill({body:html,contentType:'text/html'}));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
  const ready=()=>p.waitForFunction(()=>window.__f&&!document.getElementById('reset').disabled,null,{timeout:40000});
  await p.goto('https://rig.test/');await ready();
  for(let k=0;k<taps;k++){await p.locator('#motion').tap({timeout:8000});if(o.reload&&k===0){await p.waitForTimeout(500);await ready();}else await p.waitForFunction(()=>!document.getElementById('motion').disabled,null,{timeout:12000});}
  const r=await p.evaluate(()=>({tilt:__f.tilt(),button:document.getElementById('motion').hidden?'gone':document.getElementById('motion').textContent,note:document.getElementById('note').textContent,log:[...new Set(__log)]}));
  if(r.tilt==='on'){await p.waitForTimeout(400);await p.evaluate(()=>window.__roll=28);await p.waitForFunction(()=>__f.input.turn>.4,null,{timeout:9000}).catch(()=>{});r.stickWhenTippedRight=await p.evaluate(()=>+__f.input.turn.toFixed(2));}
  await p.screenshot({path:`m-${o.shot||'x'}.png`});if(err.length)r.errors=err;console.log('## '+name+'\n',JSON.stringify(r));await c.close();};
 const cases=[['Safari, both gates, first visit',{gate:'prompt',reload:1,phone:'granted',sensor:'turn'},2],['Safari, already allowed by Claude',{gate:'granted',phone:'granted',sensor:'turn'}],['orientation refused, gravity granted',{noMagnet:1,gate:'granted',phone:'granted',sensor:'move'}],
  ['phone wants a fresh tap',{gate:'granted',phone:'granted',throws:1,sensor:'turn'},2],['Claude app',{gate:'unavailable',phone:'denied',throws:1,shot:'app'}],['iOS 26 silence',{gate:'granted',phone:'granted',sensor:'',shot:'silent'}],['no gate at all',{gate:'absent',phone:'granted',sensor:'turn'}],['idle',{gate:'granted',phone:'granted',sensor:'',shot:'idle'},0]];
 for(let i=0;i<cases.length;i+=3)await Promise.all(cases.slice(i,i+3).map(c=>run(c).catch(e=>console.log('## '+c[0]+' FAILED',e.message.slice(0,200)))));
 await b.close();
})();
