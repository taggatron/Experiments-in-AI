from pathlib import Path
import base64,json
files=[*Path('backgrounds').glob('*.jpg'),*Path('.').glob('u[0-9]*.png'),*(Path(f'b{i}.png') for i in (6,7,8))]
files.extend(Path("panel").glob("*.jpg"))
files.extend(Path("panel").glob("*.png"))
assert len(files)==137,'Run bake_maps.py first and check the sprite files'
data={p.as_posix():'data:image/'+('jpeg' if p.suffix=='.jpg' else 'png')+';base64,'+base64.b64encode(p.read_bytes()).decode() for p in files}
js=Path('game.js').read_text().replace('src="u\'+j+\'.png"','src="\'+images["u"+j+".png"]+\'"')
Path('Age of Faculties.html').write_text(Path('index.html').read_text().replace('<link rel="stylesheet" href="panel.css">','<style>'+Path('panel.css').read_text()+'</style>').replace('<script src="game.js"></script>','<script>const images='+json.dumps(data)+';</script><script>'+js+'</script>'))
