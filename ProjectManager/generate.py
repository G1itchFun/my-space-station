import argparse
import html
import json
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import urllib.parse
from html.parser import HTMLParser

CATEGORIES=[
 ('all','All','全部'),('models','Models','模型'),('launch','Run & open','运行入口'),('docs','Documentation','文档'),
 ('api','API & integrations','接口与联动'),('simulation','Simulation','建造与仿真'),('render','Rendering','渲染'),
 ('desktop','Desktop companion','桌宠源码'),('tests','Tests & QA','测试与验证'),('build','Build/configuration','构建与配置'),('other','Other files','其他文件')
]
LABELS={k:(en,zh) for k,en,zh in CATEGORIES}
MODELS={
 'core':('Core module','核心舱'),'verticalHub':('Six-way hub','六向核心舱'),'hab':('Habitation','居住舱'),
 'storage':('Storage','储存舱'),'power':('Power module','动力舱'),'lab':('Laboratory','实验舱'),'dock':('Dock','对接港'),
 'truss':('Structural truss','连接桁架'),'solar':('Solar array','太阳能翼'),'observation':('Observation','观测舱'),
 'comms':('Communications','通信阵列'),'thermal':('Thermal control','热控散热'),'greenhouse':('Greenhouse','生命保障温室'),
 'fuel':('Fuel storage','燃料补给'),'workshop':('Workshop','维修制造'),'medical':('Medical module','医疗舱'),
 'shipyard':('Orbital shipyard','在轨建造港'),'tug':('Tug model','拖船模型'),'jet':('Jet effect','喷流模型'),
 'solarwing':('Solar wing','太阳能翼组件'),'cargoStorage':('Cargo carrier — storage','货运飞船·物资'),
 'cargoFuel':('Cargo carrier — fuel','货运飞船·燃料'),'courierRobot':('Courier robot','搬运机器人'),
 'robotBay':('Robot bay','机器人休息舱'),'vectorNozzle':('Vector nozzle','矢量喷口'),
 'telescope':('Optical telescope','光学望远镜舱'),'commsArray':('Communications array','高容量通讯阵列'),
 'radiatorBank':('Radiator bank','集中散热器舱'),'fabDock':('Robotic fabrication dock','机器人制造港'),
 'logisticsRack':('Logistics rack','模块化物流货架舱'),'recreation':('Crew recreation','乘员休闲舱'),
 'batteryBank':('Battery bank','储能电池舱')
}
SPECIAL={
 'WallpaperEngine/index.html':('Open wallpaper project','打开壁纸项目','launch'),
 'DesktopPet/WoDeKongJianZhan_Pet.exe':('Desktop pet — Chinese','桌宠·中文','launch'),
 'DesktopPet/MySpaceStationPet.exe':('Desktop pet — English','桌宠·英文','launch'),
 'README.txt':('Start here / installation','从这里开始·安装指南','docs'),
 'AGENTS.md':('Package maintenance guide','总包维护指南','docs'),
 'Source/Wallpaper/README.md':('Wallpaper README — English','壁纸说明·英文','docs'),
 'Source/Wallpaper/README.zh-CN.md':('Wallpaper README — Chinese','壁纸说明·中文','docs'),
 'Source/Wallpaper/CHANGELOG.md':('Change log — English','更新记录·英文','docs'),
 'Source/Wallpaper/CHANGELOG.zh-CN.md':('Change log — Chinese','更新记录·中文','docs'),
 'Source/Wallpaper/docs/TESTING.md':('Testing & verification','测试与验证说明','docs'),
 'Source/Wallpaper/CONTRIBUTING.md':('Contribution guide','参与贡献指南','docs'),
 'Source/Wallpaper/AGENTS.md':('Wallpaper maintenance guide','壁纸维护指南','docs'),
 'Source/DesktopPet/README.md':('Desktop pet README — English','桌宠说明·英文','docs'),
 'Source/DesktopPet/README.zh-CN.md':('Desktop pet README — Chinese','桌宠说明·中文','docs'),
 'Source/Wallpaper/build/build.py':('Wallpaper build script','壁纸构建脚本','build'),
 'Source/Wallpaper/tests/run.cjs':('Run wallpaper regression tests','运行壁纸回归测试','tests'),
 'AIBridge/README.md':('Local AI connection guide — English','本机AI接入指南·英文','api'),
 'AIBridge/README.zh-CN.md':('Local AI connection guide — Chinese','本机AI接入指南·中文','api'),
 'AIBridge/broker.py':('Opt-in local AI broker (preview only)','可选本机AI服务（仅预览）','api'),
 'AIBridge/qa-broker.py':('Local AI integration tests','本机AI接入测试','tests'),
 'AIBridge/qa-broker.cjs':('Actual construction protocol test','真实建造协议测试','tests'),
 'Source/Wallpaper/docs/VERIFICATION.md':('Release verification','正式版验证','tests')
}

def esc(s):return html.escape(str(s),quote=True)

def bilingual(tag,en,zh,cls=''):
    return f'<{tag} class="{esc(cls)}" data-en="{esc(en)}" data-zh="{esc(zh)}">{esc(en)}</{tag}>'

def rel(p):return urllib.parse.quote('../'+p,safe='/..')

def title(p):
    if p in SPECIAL:return SPECIAL[p]
    q=pathlib.PurePosixPath(p);name=q.name;low=p.lower()
    if '/src/models/' in low:cat='models'
    elif '/src/integration/' in low or 'api' in name.lower() or 'protocol' in name.lower():cat='api'
    elif '/src/simulation/' in low:cat='simulation'
    elif '/src/render/' in low:cat='render'
    elif '/tests/' in low or 'verification' in low or 'qa-' in low:cat='tests'
    elif name.lower().startswith(('readme','changelog','install','contributing','agents','license','copyright')) or q.suffix.lower() in ('.md','.txt','.pdf'):cat='docs'
    elif p.startswith('Source/DesktopPet/'):cat='desktop'
    elif '/build/' in low or q.suffix.lower() in ('.json','.cmd','.py','.toml','.yaml','.yml') or name=='VERSION':cat='build'
    elif p.startswith('DesktopPet/') or p=='WallpaperEngine/index.html':cat='launch'
    else:cat='other'
    if name.lower().endswith('.exe'):cat='launch'
    return name,name,cat

def inventory(root):
    out=[]
    for p in sorted(root.iterdir(),key=lambda x:x.name.lower()):
        if p.is_symlink() or p.name.startswith('.') or p.name=='ProjectManager':continue
        if p.is_file() and (p.name in ('README.txt','README.md','AGENTS.md','CHANGELOG.md','CHANGELOG.zh-CN.md','VERSION','LICENSE','COPYRIGHT') or p.suffix.lower() in ('.md','.txt','.pdf')):out.append(p)
        elif p.is_dir() and p.name in ('WallpaperEngine','DesktopPet','Source','Docs','docs','Tests','tests','Models','models','AIBridge'):
            for directory,dirs,files in os.walk(p,followlinks=False):
                d=pathlib.Path(directory);dirs[:]=sorted(v for v in dirs if not v.startswith('.') and v not in ('node_modules','__pycache__') and not (d/v).is_symlink())
                for name in sorted(files):
                    f=d/name
                    if name.startswith('.') or f.is_symlink() or not f.is_file():continue
                    out.append(f)
    return sorted({f.relative_to(root).as_posix() for f in out})

def display_size(n):
    return f'{n:,} B' if n<1024 else f'{n/1024:.1f} KiB' if n<1048576 else f'{n/1048576:.1f} MiB'

def file_card(root,p):
    en,zh,category=title(p);ext=pathlib.PurePosixPath(p).suffix.lstrip('.').upper() or 'FILE';kind=LABELS[category];size=display_size((root/p).stat().st_size);search=' '.join([en,zh,p,kind[0],kind[1]])
    return f'<article class="card file-card" data-category="{category}" data-search="{esc(search)}"><div class="card-body"><span class="file-icon">{esc(ext)}</span>{bilingual("span",*kind,"kind")}{bilingual("h3",en,zh)}<div class="path">{esc(p)}</div><div class="bottom"><a href="{esc(rel(p))}" data-en="Open file ↗" data-zh="打开文件 ↗">Open file ↗</a><span>{esc(size)}</span></div></div></article>'

def model_card(m):
    t=m['type'];en,zh=MODELS.get(t,(re.sub(r'(?<=[a-z])(?=[A-Z])',' ',t).title(),t));v=m['views'][0];levels=''
    for i,x in enumerate(m['views']):
        levels+=f'<button type="button" data-image="{esc(x["image"])}" data-triangles="{x["triangles"]:,} △" aria-pressed="{"true" if i==0 else "false"}">L{x["level"]}</button>'
    search=' '.join([t,en,zh,m['source'],'model 3D 模型 procedural 程序化'])
    return f'<article class="card model-card" data-category="models" data-search="{esc(search)}"><div class="thumb"><img src="{esc(v["image"])}" alt="{esc(en)}" loading="lazy" width="400" height="246"></div><div class="card-body">{bilingual("span","Procedural model","程序化模型","kind")}{bilingual("h3",en,zh)}<p class="desc">{esc(t)}</p><div class="levels" aria-label="Actual distinct geometry levels">{levels}</div><div class="bottom"><a href="{esc(rel(m["source"]))}" data-en="Model source ↗" data-zh="模型源码 ↗">Model source ↗</a><span class="triangles">{v["triangles"]:,} △</span></div></div></article>'

def launch_card(p):
    en,zh,cat=title(p)
    return f'<a class="launch" href="{esc(rel(p))}">{bilingual("span","LOCAL FILE ↗","本地文件 ↗","kicker")}{bilingual("strong",en,zh)}<small>{esc(p)}</small></a>'

def count(n,en,zh):return f'<div class="count"><strong>{n}</strong>{bilingual("span",en,zh)}</div>'

def version(root):
    p=root/'Source/Wallpaper/VERSION'
    if p.is_file():return p.read_text(encoding='utf-8-sig').strip()[:40]
    p=root/'WallpaperEngine/project.json'
    try:return str(json.loads(p.read_text(encoding='utf-8-sig')).get('version','Package'))[:40]
    except Exception:return 'Package'

class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[];self.cards=0
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=='article' and 'card' in d.get('class','').split():self.cards+=1
        for k in ('href','src','data-image'):
            if k in d:self.links.append(d[k])

def safe_target(manager,url):
    q=urllib.parse.urlsplit(url)
    if q.scheme or q.netloc or q.query or q.fragment or url.startswith('/'):raise ValueError('Nonrelative URL '+url)
    p=(manager/urllib.parse.unquote(q.path)).resolve()
    if not p.is_relative_to(manager.parent.resolve()) or not p.is_file():raise ValueError('Missing or out-of-package target '+url)
    return p

def verify(manager,expected):
    parser=Links();parser.feed((manager/'index.html').read_text(encoding='utf-8'))
    targets={url:safe_target(manager,url) for url in parser.links}
    if parser.cards!=expected:raise ValueError('Card count mismatch')
    return {'cards':parser.cards,'links':len(parser.links),'uniqueTargets':len(targets),'missing':0}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parent.parent);ap.add_argument('--require-previews',action='store_true');ap.add_argument('--verify-only',action='store_true');args=ap.parse_args();root=args.root.resolve();manager=root/'ProjectManager'
    if not manager.is_dir() or manager.is_symlink():raise SystemExit('Expected a real ProjectManager directory in the assembled package')
    if args.verify_only:
        catalog=json.loads((manager/'catalog.json').read_text(encoding='utf-8'));
        if catalog['files']!=inventory(root):raise SystemExit('Catalog is stale: regenerate from the final assembled package')
        print(json.dumps(verify(manager,len(catalog['files'])+len(catalog['models'])),ensure_ascii=False));return
    files=inventory(root);models=[];preview_error=None
    with tempfile.TemporaryDirectory(prefix='orbit-manager-preview-',dir=manager) as tmp:
        try:
            proc=subprocess.run(['node',str(manager/'render-models.cjs'),str(root),tmp],capture_output=True,text=True,timeout=120,check=True);models=json.loads(proc.stdout)
            if not isinstance(models,list) or not models:raise ValueError('No actual procedural meshes exported')
            for m in models:
                if m['source'] not in files:raise ValueError('Model source absent from final package')
                for v in m['views']:
                    file=pathlib.PurePosixPath(v['image'])
                    if file.parent.as_posix()!='previews' or not (pathlib.Path(tmp)/file.name).is_file():raise ValueError('Missing rendered model thumbnail')
            dest=manager/'previews'
            if dest.is_symlink():raise ValueError('Refusing symlink previews')
            if dest.exists():shutil.rmtree(dest)
            shutil.copytree(tmp,dest)
        except Exception as e:
            preview_error=str(e)
            if isinstance(e,subprocess.CalledProcessError):preview_error=e.stderr[-1200:]
            if args.require_previews:raise SystemExit('Actual model preview generation failed: '+preview_error)
            models=[]
    launchers=[p for p in ['WallpaperEngine/index.html','DesktopPet/WoDeKongJianZhan_Pet.exe','DesktopPet/MySpaceStationPet.exe','README.txt','AGENTS.md','Source/Wallpaper/docs/TESTING.md','AIBridge/README.md'] if p in files]
    categories={title(p)[2] for p in files}|({'models'} if models else set())
    filters=''.join(f'<button type="button" data-category="{k}" data-en="{esc(en)}" data-zh="{esc(zh)}" aria-pressed="{"true" if k=="all" else "false"}">{esc(en)}</button>' for k,en,zh in CATEGORIES if k=='all' or k in categories)
    hero='<img src="'+esc(rel('WallpaperEngine/preview.png'))+'" alt="Actual packaged wallpaper preview">' if 'WallpaperEngine/preview.png' in files else '<div class="fallback" data-en="No wallpaper preview included" data-zh="总包未提供壁纸预览">No wallpaper preview included</div>'
    page=(manager/'index.template.html').read_text(encoding='utf-8')
    values={'VERSION':esc(version(root)),'COUNTS':count(len(models),'Renderable model types','可渲染模型类型')+count(sum(len(m['views']) for m in models),'Distinct mesh stages','不同几何阶段')+count(len(files),'Package files','总包文件'),'HERO':hero,'LAUNCHERS':''.join(launch_card(p) for p in launchers),'FILTERS':filters,'CARDS':''.join(model_card(m) for m in models)+''.join(file_card(root,p) for p in files)}
    for k,v in values.items():page=page.replace('{'+k+'}',v)
    out=manager/'index.html';out.write_text(page,encoding='utf-8');catalog={'version':version(root),'files':files,'models':models,'previewError':preview_error};(manager/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    report=verify(manager,len(files)+len(models));report.update({'files':len(files),'modelTypes':len(models),'distinctMeshStages':sum(len(m['views']) for m in models),'previews':sum(len(m['views']) for m in models),'previewError':preview_error});(manager/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
