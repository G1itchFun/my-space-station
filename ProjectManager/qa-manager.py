import json
import pathlib
import subprocess
import sys
from lxml import html
from PIL import Image, ImageDraw

root=pathlib.Path(sys.argv[1]).resolve()
pm=root/'ProjectManager'
catalog=json.loads((pm/'catalog.json').read_text(encoding='utf-8'))
doc=html.parse(str(pm/'index.html')).getroot()
elements=doc.xpath('//*[@id]')
assert len({e.attrib['id'] for e in elements})==len(elements)
assert doc.xpath('//h1') and doc.xpath('//input[@id="search"]')
assert len(doc.xpath('//article[@data-category]'))==len(catalog['files'])+len(catalog['models'])
assert len(doc.xpath('//article[contains(@class,"model-card")]'))==len(catalog['models'])
assert len(doc.xpath('//a[@href="../WallpaperEngine/index.html"]'))>=1
assert len(doc.xpath('//a[@href="../DesktopPet/WoDeKongJianZhan_Pet.exe"]'))>=1
assert len(doc.xpath('//a[@href="../DesktopPet/MySpaceStationPet.exe"]'))>=1
assert 'Planned 1.3.0 — not implemented' in doc.text_content()
assert all('data-zh' in e.attrib for e in doc.xpath('//*[@data-en]'))
assert all('http://' not in e.attrib.get('href','') and 'https://' not in e.attrib.get('href','') for e in doc.xpath('//a'))
seen=0
for m in catalog['models']:
    for v in m['views']:
        with Image.open(pm/v['image']) as im:
            assert im.size==(400,246)
            assert len(im.convert('RGB').getcolors(1000000))>10
        seen+=1
assert seen==sum(len(m['views']) for m in catalog['models'])

def dataset(e):
    out={}
    for k,v in e.attrib.items():
        if k.startswith('data-'):
            parts=k[5:].split('-');out[parts[0]+''.join(x.title() for x in parts[1:])]=v
    return out

def elem(e):
    return {'id':e.attrib.get('id'),'dataset':dataset(e),'text':e.text_content(),'attrs':dict(e.attrib),'hidden':'hidden' in e.attrib,'src':e.attrib.get('src')}
cards=[]
for c in doc.xpath('//article[@data-category]'):
    im=c.xpath('.//div[contains(@class,"thumb")]/img');v=c.xpath('.//span[contains(@class,"triangles")]')
    cards.append({'element':elem(c),'buttons':[elem(b) for b in c.xpath('.//div[contains(@class,"levels")]/button')],'img':elem(im[0]) if im else None,'triangle':elem(v[0]) if v else None})
actual={'cards':cards,'filters':[elem(e) for e in doc.xpath('//*[@id="filters"]/button')],'localized':[elem(e) for e in doc.xpath('//*[@data-en and @data-zh]')],'ids':{name:elem(doc.xpath(f'//*[@id="{name}"]')[0]) for name in ['search','result-count','empty','lang-en','lang-zh','project-version']}}
node=pathlib.Path(__file__).with_name('qa-ui.cjs')
p=subprocess.run(['node',str(node),str(pm/'ui.js')],input=json.dumps(actual,ensure_ascii=False),text=True,capture_output=True,check=True);print(p.stdout.strip())
tilew,tileh=320,230
cols=5;rows=(len(catalog['models'])+cols-1)//cols
out=Image.new('RGB',(cols*tilew,rows*tileh+48),'#0d1625');d=ImageDraw.Draw(out);d.text((20,15),'Actual procedural mesh previews / model inventory (not a browser screenshot)',fill='#dcebf3')
for i,m in enumerate(catalog['models']):
    x=i%cols*tilew;y=i//cols*tileh+48
    with Image.open(pm/m['views'][0]['image']) as im:
        im.thumbnail((tilew-8,tileh-28));out.paste(im,(x+(tilew-im.width)//2,y))
    d.text((x+12,y+tileh-23),m['type'],fill='#a7c4d4')
out.save(pm/'model-preview-montage.png')
print(json.dumps({'parsedActualHTML':True,'realRasterPreviews':seen,'actualBrowser':False,'reason':'No local Chromium executable in Dot cloud; static DOM interaction tested, montage is actual rendered models not browser screenshot'}))
