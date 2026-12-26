from pathlib import Path
root=Path(__file__).resolve().parent.parent
src=root/'src'
p=(src/'template.html').read_text().replace('ORBITAL WORKSHOP | 轨道工坊','ORBITAL WORKSHOP | 立体轨道空间站')
p=p.replace('</style>','\n#station,#space{image-rendering:pixelated;image-rendering:crisp-edges} #station{filter:none}\n</style>')
names=['background-pixel-v7.js','engine-v7.js','engine-cpu-v7.js','pixel-v7.js','models-pixel-v7.js','service-v6.js','save-v6.js','batch-spatial-v7.js','events-v7.js','robot-v7.js','cargo-v7.js','vector-v7.js','blanket-v7.js','main-pixel-v7.js']
parts=[]
for n in names:
    text=(src/n).read_text()
    if n=='pixel-v7.js':text+='\nOrbitPixel.install({logicalHeight:2160,palette:false});'
    parts.append('<script>\n'+text+'\n</script>')
script='\n'.join(parts)
for n,val in [('index.html','false'),('demo.html','true')]:
    (root/n).write_text(p.replace('__DEMO__',val).replace('__ASSETS__',script))
