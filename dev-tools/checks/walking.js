// Walks set routes over the island and says how even the going was.
// node dev-tools/checks/walking.js [other-index.html]   For each: did we arrive, how long it took, how jolting the ground was, moments in the air, and what a step costs.
const fs=require('fs'),{chromium}=require('playwright'),I=__dirname+'/../../island/',file=process.argv[2]??I+'index.html';
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:200,height:120}}),err=[];
p.on('pageerror',e=>err.push(e.message.slice(0,300)));
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(file,'utf8').replace('  /* rig */','cancelAnimationFrame(frame);held=true;window.T={island,laser,camera,facing,foot,keys,walk,onFoot,speed,input,builds,THREE,footing:typeof footing==="undefined"?null:footing};'),contentType:'text/html'}));
await p.route('**/three/*.js',r=>r.fulfill({body:fs.readFileSync(I+'three/'+new URL(r.request().url()).pathname.split('/').pop()),contentType:'text/javascript'}));
await p.goto('https://rig.test/');await p.waitForFunction(()=>window.T,null,{timeout:35000}).catch(()=>err.push('no load'));
if(await p.evaluate(()=>!!window.T))console.log(await p.evaluate(()=>{const {island:I,camera:C,facing:F,foot,keys}=T,out=[],dt=1/60,until=performance.now()+40000;
 const routes={'across the platform':[[-54.9,-60],[-75,-30],[-75,10],[-54.9,38]],'round the plinth':[[-54.9,20],[-35,8],[-38,-22],[-66,-24],[-70,0]],'platform to the ring':[[-54.9,30],[-62,70],[-80,120],[-100,160],[-117,200]],'through the ring to the beach':[[-117,190],[-100,225],[-70,245],[-70,262]],'up to the high shelves (should stop)':[[-150,-235],[-120,-240],[-90,-245],[-60,-240]],'the east slope':[[60,40],[110,20],[160,0],[200,-10]]};
 for(const name in routes){const w=routes[name];T.onFoot(false);T.speed.set(0,0,0);C.position.set(w[0][0],I.height(...w[0])+45,w[0][1]);T.onFoot(true);keys.clear();for(let k=0;k<150;k++)T.walk(dt);
  let at=1,t=0,air=0,jolt=0,n=0,worst=0,far=0,ms=performance.now(),v0=0,y0=foot.y;keys.add('KeyW');
  while(at<w.length&&t<60&&performance.now()<until){const [x,z]=w[at],dx=x-C.position.x,dz=z-C.position.z;if(Math.hypot(dx,dz)<4){at++;continue}F.y=Math.atan2(-dx,-dz);const X=C.position.x,Z=C.position.z;T.walk(dt);far+=Math.hypot(C.position.x-X,C.position.z-Z);t+=dt;if(!foot.landed)air++;const v=(foot.y-y0)/dt,a=Math.abs(v-v0);y0=foot.y;v0=v;jolt+=a*a;worst=Math.max(worst,a);n++}
  keys.clear();out.push(name+': '+(at===w.length?'arrived':'STOPPED at '+C.position.x.toFixed(0)+','+C.position.z.toFixed(0))+' '+t.toFixed(1)+' s, '+(far/t/5).toFixed(1)+' m/s, jolt '+Math.sqrt(jolt/n).toFixed(2)+' worst '+worst.toFixed(1)+', in the air '+air+', '+((performance.now()-ms)/n).toFixed(2)+' ms a step')}
 if(T.footing){let n=0,off=0,bad=[];const down=new T.THREE.Vector3(0,-1,0),luck=k=>{const v=Math.sin(k*91.7)*43758.5;return v-Math.floor(v)};
  for(let k=0;k<900&&performance.now()<until+8000;k++){const x=k%2?-54.9+luck(k)*100-50:luck(k)*700-350,z=k%2?-10+luck(k+.5)*100-50:luck(k+.5)*700-350,y=I.height(x,z);if(y<-3)continue;const hit=T.laser.meet(new T.THREE.Vector3(x,y+3.1,z),down,30),real=hit.on==='build'||hit.on==='basalt'?Math.max(hit.point[1],y):y,mine=T.footing.floor(x,z,y+3.1);if(T.footing.blocked(x,y,z))continue;n++;const d=mine-real;off+=Math.abs(d);if(Math.abs(d)>1.2)bad.push([x.toFixed(0),z.toFixed(0),d.toFixed(1)].join(' '))}
  out.push('against the sculpted stones: '+n+' places, off by '+(off/n).toFixed(2)+' on average, over 1.2 at '+bad.length+': '+bad.slice(0,14).join(' | '))}
 return out.join('\n')}));
console.log('errors',err);await b.close()})();
