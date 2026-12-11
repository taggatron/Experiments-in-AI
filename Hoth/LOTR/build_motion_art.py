"""Bake loops from landmarks on the original transparent paintings (Pillow and NumPy)."""
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image
from combat_art import COMBAT, CombatPainting

GAME = Path(__file__).resolve().parent / 'game'
FRAMES = 24
TAU = 2 * pi


def pins(points):
    return [(x, y, 0, 0) for x, y in points]


def step(phase, offset, reach, lift, direction=1):
    # Long, constant-speed support followed by a shorter swing with toe clearance.
    p = (phase + offset) % 1
    if p < .60:
        return direction * reach * (1 - 2 * p / .60), 0
    q = (p - .60) / .40
    return direction * reach * (2 * q - sin(TAU * q) / pi - 1), -lift * sin(pi * q) ** 2


# Landmarks in hundredths of each painting. Feet, knees, pelvis, head, weapon shoulder,
# hand and outer weapon tip. Each rig follows the silhouette of its own source image.
PEOPLE = {
    '16': [(13,89),(61,96),(18,77),(54,76),(46,61),(46,13),(61,26),(78,43),(92,33)],
    '17': [(15,88),(83,96),(15,80),(72,78),(53,57),(55,17),(25,34),(10,58),(72,78)],
    '18': [(18,90),(59,96),(18,79),(56,76),(43,56),(45,16),(26,31),(26,54),(98,12)],
    '19': [(6,90),(66,96),(13,78),(59,77),(40,57),(40,20),(50,31),(84,38),(60,3)],
    '22': [(18,96),(68,92),(24,78),(64,77),(46,61),(37,13),(60,24),(72,46),(92,42)],
    '23': [(16,97),(65,92),(25,71),(60,72),(38,54),(34,17),(56,31),(76,49),(97,23)],
    '24': [(38,97),(78,91),(44,71),(68,70),(55,56),(53,16),(72,30),(76,47),(2,70)],
    '25': [(36,97),(94,95),(42,74),(83,74),(64,58),(60,23),(48,33),(17,36),(39,3)],
    '26': [(48,83),(77,96),(56,69),(76,73),(65,58),(58,17),(45,28),(32,43),(11,31)],
    '31': [(22,92),(63,96),(24,76),(55,74),(47,58),(46,19),(29,35),(46,60),(86,6)],
    '32': [(20,87),(68,96),(25,71),(64,71),(46,58),(52,15),(60,29),(73,53),(97,27)],
    '33': [(28,89),(77,96),(32,74),(69,73),(54,58),(57,14),(39,29),(49,51),(98,14)],
    '34': [(39,87),(72,95),(44,73),(69,74),(56,55),(53,13),(40,27),(29,48),(11,31)],
}
LEFT = {'22','23','24','25','26','34'}
BOW = {'19','25','32'}
PIKE = {'18','24'}
WORKER = {'16','22'}


def human_pose(kind, phase, action):
    left,right,lk,rk,hip,head,shoulder,hand,tip = np.array(PEOPLE[kind])/100
    direction = -1 if kind in LEFT else 1
    a = TAU*phase
    joints = []
    def put(point, dx=0, dy=0):
        joints.append((*point,dx,dy))

    if not action:
        for foot,knee,offset in [(left,lk,0),(right,rk,.5)]:
            dx,dy = step(phase,offset,.095 if kind != '26' else .077,.066,direction)
            put(foot,dx,dy)
            # A second point across the boot keeps its sole and heel together at contact.
            put(foot+(.045,-.014),dx,dy)
            put(knee,dx*.38-direction*dy*.5,dy*.42)
        bob = .009*cos(2*a)
        put(hip,.009*sin(a),bob)
        put(head,-.007*sin(a),bob*.50)
        put(shoulder,.012*cos(a-.3),bob)
        put(hand,.024*cos(a-.3),bob+.006*sin(a))
        hand_shift = np.array([.024*cos(a-.3),bob+.006*sin(a)])
        tip_shift = np.array([.033*cos(a-.48),bob+.014*sin(a-.48)])
        put(tip,*tip_shift)
        if kind not in BOW:
            for f in (.35,.70,.91):
                put(hand*(1-f)+tip*f,*(hand_shift*(1-f)+tip_shift*f))
        return joints

    for foot,knee in [(left,lk),(right,rk)]:
        put(foot)
        put(knee)
    if kind in WORKER:
        times,values = [0,.58,.68,.77,1],[0,-.85,-.89,.37,0]
    elif kind in BOW:
        times,values = [0,.12,.30,1],[0,-.62,.20,0]
    else:
        times,values = [0,.17,.34,.47,1],[0,-.31,1,.79,0]
    q = float(np.interp(phase,times,values))
    shove = direction*q*(.07 if kind in PIKE else .025)
    put(hip,shove*.35,.007*q)
    put(head,shove*1.2,.022*q)
    put(shoulder,shove,.015*q)
    # The shaft or blade follows a single rigid transform about the shoulder.
    # Blades painted across the legs have limited clearance in this view.
    arc = .40 if kind in WORKER else .27
    if kind == '17':
        arc = .055
    angle = direction*q*arc
    if kind in PIKE or kind in BOW:
        angle *= .12
    blade = [hand,tip] if kind in BOW else [hand,hand*.65+tip*.35,hand*.30+tip*.70,hand*.09+tip*.91,tip]
    for point in blade:
        x,y = point-shoulder
        dx = x*(cos(angle)-1)-y*sin(angle)
        dy = x*sin(angle)+y*(cos(angle)-1)
        put(point,dx+shove,dy+.015*q)
    return joints


def landmarks(kind, phase, action=False):
    if kind in PEOPLE:
        return human_pose(kind,phase,action)
    a = TAU * phase
    if kind in ('30', 'eagle'):
        # Each shoulder holds its position. Wrists lead the flexible outer feathers or membrane.
        if kind == '30':
            joints = pins([(.44,.55),(.49,.60),(.21,.85),(.17,.96),(.60,.78),(.85,.46)])
            wings = [((.32,.34),(.07,.08),-1), ((.70,.38),(.96,.23),1)]
        else:
            joints = pins([(.55,.57),(.66,.65),(.74,.68),(.58,.84),(.29,.54),(.12,.23)])
            wings = [((.33,.70),(.05,.91),-1), ((.79,.34),(.96,.06),1)]
        for wrist, tip, side in wings:
            for (x,y), strength, lag in [(wrist,.45,0), (tip,1,.42)]:
                beat = sin(a-lag) + .15*sin(2*(a-lag))
                joints.append((x,y,-side*.045*strength*(1+beat),.17*strength*beat))
        return joints
    if kind == '20':
        # Paired hind legs gather before the forelegs extend. Plume and tail trail the saddle.
        joints = pins([(.44,.37),(.47,.56),(.29,.48),(.63,.51),(.85,.63),(.98,.65)])
        joints += [(.48,.14,.008*sin(a),-.012*cos(a)),(.46,.02,.025*sin(a-.45),-.015*cos(a)),
                   (.04,.32,.015*cos(a),.046*sin(a-.55))]
        legs = [(.41,.96,.32,.73,.02),(.45,.84,.40,.71,.16),
                (.72,.96,.77,.78,.51),(.57,.93,.65,.83,.66)]
        reach,lift,direction = .074,.081,1
    elif kind == '28':
        joints = pins([(.34,.53),(.63,.56),(.85,.53),(.45,.49)])
        for x,y in [(.50,.04),(.67,.08),(.38,.28),(.81,.34)]:
            joints.append((x,y,.009*sin(a-.42)*(1-y),.004*cos(2*a)))
        joints += [(.26,.89,.023*sin(a-.5),.010*cos(a)),(.37,.93,.018*sin(a-.7),.012*cos(a)),
                   (.10,.84,.010*cos(a),.009*sin(a))]
        legs = [(.48,.90,.46,.75,0),(.64,.95,.63,.76,.51),
                (.73,.82,.71,.69,.25),(.91,.84,.90,.70,.76)]
        reach,lift,direction = .045,.035,-1
    elif kind == '36':
        joints = pins([(.53,.32),(.51,.54),(.38,.45),(.74,.48),(.94,.67),(.42,.94),(.41,.12)])
        joints += [(.07,.75,.022*cos(a),.030*sin(a-.6)),(.28,.70,.015*cos(a),.019*sin(a))]
        legs = [(.35,.88,.34,.75,.5),(.63,.96,.61,.79,0)]
        reach,lift,direction = .047,.040,1
    elif kind == '35':
        joints = pins([(.52,.24),(.49,.43),(.27,.41),(.08,.16),(.76,.48),(.90,.80)])
        joints += [(.40,.83,.019*sin(a),.009*cos(a)),(.68,.88,.023*sin(a-.6),.012*cos(a))]
        legs = [(.44,.90,.43,.73,.5),(.61,.97,.59,.76,0)]
        reach,lift,direction = .040,.029,-1
    else:
        raise ValueError(kind)
    for foot_x,foot_y,knee_x,knee_y,offset in legs:
        dx,dy = step(phase,offset,reach,lift,direction)
        joints.extend([(foot_x,foot_y,dx,dy),(knee_x,knee_y,.43*dx-direction*.38*dy,.45*dy)])
    return joints


# Visible wheel faces in a 300 by 280 reference view. Axle points project slightly
# down the image, so the wheel plane is an inclined ellipse, not a screen-space circle.
WHEELS = {
    '21': [(147,240,21,34,-.44),(271,181,16,28,-.40),(41,177,11,19,-.43)],
    '27': [(181,236,17,32,.42),(265,192,13,23,.34)],
    '29': [(181,242,18,30,.54),(273,198,16,26,.54)],
}


def rolling_pose(kind, phase, grid):
    source = grid.copy()
    for cx,cy,rx,ry,tilt in WHEELS[kind]:
        x,y = (grid * [300,280] - [cx,cy]).T
        u = (x*cos(tilt) + y*sin(tilt))/rx
        v = (-x*sin(tilt) + y*cos(tilt))/ry
        inside = u*u + v*v <= 1
        angle = TAU*phase*(1 if kind=='21' else -1)
        dx = rx*(cos(angle)*u+sin(angle)*v)
        dy = ry*(-sin(angle)*u+cos(angle)*v)
        source[inside,0] = (cx + dx[inside]*cos(tilt)-dy[inside]*sin(tilt))/300
        source[inside,1] = (cy + dx[inside]*sin(tilt)+dy[inside]*cos(tilt))/280
    return source


def kernel(a, b):
    r2 = ((a[:,None] - b[None,:]) ** 2).sum(axis=2)
    return r2 * np.log(np.maximum(r2, 1e-12))


def warp(source, joints, grid, boxes, size):
    # Thin-plate interpolation keeps neighbouring painted details attached at each joint.
    pts = np.array(joints)
    anchors = pts[:,:2] + pts[:,2:]
    coord = np.column_stack((np.ones(len(pts)), anchors))
    system = np.block([[kernel(anchors, anchors) + np.eye(len(pts))*1e-6, coord],
                       [coord.T, np.zeros((3,3))]])
    weights = np.linalg.solve(system, np.vstack((-pts[:,2:], np.zeros((3,2)))))
    offsets = np.column_stack((kernel(grid, anchors), np.ones(len(grid)), grid)) @ weights
    samples = (grid + offsets) * source.size
    mesh = [(box, tuple(samples[indices].ravel())) for box,indices in boxes]
    return source.transform(size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)


def bake(kind):
    im = Image.open(GAME / f'{kind}.png').convert('RGBa')
    resolution = 192 if kind in PEOPLE else 256
    w,h = [round(d*resolution/max(im.size)/8)*8 for d in im.size]
    pad = .30 if kind in ("30", "eagle") or kind in PEOPLE else .125
    px,py = round(w*(.65 if kind in COMBAT else pad)),round(h*pad)
    fw,fh = w+2*px,h+2*py
    xs,ys = np.linspace(0,fw,37).round().astype(int),np.linspace(0,fh,37).round().astype(int)
    grid = np.array([((x-px)/w,(y-py)/h) for y in ys for x in xs])
    boxes = []
    for j in range(len(ys)-1):
        for i in range(len(xs)-1):
            p = j*len(xs)+i
            boxes.append(((xs[i],ys[j],xs[i+1],ys[j+1]),[p,p+len(xs),p+len(xs)+1,p+1]))
    frames = FRAMES + (24 if kind in COMBAT else 12 if kind in PEOPLE else 0)
    sheet = Image.new('RGBA',(6*fw,(frames//6)*fh))
    if kind in WHEELS:
        raster = im.resize((w,h),Image.Resampling.LANCZOS)
        coords = np.indices((h,w))[::-1].reshape(2,-1).T / [w,h]
        pixels = np.asarray(raster).astype(float)
    if kind in COMBAT:
        painting = CombatPainting(kind, im)
        scale = np.array([w,h]) / im.size
        origin = np.array([px,py])
        def point(p):
            return origin + np.asarray(p)*scale
        def place(layer,pivot,dest,rotation):
            inverse = np.linalg.inv(np.diag(scale) @ rotation)
            offset = pivot - inverse @ point(dest)
            matrix = np.column_stack((inverse,offset)).ravel()
            return layer.convert('RGBa').transform((fw,fh),Image.Transform.AFFINE,matrix,Image.Resampling.BICUBIC).convert('RGBA')
        def canvas():
            return Image.new('RGBA',(fw,fh))
    for frame in range(frames):
        action = frame >= FRAMES
        phase = (frame-FRAMES)/(frames-FRAMES-1) if action else frame/FRAMES
        if kind in WHEELS:
            uv = np.clip(rolling_pose(kind,phase,coords)*[w,h],[0,0],[w-1,h-1])
            x,y = uv.astype(int).T
            fx,fy = (uv - uv.astype(int)).T[:,:,None]
            nx,ny = np.minimum(x+1,w-1),np.minimum(y+1,h-1)
            color = ((1-fx)*pixels[y,x]+fx*pixels[y,nx])*(1-fy) + ((1-fx)*pixels[ny,x]+fx*pixels[ny,nx])*fy
            wheel = Image.frombytes('RGBa',(w,h),color.astype('uint8').tobytes())
            pose = Image.new('RGBA',(fw,fh))
            pose.paste(wheel.convert('RGBA'),(px,py))
        elif kind in COMBAT and (action or kind == "17"):
            pose = painting.pose(phase,not action,place,point,canvas)
        else:
            pose = warp(im,landmarks(kind,phase,action),grid,boxes,(fw,fh)).convert('RGBA')
        sheet.paste(pose,(frame%6*fw,frame//6*fh))
    if kind in ('17','23'):
        if kind == '23':
            painting.prepare_orc_guard()
        guard_sheet = Image.new('RGBA', (6*fw,2*fh))
        for f in range(12):
            lift = f/11
            pose = (painting.orc_guard_pose(lift,place) if kind == '23'
                    else painting.sword_pose(0,place,canvas,guard=lift))
            guard_sheet.paste(pose,(f%6*fw,f//6*fh))
        guard_sheet.save(GAME / f'guard_{kind}.webp', quality=92, method=5)
    sheet.save(GAME / f'motion_{kind}.webp',quality=89,method=5)


if __name__ == '__main__':
    for kind in (*PEOPLE, *WHEELS, '20','28','30','35','36','eagle'):
        bake(kind)
