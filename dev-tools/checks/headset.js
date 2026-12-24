// The headset view, with a make-believe Valve Index: two lenses turned 5 degrees outward, 63 mm apart, and its two controllers.
// node dev-tools/checks/headset.js [picture.png]   Checks that both eyes are drawn, each its own; that the controllers steer; and that the page wakes again after.
const fs=require('fs'),{chromium}=require('playwright'),I=__dirname+'/../../island/';
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:480,height:300}}),err=[];
p.on('pageerror',e=>err.push(e.message.slice(0,300)));p.on('console',m=>['error','warning'].includes(m.type())&&!/GL Driver|GPU stall/.test(m.text())&&err.push(m.text().slice(0,300)));
await p.addInitScript(()=>{
  const W=360,H=400,FB=[W*2,H],rad=Math.PI/180,button=()=>({value:0,pressed:false}),pad=()=>({mapping:'xr-standard',axes:[0,0,0,0],buttons:Array.from({length:6},button)});
  const X=window.X={left:pad(),right:pad(),frames:0,errors:[],scale:1,lost:false};
  const lens=(l,r,u,d,n,f)=>{l=Math.tan(l*rad);r=Math.tan(r*rad);u=Math.tan(u*rad);d=Math.tan(d*rad);return new Float32Array([2/(r-l),0,0,0,0,2/(u-d),0,0,(r+l)/(r-l),(u+d)/(u-d),-(f+n)/(f-n),-1,0,0,-2*f*n/(f-n),0])};
  window.XRWebGLLayer=class{constructor(s,gl){X.gl=gl;this.framebuffer=gl.createFramebuffer();const was=gl.getParameter(gl.FRAMEBUFFER_BINDING);gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);const c=gl.createRenderbuffer(),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,...FB);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,...FB);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.bindFramebuffer(gl.FRAMEBUFFER,was);X.fb=this.framebuffer}
    getViewport(v){return{x:v.eye==='left'?0:W,y:0,width:Math.round(W*X.scale),height:Math.round(H*X.scale)}}};
  class Session extends EventTarget{constructor(){super();this.renderState={};this.inputSources=[{handedness:'left',gamepad:X.left},{handedness:'right',gamepad:X.right}]}
    updateRenderState(s){Object.assign(this.renderState,s)} async requestReferenceSpace(k){X.space=k;return{k}} async end(){this.over=true;this.dispatchEvent(new Event('end'))}
    requestAnimationFrame(f){this.next=f}
    step(){const f=this.next,{depthNear:n,depthFar:z}=this.renderState;this.next=null;X.time=(X.time??performance.now())+1000/90;f(X.time,{getViewerPose:()=>X.lost?null:{views:['left','right'].map((eye,k)=>{const s=k?1:-1,a=-s*5*rad/2;return{eye,projectionMatrix:lens(k?-45:-56,k?56:45,52,-52,n,z),transform:{position:{x:s*.0315,y:0,z:0},orientation:{x:0,y:Math.sin(a),z:0,w:Math.cos(a)}},requestViewportScale(q){X.asked=q}}})}});X.frames++;const e=X.gl.getError();if(e)X.errors.push(e)}
    look(){const gl=X.gl,px=new Uint8Array(FB[0]*FB[1]*4);gl.bindFramebuffer(gl.FRAMEBUFFER,X.fb);gl.readPixels(0,0,...FB,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return px}
    picture(){const c=document.createElement('canvas');[c.width,c.height]=FB;const g=c.getContext('2d'),d=g.createImageData(...FB),px=this.look();for(let y=0;y<H;y++)d.data.set(px.subarray((H-1-y)*FB[0]*4,(H-y)*FB[0]*4),y*FB[0]*4);for(let k=3;k<d.data.length;k+=4)d.data[k]=255;g.putImageData(d,0,0);return c.toDataURL()}}
  const xr=new EventTarget();xr.isSessionSupported=async k=>k==='immersive-vr';xr.requestSession=async()=>X.session=new Session();Object.defineProperty(navigator,'xr',{value:xr});
});
await p.route('https://rig.test/**',r=>r.fulfill({body:fs.readFileSync(I+'index.html','utf8').replace('  /* rig */','window.T={headset,camera,heaven,uniforms,renderer,pad,setPaused,get frame(){return frame}};'),contentType:'text/html'}));
await p.route('**/three/*.js',r=>r.fulfill({body:fs.readFileSync(I+'three/'+new URL(r.request().url()).pathname.split('/').pop()),contentType:'text/javascript'}));
await p.goto('https://rig.test/');await p.waitForFunction(()=>window.T,null,{timeout:35000}).catch(()=>err.push('no load'));
if(await p.evaluate(()=>!!window.T)){
 console.log('button shown',await p.evaluate(()=>!document.querySelector('#headset').hidden));
 const out=await p.evaluate(async()=>{const out=[],wait=n=>new Promise(r=>setTimeout(r,n)),C=T.camera;WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{};
  C.position.set(-150,30,150);C.lookAt(-117,22,208);C.updateMatrixWorld();T.heaven.set(.35*6.2832);T.heaven.shine(false);
  document.querySelector('#headset').click();for(let k=0;k<40&&!T.headset.on;k++)await wait(50);const S=X.session;out.push('on '+T.headset.on+' space '+X.space);
  const programs=T.renderer.info.programs.length;S.step();S.step();out.push('new shaders built '+(T.renderer.info.programs.length-programs));
  const px=S.look(),W=720,H=400;let blank=0,differ=0;for(let y=5;y<H;y+=9)for(let x=5;x<360;x+=9){const a=(y*W+x)*4,c=a+360*4;if(px[a]+px[a+1]+px[a+2]<3||px[c]+px[c+1]+px[c+2]<3)blank++;if(Math.abs(px[a]-px[c])+Math.abs(px[a+1]-px[c+1])>12)differ++}out.push('empty spots '+blank+', spots that differ between the eyes '+differ+' of 1760');window.PIC=S.picture();
  const at=C.position.clone(),aim=C.quaternion.clone();T.pad.id||await wait(400);X.left.axes[3]=-1;X.right.axes[2]=1;for(let k=0;k<12;k++){S.step();await wait(5)}out.push('stick moved us '+C.position.distanceTo(at).toFixed(1)+', turned us '+(C.quaternion.angleTo(aim)*57.3).toFixed(1)+' degrees');X.left.axes[3]=X.right.axes[2]=0;
  X.scale=.6;S.step();const q=S.look(),k=(230*W+100)*4;out.push('smaller picture drawn '+(q[k]+q[k+1]+q[k+2]>0));X.scale=1;X.lost=true;S.step();X.lost=false;out.push('page asleep '+!T.frame+', scale asked '+X.asked);
  const t=performance.now();for(let k=0;k<3;k++)S.step();S.look();out.push('ms a frame here '+((performance.now()-t)/3).toFixed(0));
  document.querySelector('#headset').click();await wait(50);out.push('off '+!T.headset.on+', page awake '+!!T.frame+', size '+T.uniforms.uSize.value.toArray()+' gl errors '+X.errors);return out});
 console.log(out.join('\n'));if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.from((await p.evaluate(()=>PIC)).split(',')[1],'base64'));await p.waitForTimeout(800);}
console.log('errors',err);await b.close()})();
