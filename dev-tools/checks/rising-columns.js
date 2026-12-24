const fs=require('fs'),{chromium}=require('playwright');
const mode=process.argv[2],size={phone:[390,844],wide:[844,390],desk:[900,640],drip:[300,214]}[mode];
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:size[0],height:size[1]}}),err=[];
p.on('pageerror',e=>err.push((e.stack||e.message).slice(0,400)));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text())&&err.push(m.text().slice(0,300)));
const PX={id:'plinth',...JSON.parse(fs.readFileSync(__dirname+'/plinth.json'))},base=[PX,{id:'risers',...JSON.parse(fs.readFileSync(__dirname+'/risers.json'))},{id:'spot-demo',...{"parts":[{"at":[-117.93,208.33],"count":6,"how":"ring","radius":42,"gap":10.032,"from":-15.9,"shape":"column","size":7,"tall":25,"lift":-0.9,"edit":{"1":{"tall":28},"2":{"tall":23.5},"3":{"tall":26.5},"4":{"tall":22},"5":{"tall":27}}}]}},{id:'first-stone',gone:true},{id:"baskets",parts:[[-67.5,234.3,25,5],[-63,232.3,110,80],[-59.3,234.8,300,-7],[-67.2,257.2,75,4],[-60.2,258,200,80],[-76.8,242.8,160,-5],[-77.3,247.6,40,80],[-74,250.3,330,8]].map(([x,z,face,lean])=>({at:[x,z],face,lean,how:"one",shape:"basket",size:[2.3,2.4,2.2,2.4,2.2,2.4,2.1,2.3][0]}))},{id:"sitting-spot",at:[-63.67,245.6],count:4,face:"in",how:"ring",radius:9,shape:"seat",size:3.4,vary:0.2}];
await p.addInitScript(base=>{const P=window.PAD={id:'test pad',connected:true,mapping:'standard',timestamp:1,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};navigator.getGamepads=()=>[P];const D=window.DOCS=new Map(base.map(({id,...d})=>[id,d]));let f=null;const fire=()=>f&&f({docs:[...D].map(([id,d])=>({id,data:()=>d}))});window.claude={use:async n=>n==='db'?{doc:q=>({set:async v=>{if(q.startsWith('laser'))window[{'laser/answer':'ANS','laser/shot':'SHOT','laser/eye':'EYED'}[q]??'LASER']=v;if(!q.startsWith('builds/'))return;JSON.stringify(v);D.set(q.slice(7),v);setTimeout(fire,30)},get:async()=>({exists:false}),onSnapshot:g=>{window[{'laser/ask':'ASK','laser/look':'LOOK','laser/eye':'EYE'}[q]]=v=>g({exists:true,data:()=>v})},delete:async()=>{D.delete(q.slice(7));setTimeout(fire,30)}}),collection:c=>({get:async()=>({docs:[]}),onSnapshot:g=>{if(c==='builds'){f=g;fire()}}})}:null}},base);
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(__dirname+'/../../island/index.html','utf8').replace('  /* rig */','setPaused(true);window.T={scene,casters,heaven,calendar,trailOff,fresh(){nearAt="";},lockOn,center,fly,standing,get orbit(){return orbit},leap,bumps,point,steady,drawLayers,island,foot,walk,widen,onFoot,facing,gimbal,speed,pad,groundBelow:(x,z,from)=>footing.floor(x,z,from),get walking(){return walking},setTime:t=>{time=t},lush,setPaused,uniforms,camera,draw,builds,marks,standing,laser,markBar};'),contentType:'text/html'}));
await p.route('**/three/*.js',r=>r.fulfill({body:fs.readFileSync(__dirname+'/../../island/three/'+new URL(r.request().url()).pathname.split('/').pop()),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
await p.goto('https://rig.test/');await p.waitForFunction(()=>window.T,null,{timeout:28000}).catch(e=>err.push('load: '+e.message.slice(0,80)));
if(!(await p.evaluate(()=>!!window.T))){console.log('did not load',err);await b.close();return}
const look=(a,t)=>p.evaluate(([a,t])=>{T.camera.position.set(...a);T.camera.lookAt(...t);T.camera.updateMatrixWorld();T.draw()},[a,t]);
const say=async t=>console.log(mode,t,'=>',await p.evaluate(async t=>{const s=performance.now();const r=await island.run(t);return (r??'! '+document.getElementById('marksays').textContent)+' ('+Math.round(performance.now()-s)+' ms)'},t));
await p.waitForFunction(()=>!document.getElementById('marks').hidden,null,{timeout:6000}).catch(()=>err.push('mark button never came'));
await p.evaluate(()=>T.markBar(true));
const eye=[-20,95,75];
if(mode==='drip'||mode==='phone'){
 const quiet=()=>p.evaluate(()=>T.markBar(false));await quiet();
 const old=mode==='phone';




 console.log(await p.evaluate(()=>{const s=T.builds.stones.find(s=>s.shape==='book');T.standing.length=0;return JSON.stringify([s.box.min,s.box.max,s.geo.attributes.position.count/3])}));
 const from=+process.argv[3],to=+process.argv[4];
 await p.evaluate(from=>{const c=T.camera,h=T.heaven;h.days=Math.floor(from);h.set((from%1)*Math.PI*2);c.position.set(-117.93,T.island.landAt(-117.93,208.33)+8.1,208.33);c.updateMatrixWorld();Object.defineProperty(T.foot,"hurry",{get:()=>1,set(){}});T.foot.y=c.position.y-8.1;T.onFoot(true);window.LOG=[];window.N=0;
  const said=[0,0,0,0,0,0],old=T.builds.rise;T.builds.rise=(d,e)=>{const r=old(d,e);N++;T.builds.stones.filter(s=>s.id==='risers').forEach((s,n)=>{const v=s.up<=0?0:s.up>=1?2:1;if(v!==said[n]){said[n]=v;let y=null;T.scene.traverse(o=>{if(o.isInstancedMesh&&o.geometry===s.geo&&o.count>s.slot&&o.instanceMatrix.count>10)y=o.instanceMatrix.array[s.slot*16+13].toFixed(1)});LOG.push('day '+d.toFixed(3)+' col'+n+' '+['under','moving','UP'][v]+' drawn at '+y+' sign '+T.uniforms.uSigns.value[n].w.toFixed(2))}});return r};
  T.setPaused(false)},from);
 const t0=Date.now();while(Date.now()-t0<24000){await p.waitForTimeout(500);if(await p.evaluate(to=>T.heaven.today>to||T.heaven.today<to-3,to))break}
 console.log(await p.evaluate(()=>'ran to day '+T.heaven.today.toFixed(2)+' frames '+N+' fast '+T.heaven.fast+'\n'+LOG.join('\n')));
}
console.log(mode,'errors',err);await b.close()})();
