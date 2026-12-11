"""Render Sauron's four aligned transparent poses for the battlefield and portrait."""
from io import BytesIO
from pathlib import Path
import subprocess
from PIL import Image

GAME = Path(__file__).resolve().parent / "game"


def render(hand, angle, lean):
    elements = []
    def plate(points, fill="iron"):
        colour = fill if fill.startswith("#") else f"url(#{fill})"
        elements.append(f'<polygon points="{points}" fill="{colour}" stroke="#151418" stroke-width="1" stroke-linejoin="round"/>')

    # Heavy mantle, boots and articulated greaves. Both feet share a fixed baseline.
    plate("101,78 143,72 151,99 156,142 176,201 158,194 162,208 144,199 134,204 115,177 94,193 98,140", "cloth")
    for x, y in [(128,0),(102,4)]:
        elements.append(f'<g transform="translate({x} {y})">')
        plate("-8,148 9,148 12,171 6,186 -7,181 -12,165")
        plate("-9,173 2,167 12,174 8,186 -2,190 -10,184")
        plate("-8,183 2,188 9,182 7,204 0,214 -8,207")
        plate("-7,204 6,204 10,215 5,219 -17,219 -24,216 -12,210")
        elements.append('</g>')
    elements.append(f'<g transform="rotate({lean} 117 145)">')
    plate("99,70 124,63 145,80 140,109 130,133 104,134 92,102")
    for i in range(4):
        y=81+i*11
        plate(f"94,{y} 111,{y+6} 140,{y-2} 135,{y+8} 108,{y+15} 97,{y+10}")
    plate("97,126 133,124 144,150 137,168 123,153 118,172 107,159 94,165 88,154")
    for x,y in [(102,130),(114,133),(128,129)]:
        plate(f"{x-6},{y} {x+4},{y} {x+9},{y+20} {x+3},{y+31} {x-4},{y+17}")
    # Layered pointed pauldrons, vambrace and clawed off hand.
    plate("123,81 135,59 137,69 145,53 146,70 158,65 153,82 146,93")
    plate("133,85 148,80 153,100 145,112 134,103")
    plate("144,105 154,102 153,127 146,138 139,128")
    for x in (140,144,148):
        plate(f"{x},127 {x+4},127 {x+4},139 {x+1},144", "dark")
    # Crown helm with narrow ember-lit eye slits and long cheek blades.
    plate("97,44 96,17 104,33 106,8 112,29 119,1 120,29 131,12 127,41 125,57 115,73 107,68 101,77 98,57 92,55")
    plate("99,42 110,36 124,40 119,48 110,51 106,65 102,53 95,49", "dark")
    plate("96,46 104,48 103,50 97,49", "#ed9950")
    plate("109,48 119,43 116,48 109,51", "#ec9743")
    plate("104,41 109,36 109,50 104,57 102,51")
    plate("90,87 83,67 90,71 86,54 98,69 102,61 111,77 106,92 97,101")
    hx,hy=hand
    ex,ey=(80,92) if hy<74 else (86,107)
    plate(f"95,86 103,94 {ex+6},{ey+5} {ex-5},{ey+4} {ex-7},{ey-4}")
    plate(f"{ex-6},{ey-3} {ex+5},{ey+1} {hx+4},{hy+5} {hx-5},{hy+2}")
    elements.append(f'<g transform="translate({hx} {hy}) rotate({angle})">')
    plate("-2,12 -2,-46 2,-46 3,13")
    plate("-2,-39 -10,-49 -8,-47 -12,-66 -4,-57 0,-72 4,-55 11,-63 7,-46 2,-39")
    plate("-3,-43 -4,-55 0,-68 3,-53 2,-45")
    elements.append('</g>')
    plate(f"{hx-6},{hy-4} {hx+1},{hy-6} {hx+6},{hy-2} {hx+5},{hy+5} {hx-3},{hy+6}")
    elements.append('</g>')
    defs = ''
    for name, colours in [('iron',['#19171b','#69686a','#2d2b30','#9b9893','#29272b']),('dark',['#171519','#4a494b','#232227','#575458','#19181b']),('cloth',['#101015','#36343a','#151419','#302d32','#151419'])]:
        stops=''.join(f'<stop offset="{i/4}" stop-color="{v}"/>' for i,v in enumerate(colours))
        defs+=f'<linearGradient id="{name}" x2=".93" y2=".35">{stops}</linearGradient>'
    svg='<svg xmlns="http://www.w3.org/2000/svg" width="190" height="226"><defs>'+defs+'</defs>'+''.join(elements)+'</svg>'
    png=subprocess.check_output(['rsvg-convert','-z','2'],input=svg.encode())
    return Image.open(BytesIO(png))


for file, hand, angle, lean in [('39.png',(78,115),-36,0),('sauron_lift.webp',(92,76),27,5),
                                ('sauron_strike.webp',(81,100),-87,-4),('sauron_follow.webp',(82,116),-121,-5)]:
    render(hand,angle,lean).save(GAME/file, lossless=True)
