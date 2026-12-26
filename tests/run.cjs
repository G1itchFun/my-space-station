const {spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),sourcePath=require('./source-path.cjs');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json'),'utf8')),temp=fs.mkdtempSync(path.join(os.tmpdir(),'orbital-regression-'));
try{
  for(const name of [...manifest.sourceNames,...manifest.fixtures])fs.copyFileSync(sourcePath(name),path.join(temp,name));
  fs.writeFileSync(path.join(temp,'build-pixel-v120.py'),"names=["+manifest.sourceNames.map(n=>"'" + n + "'").join(',')+"]\n");
  fs.mkdirSync(path.join(temp,'deliver'));fs.mkdirSync(path.join(temp,'dist/v1.2.0-preview'),{recursive:true});
  fs.copyFileSync(path.join(root,'demo.html'),path.join(temp,'dist/v1.2.0-preview/index.html'));
  fs.copyFileSync(path.join(root,'index.html'),path.join(temp,'dist/v1.2.0-preview/wallpaper.html'));
  for(const name of manifest.tests)fs.copyFileSync(path.join(__dirname,name),path.join(temp,name));
  let fail=0;
  for(const name of manifest.tests){console.log('TEST '+name);const child=spawnSync(process.execPath,[path.join(temp,name)],{cwd:temp,stdio:'inherit',env:{...process.env,NODE_PATH:[process.env.NODE_PATH,path.join(root,'node_modules')].filter(Boolean).join(path.delimiter)}});if(child.status!==0){console.error('FAIL '+name);fail++}}
  if(fail)process.exitCode=1;
  else console.log('PASS '+manifest.tests.length+' test processes');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
