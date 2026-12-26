const {spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const args=process.argv.slice(2),rootFlag=args.indexOf('--root'),root=rootFlag>=0?path.resolve(args.splice(rootFlag,2)[1]):path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json'),'utf8')),build=JSON.parse(fs.readFileSync(path.join(root,'build/manifest.json'),'utf8'));
const suiteArg=args.indexOf('--suite'),suite=suiteArg>=0?args.splice(suiteArg,2)[1]:'all';
const selected=new Set(args),known=new Set([...manifest.tests,...(manifest.directTests||[])]);
if(!['all','historical','direct'].includes(suite)||[...selected].some(n=>!known.has(n)))throw Error('Unknown regression suite/test');
const history=manifest.tests.filter(n=>suite!=='direct'&&(!selected.size||selected.has(n))),direct=(manifest.directTests||[]).filter(n=>suite!=='historical'&&(!selected.size||selected.has(n)));
if(!history.length&&!direct.length)throw Error('No selected test processes');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'orbital-regression-'));
const env={...process.env,NODE_PATH:[process.env.NODE_PATH,path.join(root,'node_modules')].filter(Boolean).join(path.delimiter)},results=[];
function run(name,file,cwd,extra={}){
 const start=Date.now();console.log('TEST '+name);
 const child=spawnSync(process.execPath,[file],{cwd,stdio:'inherit',env:{...env,...extra},timeout:30*60*1000});
 const pass=child.status===0&&!child.error;
 results.push({name,pass,status:child.status,signal:child.signal,elapsedMs:Date.now()-start,error:child.error?.message||null});
 if(!pass)console.error('FAIL '+name+' '+JSON.stringify(results.at(-1)));
}
try{
 if(history.length){
 const aliases=manifest.sourceAliases||Object.fromEntries(build.scripts.map((p,i)=>[p,manifest.sourceNames[i]]));
 const ordered=build.scripts.map(p=>aliases[p]||p.replaceAll('/','--'));
 if(new Set(ordered).size!==ordered.length||manifest.sourceNames.some(n=>!ordered.includes(n)))throw Error('Historical alias missing or duplicated; refresh source aliases for this build');
 for(const [i,name] of ordered.entries())fs.copyFileSync(path.join(root,build.scripts[i]),path.join(temp,name));
 for(const name of manifest.fixtures)fs.copyFileSync(path.join(root,'tests', 'fixtures',name),path.join(temp,name));
 fs.writeFileSync(path.join(temp,'build-pixel-v120.py'),"names=["+ordered.map(n=>"'"+n+"'").join(',')+"]\n");
 fs.mkdirSync(path.join(temp,'deliver'));fs.mkdirSync(path.join(temp,'dist/v1.2.0-preview'),{recursive:true});
 fs.copyFileSync(path.join(root,'demo.html'),path.join(temp,'dist/v1.2.0-preview/index.html'));
 fs.copyFileSync(path.join(root,'index.html'),path.join(temp,'dist/v1.2.0-preview/wallpaper.html'));
 for(const name of history){const overlay=path.join(__dirname,name),source=fs.existsSync(overlay)?overlay:path.join(root,'tests',name);fs.copyFileSync(source,path.join(temp,name));run(name,path.join(temp,name),temp);}
 }
 if(direct.length){const staged=path.join(temp,'direct-package'),tests=path.join(staged,'tests');fs.mkdirSync(tests,{recursive:true});fs.cpSync(path.join(root,'tests','fixtures'),path.join(tests,'fixtures'),{recursive:true});fs.cpSync(path.join(root,'src'),path.join(staged,'src'),{recursive:true});for(const n of ['index.html','demo.html'])fs.copyFileSync(path.join(root,n),path.join(staged,n));for(const name of direct){fs.copyFileSync(path.join(root,'tests',name),path.join(tests,name));const extra=name==='qa-combined-v1203.cjs'?{W:process.env.W||'320',H:process.env.H||'180'}:{};run(name,path.join(tests,name),staged,extra);}}
 const failed=results.filter(r=>!r.pass);console.log(JSON.stringify({suite,root,passed:results.length-failed.length,failed:failed.length,results}));if(failed.length)process.exitCode=1;
}finally{if(temp)fs.rmSync(temp,{recursive:true,force:true})}
