// Median frame time for the same still view. node speed.js a.html b.html ...
const {chromium}=require('playwright'),fs=require('fs'),root=__dirname;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),P=[];
 for(const f of process.argv.slice(2)){const p=await b.newPage({viewport:{width:390,height:664}});
  await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(root+'/'+f,'utf8').replace('/* rig */','window.__c={camera,controls,renderer,render,setPaused};'),contentType:'text/html'}));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
  await p.goto('https://rig.test/');await p.waitForFunction(()=>window.__c&&!document.getElementById('reset').disabled,null,{timeout:30000});await p.evaluate(()=>__c.setPaused(true));P.push([f,p,{}]);}
 const V={open:[[-352,92,-452],[0,20,0]],beach:[[-215,75,345],[-130,0,270]],grass:[[-95,26,40],[-60,26,-10]],grass2:[[60,24,60],[40,20,100]],steps:[[95,5.5,-262],[60,9,-190]]};
 for(let r=0;r<3;r++)for(const[,p,t]of P)for(const k in V)(t[k]??=[]).push(...await p.evaluate(([a,l])=>{const C=__c,g=C.renderer.getContext(),px=new Uint8Array(4),T=[];C.controls.update=()=>false;C.camera.position.set(...a);C.camera.lookAt(...l);for(let i=0;i<4;i++){const s=performance.now();C.render(s);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i)T.push(performance.now()-s);}return T;},V[k]));
 for(const[f,,t]of P)console.log(f.padEnd(16),Object.entries(t).map(([k,v])=>k+' '+v.sort((a,b)=>a-b)[v.length>>1].toFixed(0)+' ms').join('  '));await b.close();})();
