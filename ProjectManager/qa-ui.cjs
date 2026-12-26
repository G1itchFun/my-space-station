'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),input=JSON.parse(fs.readFileSync(0,'utf8'));
class Element{
 constructor(r){Object.assign(this,{dataset:r.dataset||{},textContent:r.text||'',hidden:r.hidden===true,src:r.src||'',attrs:{...r.attrs},handlers:{},value:'',placeholder:''})}
 addEventListener(name,fn){this.handlers[name]=fn}
 setAttribute(k,v){this.attrs[k]=String(v)}
}
const cards=input.cards.map(r=>{const c=new Element(r.element),buttons=r.buttons.map(v=>new Element(v)),img=r.img&&new Element(r.img),triangle=r.triangle&&new Element(r.triangle);c.querySelectorAll=s=>s==='.levels button'?buttons:[];c.querySelector=s=>s==='.thumb img'?img:s==='.triangles'?triangle:null;c.buttons=buttons;c.img=img;c.triangle=triangle;return c}),filters=input.filters.map(e=>new Element(e)),localized=input.localized.map(e=>new Element(e)),ids=Object.fromEntries(Object.entries(input.ids).map(([k,v])=>[k,new Element(v)]));
const doc={documentElement:{lang:'en'},title:'',getElementById:id=>ids[id],querySelectorAll:s=>s==='.card'?cards:s==='#filters button'?filters:s==='[data-en][data-zh]'?localized:[]};
let network=0;const c={document:doc,fetch:()=>{network++;throw Error('network prohibited')},XMLHttpRequest:()=>{network++;throw Error('network prohibited')}};vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),c);
assert.ok(cards.every(x=>!x.hidden));assert.equal(ids.empty.hidden,true);assert.ok(ids['result-count'].textContent.includes(String(cards.length)));
const model=filters.find(b=>b.dataset.category==='models');model.handlers.click();assert.ok(cards.filter(c=>!c.hidden).every(c=>c.dataset.category==='models'));assert.ok(cards.filter(c=>!c.hidden).length>0);
ids.search.value='不存在的模型_xyz_987';ids.search.handlers.input();assert.equal(ids.empty.hidden,false);assert.ok(cards.every(c=>c.hidden));ids.search.value='';ids.search.handlers.input();assert.equal(ids.empty.hidden,true);
ids['lang-zh'].handlers.click();assert.equal(doc.documentElement.lang,'zh-CN');assert.equal(doc.title,'我的空间站 · 项目管理器 '+ids['project-version'].textContent);assert.ok(ids['result-count'].textContent.includes('资源'));assert.ok(ids.search.placeholder.includes('搜索'));assert.ok(localized.every(e=>e.textContent===e.dataset.zh));
filters.find(b=>b.dataset.category==='all').handlers.click();ids.search.value='储存舱';ids.search.handlers.input();assert.ok(cards.some(c=>!c.hidden&&c.dataset.category==='models'));ids.search.value='';ids.search.handlers.input();
const levels=cards.find(c=>c.buttons.length>1);assert.ok(levels);const before=levels.img.src;levels.buttons[1].handlers.click();assert.notEqual(levels.img.src,before);assert.equal(levels.buttons[1].attrs['aria-pressed'],'true');assert.ok(levels.triangle.textContent.includes('△'));ids['lang-en'].handlers.click();assert.equal(doc.documentElement.lang,'en');assert.equal(doc.title,'My Space Station · Project Manager '+ids['project-version'].textContent);assert.equal(network,0);
console.log('PASS actual generated HTML DOM dataset: all cards, category/search/empty, Chinese & English, model level image change, zero network requests');
