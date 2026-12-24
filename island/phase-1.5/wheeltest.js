// Real touches: aim, hold while flying, pinch, center, and stick + drag together.
const {chromium,devices}=require('playwright'),fs=require('fs'),root=__dirname;(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),c=await b.newContext({viewport:{width:390,height:664},hasTouch:true,isMobile:true}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text().slice(0,300)));
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(root+'/index.html','utf8').replace('/* rig */','window.__g={tell,camera,gimbal,facing,sticks,speed,THREE,flying:()=>flying,fly,steady,point,takeOff,keys};'),contentType:'text/html'}));
await p.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**',r=>r.fulfill({body:fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
await p.goto('https://rig.test/');await p.waitForFunction(()=>window.__g&&!document.getElementById('reset').disabled,null,{timeout:30000});
const cdp=await c.newCDPSession(p),T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id])=>({x,y,id}))}),D=57.2958;
const st=()=>p.evaluate(()=>{const G=__g,e=new G.THREE.Euler().setFromQuaternion(G.camera.quaternion,'YXZ'),r=x=>+(x*57.2958).toFixed(1);return{yaw:r(e.y),pitch:r(e.x),roll:r(e.z),body:r(G.facing.y),spin:+G.gimbal.spin.toFixed(0),held:G.gimbal.toPitch!==null,zoom:+G.camera.zoom.toFixed(2),flying:G.flying(),pos:G.camera.position.toArray().map(v=>+v.toFixed(1))}});
const settle=async()=>{await p.waitForFunction(()=>!__g.gimbal.busy,null,{timeout:15000}).catch(()=>console.log('  still easing'))};
const swipe=async(x0,y0,x1,y1)=>{await T('touchStart',[[x0,y0,1]]);for(let i=1;i<=4;i++)await T('touchMove',[[x0+(x1-x0)*i/4,y0+(y1-y0)*i/4,1]]);await T('touchEnd',[]);await settle()};
const say=async n=>console.log(n.padEnd(22),JSON.stringify(await st()));

const mid=async s=>{const b=await p.locator(s).boundingBox();return[b.x+b.width/2,b.y+b.height/2]},wait=ms=>p.waitForTimeout(ms),W=await mid('#wheel'),L=await mid('#left'),R=await mid('#right');
await say('opening');await swipe(195,300,195,200);await say('drag view: nothing');
const roll=async(d,hold)=>{await T('touchStart',[[...W,1]]);for(let i=1;i<=4;i++){await T('touchMove',[[W[0],W[1]+d*i/4,1]])}if(hold)await wait(300);await T('touchEnd',[]);await settle()};
await roll(-40,1);await say('wheel up 40, hold');await roll(80,1);await say('wheel down 80, hold');
await p.evaluate(()=>{const w=document.getElementById('wheel'),f=(t,y,ts)=>{const e=new PointerEvent(t,{pointerId:77,clientY:y,bubbles:true});Object.defineProperty(e,'timeStamp',{value:ts});w.dispatchEvent(e)};f('pointerdown',500,1000);for(let i=1;i<=5;i++)f('pointermove',500-i*8,1000+i*16);f('pointerup',460,1085)});await say('flick up');await settle();await say('  ran on to');
await roll(-700,1);await say('to the top stop');
await T('touchStart',[[195,220,1]]);await wait(300);console.log('marks',await p.evaluate(()=>[document.documentElement.className,...['#left','#wheel'].map(q=>getComputedStyle(document.querySelector(q),'::after').opacity)]));await p.screenshot({path:'u6.png'});await T('touchEnd',[]);
await T('touchStart',[[...L,1]]);await T('touchMove',[[L[0],L[1]-40,1]]);await T('touchStart',[[L[0],L[1]-40,1],[...W,2]]);await T('touchMove',[[L[0],L[1]-40,1],[W[0],W[1]+60,2]]);await wait(1500);await say('fly + wheel');await p.screenshot({path:'u7.png'});await T('touchEnd',[]);
await p.setViewportSize({width:760,height:330});await p.evaluate(()=>__g.tell('Allowed, but the phone is sending no movement. iOS 26.0 and 26.1 have a fault that does this.'));await wait(900);await p.screenshot({path:'u8.png'});
console.log('errors',err);await b.close()})()