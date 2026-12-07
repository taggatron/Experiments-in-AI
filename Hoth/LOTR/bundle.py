from pathlib import Path
import base64, json, re

root = Path(__file__).resolve().parent
g = root / 'game'
assets = {
    p.name: 'data:image/' + ('jpeg' if p.suffix == '.jpg' else p.suffix[1:]) + ';base64,' + base64.b64encode(p.read_bytes()).decode()
    for p in sorted(g.iterdir())
    if p.suffix in ['.png', '.jpg', '.webp']
}
required = {'world.jpg', 'eagle.png', 'wagon.png', 'corsair.png', 'iron-ingot.png', 'barge_hull.png', 'osg_dome.png', 'osg_bridge.png', 'osg_tower.png', 'osg_arch.png', 'mt_base.png', 'mt_prow.png', 'mt_walls.png', 'mt_stone_white.jpg', 'mt_stone_black.jpg', 'mt_pave.jpg', 'gate_open.png', 'gate_door_l.png', 'gate_door_r.png', 'wt_wall_black.png', 'wt_wall_white.png', 'boulder_sheet.png'}
required.update(f'{i}.png' for i in range(39))
missing = required - assets.keys()
assert not missing, f'Missing sprites: {sorted(missing)}'

html = (g / 'index.html').read_text()
html = re.sub(
    r'<script src="([^"]+)"></script>',
    lambda m: '<script>\n' + (g / m[1]).read_text() + '\n</script>',
    html
)
html = html.replace('<script>', '<script>const embeddedArt=' + json.dumps(assets) + ';</script><script>', 1)
out = root / 'Battle of Minas Tirith.html'
out.write_text(html)
print(f'Bundled {out.name} ({len(html) // 1024} KB, {len(assets)} embedded assets)')
