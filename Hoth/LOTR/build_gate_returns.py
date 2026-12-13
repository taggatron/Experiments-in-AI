"""Bake the two masonry returns between the outer curtain and the Great Gate jambs."""
from pathlib import Path
from PIL import Image
import build_minas_tirith_art as city

ROOT = Path(__file__).resolve().parent
city.RAW_DIR = ROOT / 'art-raw'


def build():
    wall = city.load_pbr_material('ai_tex_white_ashlar.jpg', True, [216,211,200],
                                  normal_strength=2.5, spec=.09, tame_orange=True)
    pave = city.load_pbr_material('ai_tex_pave_flagstone.jpg', True, [210,204,192],
                                  normal_strength=2.3, soften_outliers=.26)
    cap = city.load_pbr_material('ai_tex_carved_marble.jpg', False, [226,220,208],
                                 normal_strength=1.5, spec=.14, shininess=20)
    noise = city.make_world_noise_field()
    # Origin is relative to the city centre. Match the atlas pixel density and ring radii.
    x0, y0, width, height = 490, 45, 275, 395
    scale = city.SC
    out = Image.new('RGBA', (round(width*scale), round(height*scale)))
    outer = next(slot for slot in city.WALL_SLOTS if slot['id'] == 'w1_e')
    # Render ONLY the two recessed flanking masonry returns joining w1_e & w1_se behind the gatehouse towers,
    # with noButtress=True and the central gateway portal [0.515, 0.605] left 100% open & transparent
    # so ZERO stone blocks or buttress feet poke beneath the open gate threshold!
    for a0, a1 in [(0.405, 0.515), (0.605, 0.715)]:
        stub = dict(outer, a0=a0, a1=a1, join0=True, join1=True, trebA=None, banner=False, noButtress=True, noStair=True)
        tile, x, y, _, _ = city.render_single_wall_segment(stub, wall, wall, pave, cap, noise)
        out.alpha_composite(tile, (round((x - x0) * scale), round((y - y0) * scale)))
    out.save(ROOT / 'game' / 'gate_returns.png')
    # Both watchtowers use the same projecting drum as the adjoining wall bastions.
    # Bake it separately so each tower can be constructed or destroyed independently.
    bay = dict(outer, a0=.434, a1=.686, join0=True, join1=True, trebA=None, banner=False)
    drum_slot = dict(bay, trebA=.56, bastionOnly=True)
    drum,x,y,_,_ = city.render_single_wall_segment(drum_slot,wall,wall,pave,cap,noise)
    from math import cos, sin
    cx,cy = 760*cos(.56),760*sin(.56)*city.RY
    footing = Image.new('RGBA',(round(120*scale),round(180*scale)))
    footing.alpha_composite(drum,(round((x-cx+60)*scale),round((y-cy+145)*scale)))
    footing.save(ROOT / 'game' / 'gate_bastion.png')


if __name__ == '__main__':
    build()
