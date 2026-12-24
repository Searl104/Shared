// Serves the project and opens a page with every other address blocked: node whole-site.js island/ [seconds]
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');const root=path.join(__dirname,'../..'),[page='',wait=5]=process.argv.slice(2);
const kind={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp',jpg:'image/jpeg',woff2:'font/woff2'};
const serve=http.createServer((q,r)=>{let f=path.join(root,decodeURI(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':kind[f.split('.').pop()]??'text/plain'});r.end(fs.readFileSync(f))}).listen(0,async()=>{
const home=`http://localhost:${serve.address().port}/`,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:800,height:520}}),out=[],err=[];
p.on('pageerror',e=>err.push(e.message.slice(0,200)));p.on('response',r=>r.status()>=400&&!r.url().endsWith('favicon.ico')&&err.push(r.status()+' '+r.url()));
await p.route('**/*',r=>{const u=r.request().url();if(/^(data|blob):/.test(u)||u.startsWith(home))return r.continue();out.push(u);r.abort()});
await p.goto(home+page);await p.waitForTimeout(wait*1000);await p.screenshot({path:path.join(__dirname,`site-${page.replace(/\W+/g,'-')}.png`),timeout:30000}).catch(()=>err.push('no picture'));
const seen=await p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth).length+' pictures shown');console.log(page||'front page','| outside:',out.length?out:'none','| errors:',err.length?err:'none','|',seen);await b.close();serve.close()});
