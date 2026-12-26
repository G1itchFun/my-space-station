const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path'),{createCanvas}=require('@napi-rs/canvas');
fs.mkdirSync(path.join(__dirname,'artifacts'),{recursive:true});
const W=Number(process.argv[2])||1920,H=Number(process.argv[3])||1080,nodes={},classList={toggle(){}};
function stageCanvas(id){const c=createCanvas(W,H),orig=c.getContext.bind(c);c.style={};c.classList=classList;c.getBoundingClientRect=()=>({width:W,height:H});c.getContext=(type,...args)=>type==='2d'?orig(type,...args):null;c.cloneNode=()=>stageCanvas(id);c.replaceWith=v=>{nodes[id]=v};return c}
nodes['#space']=stageCanvas('#space');nodes['#station']=stageCanvas('#station');
const element=()=>({style:{},hidden:true,textContent:'',classList,addEventListener(){},requestFullscreen(){return Promise.resolve()}});
const local={};const context={console,Date,Math,Array,Set,Map,Number,Float32Array,Uint32Array,Uint8Array,ImageData:require('@napi-rs/canvas').ImageData,URLSearchParams,location:{search:'?demo=1&pet=0'},performance:{now:()=>1000},innerWidth:W,innerHeight:H,devicePixelRatio:1,document:{body:{classList},querySelector:s=>nodes[s]||(nodes[s]=element()),createElement:t=>t==='canvas'?createCanvas(1,1):element(),documentElement:element(),addEventListener(){}},localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},addEventListener(){},requestAnimationFrame(){}};
context.window=context;context.globalThis=context;vm.createContext(context);
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
for(const [i,m] of Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g)).entries())vm.runInContext(m[1],context,{filename:'inline-'+i});
let n=0;
for(const cycle of [0.4,4.5,15.45,18.32,26.65,45.4,58.1,75.4]){
 const t=performance.now();context.orbitDebug.seek(cycle);const frame=createCanvas(W,H),ctx=frame.getContext('2d');ctx.drawImage(nodes['#space'],0,0,W,H);ctx.imageSmoothingEnabled=false;ctx.drawImage(nodes['#station'],0,0,W,H);
 const stats=context.orbitDebug.stats,file=path.join(__dirname,'artifacts',`station-render-${W}x${H}-${n++}.png`);fs.writeFileSync(file,frame.toBuffer('image/png'));console.log(JSON.stringify({cycle,installed:stats.installed,groups:stats.groups,profile:stats.layoutProfile,durationMs:Math.round(performance.now()-t),file}));
}
