const makeTuner=new Function(require('fs').readFileSync('tuner.js','utf8')+';return makeTuner')();
// GPU cost ms = fixed + per-megapixel * MP, shown on the next refresh; resizing costs an extra hitch
const base=375*708/1e6;let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
function run(name,cost,{secs=120,tick=()=>1000/60,noise=.6,hitch=.002,move=0}={}){const t=makeTuner(3);let clock=0,debt=0,prev=t.ratio,ch=0,late=0,n=0,sum=0,hist=[],lateRow=0,rows=[],lastS=0,mv=0;
while(clock<secs*1000){const T=tick(clock/1000);let c=cost(t.ratio**2*base,clock/1000)+rnd()*noise+(rnd()<hitch?20:0)+(t.ratio!==prev?6:0);if(t.ratio!==prev)ch++;prev=t.ratio;const gap=Math.max(1,Math.ceil(c/T-1e-6))*T;clock+=gap;t.frame(gap+(rnd()-.5));if(move&&clock-mv>move*1000){mv=clock;t.elsewhere()}n++;if(gap>T*1.5&&clock>10000)late++;if(clock>10000){sum+=t.ratio*gap}if(clock-lastS>=10000){rows.push(t.ratio.toFixed(2));lastS=clock}}
let best=1;for(let r=1;r<=3;r+=.01)if(cost(r*r*base,secs-1)+noise<=tick(secs))best=r;
console.log(name.padEnd(34),'best',best.toFixed(2),'mean',(sum/(secs*1000-10000)).toFixed(2),'fps after 10s',((n-0)/(clock/1000)).toFixed(1),'late frames',late,'changes',ch,'|',rows.join(' '))}
run('fast phone',m=>3+3*m);
run('holds about 2.3x',m=>4+8.5*m);
run('holds about 1.4x',m=>4+23*m);
run('slow start 5 s, then easy',(m,s)=>(s<5?24:4)+4*m);
run('too slow even at 1x',m=>20+10*m);
run('view gets hard 40-70 s, flying',(m,s)=>4+(s>40&&s<70?18:5.5)*m,{move:2});
run('misses 60 even at 1x 20-50 s',(m,s)=>(s>20&&s<50?20:4)+6*m,{move:2});
run('steady 2.3x, flying',m=>4+8.5*m,{move:2});
run('gets hot: slows after 60 s',(m,s)=>(4+6*m)*(s>60?1.4:1));
run('Low Power Mode, 30 fps',m=>4+5*m,{tick:()=>1000/30});
run('Low Power off at 60 s',m=>4+5*m,{tick:s=>s<60?1000/30:1000/60});
run('120 Hz screen',m=>3+4*m,{tick:()=>1000/120});
run('jittery phone',m=>4+8.5*m,{noise:2.5,hitch:.015});
