from pathlib import Path
import base64,json,re
g=Path('game')
assets={p.name:'data:image/'+('jpeg' if p.suffix=='.jpg' else p.suffix[1:])+';base64,'+base64.b64encode(p.read_bytes()).decode() for p in g.iterdir() if p.suffix in ['.png','.jpg','.webp'] and p.name!='hoth.jpg'}
assert 'xwing.png' in assets and 'awing.png' in assets and 'tie.png' in assets and 'lander.png' in assets and 'world.jpg' in assets
assert all(str(i)+'.png' in assets for i in list(range(14))+list(range(15,30)))
required={'service-droid.png','alloy-ingot.png','courier.png','falcon.png','freighter.png','imperial.png','c3po.png','rebel_heads.png','blasters.png'}
required.update(f'{kind}-{i}.webp' for kind in ('falcon','freighter','imperial') for i in range(9))
assert required <= assets.keys(), f'Missing sprites: {required-assets.keys()}'
html=(g/'index.html').read_text()
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(g/m[1]).read_text()+'\n</script>',html)
html=html.replace('<script>', '<script>const embeddedArt='+json.dumps(assets)+';</script><script>',1)
Path('Battle of Hoth.html').write_text(html)
print(f'Bundled Battle of Hoth.html ({len(html)//1024} KB, {len(assets)} embedded assets)')
