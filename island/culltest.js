// Culling must not change the picture. Same cameras, before and after, compared pixel by pixel.
const {chromium}=require('playwright'),fs=require('fs'),root=__dirname;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 let s=77;const R=()=>(s=s*16807%2147483647)/2147483647,cams=[[[-352,92,-452],[0,20,0]],[[40,95,-470],[70,5,-160]],[[190,26,-330],[95,14,-170]],[[0,420,40],[0,0,0]]];
 while(cams.length<(+process.argv[4]||44)){const a=R()*6.28,d=60+R()*440,y=R()<.5?40+R()*40:60+R()*300,h=a+3.14+(R()-.5)*2.6;const x=Math.cos(a)*d,z=Math.sin(a)*d;cams.push([[x,y,z],[x+Math.cos(h)*100,y-5-R()*70,z+Math.sin(h)*100]]);}
 const go=async f=>{const c=await b.newContext({viewport:{width:390,height:664}}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
  const h=fs.readFileSync(root+'/'+f,'utf8').replace('/* rig */','window.__c={camera,controls,renderer,render,setPaused,island};');
  await p.route('https://rig.test/**',r=>r.fulfill({body:h,contentType:'text/html'}));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
  await p.goto('https://rig.test/');await p.waitForFunction(()=>window.__c&&!document.getElementById('reset').disabled,null,{timeout:30000});
  const out=await p.evaluate(cams=>{const C=__c,g=C.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight;C.setPaused(true);C.renderer.info.autoReset=false;C.controls.update=()=>false;const all=[];
   for(const[a,t]of cams){C.camera.position.set(...a);C.camera.lookAt(...t);C.renderer.info.reset();const t0=performance.now();C.render(performance.now());const px=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px);const ms=performance.now()-t0;let str='';for(let i=0;i<px.length;i+=16384)str+=String.fromCharCode(...px.subarray(i,i+16384));all.push({px:btoa(str),ms,calls:C.renderer.info.render.calls,tris:C.renderer.info.render.triangles});}return{all,W,H};},cams);
  await c.close();return{...out,err};};
 const old=await go(process.argv[2]),now=await go(process.argv[3]);let rows=[];
 cams.forEach((c,i)=>{const A=Buffer.from(old.all[i].px,'base64'),B=Buffer.from(now.all[i].px,'base64');let n=0,big=0;for(let k=0;k<A.length;k+=4){const d=Math.max(Math.abs(A[k]-B[k]),Math.abs(A[k+1]-B[k+1]),Math.abs(A[k+2]-B[k+2]));if(d>6)n++;if(d>big)big=d;}rows.push({i,cam:c[0].map(Math.round).join(),changed:n,big,calls:now.all[i].calls,tris:now.all[i].tris,was:old.all[i].tris});
  if(n>60){fs.writeFileSync(`cull-${process.argv[5]||''}${i}-a.raw`,A);fs.writeFileSync(`cull-${process.argv[5]||''}${i}-b.raw`,B);}});
 const avg=(l,k)=>Math.round(l.reduce((q,r)=>q+r[k],0)/l.length);
 console.log('pixels per view',old.W*old.H,'views',rows.length,'identical',rows.filter(r=>!r.big).length);
 console.log('triangles avg',avg(old.all,'tris'),'->',avg(now.all,'tris'),'| calls avg',avg(old.all,'calls'),'->',avg(now.all,'calls'),'max',Math.max(...now.all.map(r=>r.calls)),'| ms',avg(old.all.slice(1),'ms'),'->',avg(now.all.slice(1),'ms'));
 console.log('named views',JSON.stringify(rows.slice(0,4)));console.log('worst',JSON.stringify(rows.sort((a,b)=>b.changed-a.changed).slice(0,8)));console.log('errors',old.err,now.err);await b.close();})();
