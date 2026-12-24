const fs=require('fs'),{chromium}=require('playwright');const root=__dirname;
const mode=process.argv[2],size={phone:[390,844],wide:[844,390],desk:[900,640],drip:[900,640]}[mode];
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:size[0],height:size[1]}}),err=[];
p.on('pageerror',e=>err.push((e.stack||e.message).slice(0,400)));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text())&&err.push(m.text().slice(0,300)));
const PX={id:'plinth',...JSON.parse(fs.readFileSync(__dirname+'/plinth.json'))},base=[PX,{id:'risers',...JSON.parse(fs.readFileSync(__dirname+'/risers.json'))},{id:'spot-demo',...{"parts":[{"at":[-117.93,208.33],"count":6,"how":"ring","radius":42,"gap":10.032,"from":-15.9,"shape":"column","size":7,"tall":25,"lift":-0.9,"edit":{"1":{"tall":28},"2":{"tall":23.5},"3":{"tall":26.5},"4":{"tall":22},"5":{"tall":27}}}]}},{id:'first-stone',gone:true},{id:"baskets",parts:[[-67.5,234.3,25,5],[-63,232.3,110,80],[-59.3,234.8,300,-7],[-67.2,257.2,75,4],[-60.2,258,200,80],[-76.8,242.8,160,-5],[-77.3,247.6,40,80],[-74,250.3,330,8]].map(([x,z,face,lean])=>({at:[x,z],face,lean,how:"one",shape:"basket",size:[2.3,2.4,2.2,2.4,2.2,2.4,2.1,2.3][0]}))},{id:"sitting-spot",at:[-63.67,245.6],count:4,face:"in",how:"ring",radius:9,shape:"seat",size:3.4,vary:0.2}];
await p.addInitScript(base=>{const P=window.PAD={id:'test pad',connected:true,mapping:'standard',timestamp:1,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};navigator.getGamepads=()=>[P];const D=window.DOCS=new Map(base.map(({id,...d})=>[id,d]));let f=null;const fire=()=>f&&f({docs:[...D].map(([id,d])=>({id,data:()=>d}))});window.claude={use:async n=>n==='db'?{doc:q=>({set:async v=>{if(q.startsWith('laser'))window[{'laser/answer':'ANS','laser/shot':'SHOT','laser/eye':'EYED'}[q]??'LASER']=v;if(!q.startsWith('builds/'))return;JSON.stringify(v);D.set(q.slice(7),v);setTimeout(fire,30)},get:async()=>({exists:false}),onSnapshot:g=>{window[{'laser/ask':'ASK','laser/look':'LOOK','laser/eye':'EYE'}[q]]=v=>g({exists:true,data:()=>v})},delete:async()=>{D.delete(q.slice(7));setTimeout(fire,30)}}),collection:c=>({get:async()=>({docs:[]}),onSnapshot:g=>{if(c==='builds'){f=g;fire()}}})}:null}},base);
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(__dirname+'/../../island/index.html','utf8').replace('  /* rig */','setPaused(true);window.T={heaven,calendar,trailOff,fresh(){nearAt="";},lockOn,center,fly,standing,get orbit(){return orbit},leap,bumps,point,steady,drawLayers,island,foot,walk,widen,onFoot,facing,gimbal,speed,pad,groundBelow,get walking(){return walking},setTime:t=>{time=t},lush,setPaused,uniforms,camera,draw,builds,marks,standing,laser,markBar};'),contentType:'text/html'}));
await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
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
 console.log(await p.evaluate(()=>{const h=T.heaven,B=T.builds,c=T.camera,o=[],names=['Lanterns','Meeting','Crown','Starwatch','Shadow','Reign'],r=()=>B.stones.filter(s=>s.id==='risers');
  let was=[0,0,0,0,0,0],bad=0,most=0;c.position.set(-54,12,250);
  for(let k=0;k<=24*400;k++){const d=k/400;h.days=Math.floor(d);h.set((d%1)*Math.PI*2);const t=performance.now();B.rise(h.today,c.position);most=Math.max(most,performance.now()-t);if(!Number.isFinite(T.uniforms.uAmb.value.x+T.uniforms.uKeyLight.value.x))bad++;
   r().forEach((s,n)=>{const now=s.up===0?0:s.up===1?2:1;if(now!==was[n]){o.push('day '+d.toFixed(2)+' '+names[n]+' '+['under','moving','up'][now]+(now===0&&s.stop.wide?' STILL SOLID':''));was[n]=now}})}
  const out=['bad light '+bad,'longest step '+most.toFixed(2)+' ms',...o];
  // on foot against it, up and then gone
  const s=r()[3],step=()=>{const y=T.groundBelow(s.m.x-9,s.m.z,30);return 'ground '+y.toFixed(1)+' ray '+JSON.stringify(T.laser.meet(c.position.clone().set(s.m.x-9,y+4,s.m.z),c.position.clone().set(1,0,0),7)).slice(0,60)+' top '+T.groundBelow(s.m.x,s.m.z,60).toFixed(1)};
  h.days=5;h.set(.76*Math.PI*2);B.rise(h.today,c.position);out.push('up: '+step());h.days=8;h.set(1);B.rise(h.today,c.position);out.push('under: '+step());
  return out.join('\n')}))
}
console.log(mode,'errors',err);await b.close()})();
