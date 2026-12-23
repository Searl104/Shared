// Cost of redrawing the travelling map, and whether shadows jump when it moves on.
const {chromium}=require('playwright'),fs=require('fs'),root=__dirname;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:390,height:664}}),err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text())&&err.push(m.text().slice(0,300)));
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(root+'/index.html','utf8').replace('/* rig */','window.__c={camera,controls,renderer,render,setPaused,castShadows,followShadows,uniforms,nearMap,casters,force:(x,y)=>{castShadows(nearMap,uniforms.uNearSun,x-80,x+80,y+40,y-40);nearAt="held";},free:()=>{nearAt="";},at:()=>nearAt,hold:v=>{nearAt=v;}};'),contentType:'text/html'}));
await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
await p.goto('https://rig.test/');await p.waitForFunction(()=>window.__c&&!document.getElementById('reset').disabled,null,{timeout:30000});
console.log(JSON.stringify(await p.evaluate(()=>{const C=__c,g=C.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight;C.setPaused(true);C.controls.update=()=>false;C.renderer.info.autoReset=false;const out={};
 const shot=()=>{C.render(performance.now());const px=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px);return px;};
 const V={grass2:[[60,24,60],[40,20,100]],sh3:[[-30,60,130],[20,20,60]],steps:[[95,5.5,-262],[60,9,-190]],crest:[[-123,85,-18],[150,5,-60]]};
 for(const k in V){C.camera.position.set(...V[k][0]);C.camera.lookAt(...V[k][1]);C.free();const A=shot(),at=C.at(),[x,y]=at.split(',').map(Number);
  const frame=go=>{const px=new Uint8Array(4),s=performance.now();if(go){C.force(x+10,y);C.hold(at);}C.render(s);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return performance.now()-s;},mid=l=>l.sort((a,b)=>a-b)[l.length>>1];
  const still=[],moved=[];for(let i=0;i<7;i++){still.push(frame(0));moved.push(frame(1));}const T=[0,mid(moved)-mid(still)];
  C.renderer.info.reset();C.force(x+10,y);C.hold(at);const tri=C.renderer.info.render.triangles,calls=C.renderer.info.render.calls;
  const B=shot();let n=0,big=0,sum=0;for(let i=0;i<A.length;i+=4){const d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]));if(d>24)n++;big=Math.max(big,d);sum+=d;}
  out[k]={mapMs:+T.sort((a,b)=>a-b)[1].toFixed(1),tri,calls,jumpPct:+(n/(W*H)*100).toFixed(2),meanChange:+(sum/(W*H)).toFixed(2)};}
 return out;}),null,1));console.log('errors',err);await b.close();})();
