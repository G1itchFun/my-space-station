const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),build=JSON.parse(fs.readFileSync(path.join(root,'build/manifest.json'),'utf8')),tests=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json'),'utf8'));
if(build.scripts.length!==tests.sourceNames.length)throw Error('Test manifest/source order mismatch');
const files=new Map(tests.sourceNames.map((n,i)=>[n,path.join(root,build.scripts[i])]));
for(const n of tests.fixtures)files.set(n,path.join(__dirname,'fixtures',n));
module.exports=name=>{const p=files.get(name);if(!p||!fs.existsSync(p))throw Error('Unknown test source '+name);return p};
