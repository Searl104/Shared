const {chromium}=require('playwright'),fs=require('fs');const root=__dirname;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:500,height:320}}),asked=new Set(),err=[];
p.on('pageerror',e=>err.push(e.message.slice(0,200)));
await p.route('**/*',r=>{const u=r.request().url();asked.add(u.split('?')[0]);if(u.startsWith('https://site.test/'))return r.fulfill({body:fs.readFileSync(__dirname+'/../../island/index.html'),contentType:'text/html'});if(u.includes('three@0.188.0/'))return r.fulfill({body:fs.readFileSync(`${root}/node_modules/three/${new URL(u).pathname.split('three@0.188.0/')[1]}`),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});return r.abort()});
await p.goto('https://site.test/');await p.waitForTimeout(22000);
console.log([...asked].join('\n'));console.log('errors',err,'claude present',await p.evaluate(()=>typeof window.claude),'buttons hidden:',await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.hidden).map(b=>b.id||b.textContent)));await b.close()})()
