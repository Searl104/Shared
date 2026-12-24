// Serves the site on a port of its own and opens the island and the orrery side by side, as at http://localhost:8000.
// node dev-tools/checks/orrery-follows.js   Checks that the orrery keeps the island's time: running, racing, and at rest once the island is closed.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright'),R=path.resolve(__dirname+'/../..');
(async()=>{const srv=http.createServer((q,r)=>{let f=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}if(/(island|sky)\/index\.html$/.test(f))d=d.toString().replace('/* rig */',f.includes('sky')?'window.T={live,clock,wrap};':'window.T={heaven,canvas};');r.writeHead(200,{'content-type':{html:'text/html',js:'text/javascript',css:'text/css'}[f.split('.').pop()]||'application/octet-stream'});r.end(d)})}).listen(0);await new Promise(r=>srv.once('listening',r));
const U='http://localhost:'+srv.address().port,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),c=await b.newContext({viewport:{width:200,height:140}}),err=[];
await c.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({body:fs.readFileSync(R+'/island/three/'+new URL(r.request().url()).pathname.split('/').pop()),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
const open=async u=>{const p=await c.newPage();p.on('pageerror',e=>err.push(u+' '+e.message.slice(0,200)));await p.goto(U+u);return p};
const sky=await open('/sky/');await sky.waitForFunction(()=>window.T);const says=()=>sky.evaluate(()=>document.querySelector('#link').textContent);console.log('alone:',await says());
const isle=await open('/island/');await isle.waitForFunction(()=>window.T,null,{timeout:35000}).catch(()=>err.push('no island'));
const apart=async()=>{const [a,z]=await Promise.all([isle.evaluate(()=>T.heaven.today),sky.evaluate(()=>T.live())]);return Math.abs((a-z+18)%12-6).toFixed(4)};
const t0=Date.now();await sky.waitForFunction(()=>T.clock.linked,null,{timeout:15000}).catch(()=>err.push('never heard the island'));console.log('first heard after',((Date.now()-t0)/1000).toFixed(1),'s');await isle.waitForTimeout(1500);console.log('running:',await says(),'apart by',await apart(),'days');
await isle.evaluate(()=>{T.heaven.days=7;T.heaven.set(1)});await isle.waitForTimeout(2500);console.log('moved to day 7: apart by',await apart());
await sky.click('#again');console.log('after Resync:',await says());
await isle.close({runBeforeUnload:false});await sky.waitForTimeout(1500);console.log('island closed:',await says());
console.log('link goes to',await sky.evaluate(()=>document.querySelector('#tie a').href.replace(location.origin,'')),'errors',err);await b.close();srv.close()})();
