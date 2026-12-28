import {browser,serve,buildDemo,demoData} from './lib.mjs';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const d=buildDemo(),srv=await serve(d.dir),p=await browser(),dir=mkdtempSync(join(tmpdir(),'restore-check-')),file=join(dir,'test.json');
try{
await p.viewport(390,840);await p.goto(srv.url+'?seed');
const data=demoData(),[a,b,c]=data.charges;
writeFileSync(file,JSON.stringify({app:'charge-log',version:1,charges:[{...a,cost:88,updatedAt:a.updatedAt-1},{...b,cost:42,updatedAt:b.updatedAt+1},{...c,kwh:-1},{...a,id:'testnew'}]}));
const run=x=>p.eval("const root=document.querySelector('#restoreHost')?.shadowRoot, el=k=>root.getElementById(k),get=()=>localStorage.getItem('chargelog.v1');"+x);
const original=await run('return get()');
for(const stage of ['cancel','undo','stale']){
await run("document.querySelector('#settingsBtn').click()");await p.setFiles('#importFile',[file]);await p.sleep(300);
await run("if(!el('go').textContent.includes('2 charge'))throw Error(el('app').innerText);root.querySelector('[data-review=\"-1\"]').click();if(!root.querySelector('.comparison'))throw Error('Missing conflict');el('modal').close()");
if(stage==='stale')await run("let v=JSON.parse(get());v.charges[1].cost=999;localStorage.setItem('chargelog.v1',JSON.stringify(v))");
if(stage!=='cancel'){
await run("el('go').click();el('confirm').click()");await p.sleep(200);
if(stage==='undo'){
await run("const v=JSON.parse(get());if(v.charges[0].cost===88||v.charges[1].cost!==42||v.charges.length!==128)throw Error(el('error').textContent);el('undo').click();el('reverse').click()");await p.sleep(200)
}else await run("const v=JSON.parse(get());if(v.charges[1].cost!==999||v.charges.length!==127||!el('error').textContent)throw Error('Changed record overwritten')")
}
await run("el('exit').click()");if(stage!=='stale'&&await run('return get()')!==original)throw Error(stage);console.log(stage,'OK')
}
if(p.errors.length)throw Error(p.errors.join(';'));
}finally{await p.close();srv.close();d.cleanup();rmSync(dir,{recursive:true,force:true})}