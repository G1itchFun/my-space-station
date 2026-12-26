from pathlib import Path
import json
root=Path(__file__).resolve().parent.parent
manifest=json.loads((root/'build/manifest.json').read_text())
p=(root/manifest['template']).read_text().replace('ORBITAL WORKSHOP | 轨道工坊','ORBITAL WORKSHOP | 立体轨道空间站')
p=p.replace('</style>','\n#station,#space{image-rendering:pixelated;image-rendering:crisp-edges} #station{filter:none}\n</style>')
parts=[]
for n in manifest['scripts']:
    text=(root/n).read_text()
    if Path(n).name=='display.js':text+='\nOrbitPixel.install({logicalHeight:2160,palette:false});'
    parts.append('<script>\n'+text+'\n</script>')
for n,val in [('index.html','false'),('demo.html','true')]:
    (root/n).write_text(p.replace('__DEMO__',val).replace('__ASSETS__','\n'.join(parts)))
