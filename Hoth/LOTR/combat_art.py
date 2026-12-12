"""Articulated infantry poses from the existing Minas Tirith unit paintings."""
from math import atan2, cos, pi, sin
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PIKES = {
    # Rear and front hands; rear and front ends of the painted shaft.
    '18': ((26,54),(61,32),(1,68),(99,11)),
    '24': ((76,47),(46,54),(99,39),(1,70)),
}
BOWS = {
    # Grip, the drawing hand, upper and lower limb outlines, painted arrow end.
    '19': ((86,38),(37,31),[(60,1),(62,6),(69,12),(77,19),(82,26),(86,38)],
           [(86,38),(86,47),(84,53),(79,58),(73,63),(71,67)],(99,37)),
    '25': ((17,39),(65,33),[(41,1),(40,6),(33,13),(23,20),(17,28),(17,39)],
           [(17,39),(16,48),(17,53),(23,58),(30,62),(33,68)],(2,38)),
    '32': ((72,55),(49,44),[(97,27),(92,28),(88,30),(85,36),(82,45),(78,51),(72,55)],
           [(72,55),(66,60),(58,62),(47,62),(31,59),(21,60),(14,64)],(92,70)),
}

# Shoulder, elbow, glove, upper and lower radii in source pixels. Bent elbows preserve
# the length of each painted vambrace while the hand follows the moving weapon.
ARMS = {
    '18': [((34,24),(18,38),(26,54),18,12),((51,25),(57,36),(61,35),12,8)],
    '24': [((72,24),(79,30),(76,47),16,10),((43,27),(42,40),(46,54),17,12)],
    '19': [((31,26),(10,28),(37,31),12,11),((52,29),(65,33),(86,38),12,9)],
    '25': [((69,27),(90,30),(65,33),16,13),((47,31),(32,36),(17,39),14,10)],
    '32': [((37,27),(33,37),(49,44),16,12),((62,28),(68,40),(72,55),14,11)]
}
# Restrict reconstructed pixels to the torso, where the held gear conceals clothing.
TORSOS = {
    '17':[(35,27),(68,23),(79,39),(68,54),(84,78),(68,81),(51,75),(47,84),(17,80),(4,77),(8,69),(12,63),(17,55),(22,45),(28,39)],
    '23':[(37,26),(58,23),(61,39),(60,49),(70,64),(32,64),(27,47),(30,36)],
    '33':[(37,25),(67,22),(71,30),(76,37),(81,43),(76,45),(68,37),(64,41),(61,55),(71,73),(53,76),(31,75),(22,62),(28,45),(30,36)],
    '18':[(38,20),(54,18),(57,42),(53,55),(64,70),(31,73),(19,78),(26,56),(35,39)],
    '24':[(42,24),(69,22),(72,40),(66,54),(73,66),(35,68),(42,48)],
    '19':[(26,21),(48,22),(55,32),(51,45),(60,64),(22,64),(24,40)],
    '25':[(45,27),(70,23),(76,34),(72,51),(79,64),(43,67),(47,48)],
    '32':[(35,22),(61,24),(64,43),(62,56),(73,71),(32,71),(28,55),(35,37)]
}


# Each key specifies the projected elbow and knuckles in source pixels, the direction
# of the blade (degrees in the screen plane), and the body's lateral weight shift.
# The same 24-frame timing is used by the simulator. Frame 9 is high guard and 14 is contact.
SWORD_BEATS = [0, 4, 9, 12, 14, 17, 20, 23]
SWORD_RIGS = {
    '17': {
        'shoulder': (51, 102), 'elbow': (24, 132), 'hand': (18, 181), 'tip': (126, 253),
        'upper': [(15,129),(17,116),(33,96),(46,84),(56,79),(68,87),(76,104),(69,119),(44,135),(31,146),(15,144)],
        'fore': [(14,128),(32,130),(35,142),(25,169),(27,178),(23,188),(15,191),(7,188),(7,181),(11,174)],
        'steel': [(0,172),(4,170),(17,179),(33,173),(40,170),(40,174),(32,185),(125,249),(127,254),(116,251),(26,194),(24,207),(20,211),(19,206),(21,192),(7,184),(0,178)],
        'shield': [(151,85),(166,87),(166,209),(163,238),(153,238),(140,217),(137,200),(136,134),(142,122),(151,111),(156,94)],
        'keys': [(24,132,18,181,34,0), (21,129,35,174,5,-1), (21,133,57,108,-114,-3),
                 (28,132,68,110,-86,0), (66,143,116,137,-3,8), (78,146,122,167,41,10),
                 (53,145,79,178,53,4), (24,132,18,181,34,0)],
    },
    '23': {
        'shoulder': (163,82), 'elbow': (191,113), 'hand': (214,154), 'tip': (286,74),
        'upper': [(142,75),(147,63),(170,68),(184,77),(197,93),(202,107),(193,124),(177,119),(164,103),(148,97)],
        'fore': [(180,107),(195,99),(210,111),(222,134),(223,144),(231,154),(224,163),(212,166),(200,162),(201,151),(191,135),(181,128)],
        'steel': [(196,169),(200,160),(209,156),(217,144),(223,136),(227,139),(247,121),(257,108),(261,91),(270,90),(284,79),(286,70),(290,73),(289,99),(281,122),(267,122),(237,149),(230,155),(239,161),(238,164),(224,161),(213,169),(200,173)],
        'keys': [(191,113,214,154,-48,0), (198,105,227,130,-60,2), (187,105,209,71,-105,5),
                 (177,114,179,78,-123,0), (146,119,104,126,-169,-11), (137,121,98,145,-201,-13),
                 (162,120,172,157,-135,-4), (191,113,214,154,-48,0)],
    },
    '33': {
        'shoulder': (144,102), 'elbow': (122,150), 'hand': (161,199), 'tip': (327,46),
        'upper': [(127,83),(148,72),(165,86),(166,106),(152,122),(138,155),(115,165),(102,154),(103,134),(111,105)],
        'fore': [(108,144),(132,137),(141,149),(154,177),(170,182),(180,194),(174,210),(161,216),(146,209),(141,196),(121,179),(109,160)],
        'steel': [(127,221),(132,217),(149,204),(161,190),(157,170),(159,166),(168,181),(170,183),(239,121),(272,79),(300,62),(324,46),(329,45),(313,70),(277,105),(238,139),(184,194),(180,196),(196,202),(195,208),(190,209),(172,200),(141,226),(136,232),(127,230)],
        'keys': [(122,150,161,199,-43,0),(114,152,151,183,-59,-2),(114,144,141,104,-113,-6),
                 (130,150,166,122,-87,0),(169,151,219,152,-6,10),(174,157,224,177,29,12),
                 (148,160,194,199,14,5),(122,150,161,199,-43,0)]
    },
}

# The orc carries the shield on the bent arm opposite his cleaver. Native landmarks
# let the spikes, the rim and the grip travel together as he covers his upper body.
ORC_SHIELD = {
    'shoulder': (73,83), 'elbow': (55,120), 'wrist': (44,155),
    'upper': [(66,65),(81,57),(80,74),(83,87),(84,102),(77,107),
              (71,116),(62,128),(51,131),(44,120),(48,102),(55,87)],
    'fore': [(44,113),(57,115),(64,124),(63,135),(57,145),(51,151),
             (56,160),(57,165),(53,172),(44,179),(38,178),(35,154),(38,130)],
    'face': [(0,144),(18,143),(22,133),(13,124),(23,124),(26,115),(18,109),
             (29,109),(35,87),(41,92),(45,94),(44,111),(46,123),(50,132),
             (54,141),(49,143),(46,153),(43,166),(40,183),(40,193),(30,199),
             (26,201),(24,205),(19,202),(13,207),(11,201),(15,179),
             (16,158),(0,151)],
    # This clear region includes both the shield and the fist tucked behind it.
    # Its inner edge follows the breastplate and then the empty space above the boot.
    'clear': [(0,54),(77,54),(81,59),(80,75),(83,88),(83,100),(78,109),
              (67,119),(65,132),(61,143),(59,161),(58,175),(48,194),
              (43,210),(0,212)],
}


COMBAT = set(SWORD_RIGS) | set(PIKES) | set(BOWS)


def swing_key(frame, poses):
    """Cubic Hermite interpolation with one tangent per key across the entire cut."""
    times = np.asarray(SWORD_BEATS)
    values = np.asarray(poses, dtype=float)
    i = min(len(times)-2, max(0, np.searchsorted(times, frame, side='right')-1))
    def tangent(j):
        if j == 0 or j == len(times)-1:
            return np.zeros(values.shape[1])
        left = (values[j] - values[j-1]) / (times[j] - times[j-1])
        right = (values[j+1] - values[j]) / (times[j+1] - times[j])
        # Carry velocity through the impact key, ease to rest only at a change of direction.
        same = left * right > 0
        return np.divide(2*left*right, left+right, out=np.zeros_like(left), where=same)
    dt = times[i+1] - times[i]
    u = np.clip((frame-times[i])/dt, 0, 1)
    return ((2*u**3-3*u**2+1)*values[i] + (u**3-2*u**2+u)*dt*tangent(i)
            + (-2*u**3+3*u**2)*values[i+1] + (u**3-u**2)*dt*tangent(i+1))


def ink_layer(source, mask):
    layer = source.copy()
    alpha = np.minimum(np.asarray(source.getchannel('A')), np.asarray(mask))
    layer.putalpha(Image.fromarray(alpha))
    return layer


def joint_transform(start, end, new_start, new_end):
    """Strictly rigid 2D rotation aligning (start -> end) to (new_start -> new_end).
    Determinant == +1.000: ZERO axial limb stretching or squishing!"""
    axis = end - start
    dst = new_end - new_start
    turn = atan2(dst[1], dst[0]) - atan2(axis[1], axis[0])
    return rotation(turn)


def solve_rigid_ik(root, target, l1, l2, hint_mid):
    """Constant-length analytical 2-link IK: guarantees |mid-root|==l1 and |end-mid|==l2."""
    v = target - root
    d = float(np.linalg.norm(v))
    max_r = (l1 + l2) * 0.994
    min_r = abs(l1 - l2) + 0.5
    if d < 1e-5:
        u = np.array([0.0, 1.0])
        dc = min_r
    else:
        u = v / d
        dc = float(np.clip(d, min_r, max_r))
    end = root + u * dc
    cos_a = float(np.clip((l1 * l1 + dc * dc - l2 * l2) / max(1e-6, 2.0 * l1 * dc), -1.0, 1.0))
    sin_a = float(np.sqrt(max(0.0, 1.0 - cos_a * cos_a)))
    perp = np.array([-u[1], u[0]])
    c1 = root + u * (l1 * cos_a) + perp * (l1 * sin_a)
    c2 = root + u * (l1 * cos_a) - perp * (l1 * sin_a)
    mid = c1 if np.linalg.norm(c1 - hint_mid) <= np.linalg.norm(c2 - hint_mid) else c2
    return mid, end


def smooth_keys(phase, times, poses):
    i = min(len(times)-2, max(0, np.searchsorted(times,phase,side='right')-1))
    f = np.clip((phase-times[i])/(times[i+1]-times[i]),0,1)
    f = f*f*(3-2*f)
    return np.asarray(poses[i])*(1-f) + np.asarray(poses[i+1])*f


def rotation(a):
    return np.array([[cos(a),-sin(a)],[sin(a),cos(a)]])


def without(source, mask):
    # Fill the narrow region formerly hidden by a blade using neighbouring premultiplied
    # pixels. Transparent neighbours restore the clear silhouette outside the figure.
    pixels=np.array(source.convert('RGBa'),dtype=float)
    holes=np.asarray(mask)>0
    for _ in range(100):
        if not holes.any(): break
        valid=np.pad(~holes,1)
        pad=np.pad(pixels,((1,1),(1,1),(0,0)))
        total=np.zeros_like(pixels); count=np.zeros(holes.shape)
        for dy,dx in [(0,1),(2,1),(1,0),(1,2)]:
            ok=valid[dy:dy+source.height,dx:dx+source.width]
            total+=pad[dy:dy+source.height,dx:dx+source.width]*ok[:,:,None]
            count+=ok
        rim=holes & (count>0)
        pixels[rim]=total[rim]/count[rim,None]; holes[rim]=False
    return Image.frombytes('RGBa',source.size,pixels.clip(0,255).astype('uint8').tobytes()).convert('RGBA')


class CombatPainting:
    def __init__(self, kind, source):
        self.kind=kind
        self.art=source.convert('RGBA')
        self.size=np.array(source.size)
        self.unit=self.size/100
        if kind in SWORD_RIGS:
            if kind == '17':
                self.prepare_legs()
            self.prepare_sword()
            return
        self.mask=Image.new('L',source.size)
        pen=ImageDraw.Draw(self.mask)
        def line(points, width):
            pen.line([tuple(np.array(p)*self.unit) for p in points],fill=255,width=width,joint='curve')
        if kind in PIKES:
            rear,front,tail,tip=PIKES[kind]
            line([tail,tip],10 if kind=='18' else 11)
            line([np.array(tip)*.74+np.array(tail)*.26,tip],15)
            self.keep_grips(pen,[rear,front])
        else:
            grip,hand,upper,lower,point=BOWS[kind]
            for limb in [upper,lower]: line(limb,12 if kind!='25' else 19)
            line([hand,point],8)
            for tip in [upper[0],lower[-1]]: line([tip,hand],4)
            self.keep_grips(pen,[grip,hand])
        def poly(pts):
            mask=Image.new('L',source.size)
            ImageDraw.Draw(mask).polygon([tuple(np.array(p)*self.unit) for p in pts],fill=255)
            return mask
        # Remove the full unsupported part of each weapon, including the translucent edge.
        if kind in PIKES:
            tail,tip=PIKES[kind][2:]
            for p in [tail,tip]:
                x,y=np.array(p)*self.unit
                pen.ellipse((x-15,y-13,x+15,y+13),fill=255)
        if kind in BOWS:
            for limb in BOWS[kind][2:4]:
                line(limb,23)
        # The original paintings have antialiased fringes and faint specular highlights
        # outside the hard weapon outline. Remove those from the underlying layer too.
        removal = self.mask.filter(ImageFilter.MaxFilter(11))
        cut=np.asarray(removal).copy()
        self.arms=[]
        for shoulder,elbow,hand,ru,rl in ARMS[kind]:
            joints=[np.array(p)*self.unit for p in (shoulder,elbow,hand)]
            layers=[]
            for start,end,r in [(joints[0],joints[1],ru),(joints[1],joints[2],rl)]:
                mask=Image.new('L',source.size); d=ImageDraw.Draw(mask)
                d.line([tuple(start),tuple(end)],fill=255,width=round(r*2))
                for pt in [start,end]:
                    x,y=pt;d.ellipse((x-r,y-r,x+r,y+r),fill=255)
                m=np.asarray(mask)
                layer=self.art.copy()
                layer.putalpha(Image.fromarray(np.minimum(np.asarray(self.art.getchannel('A')),m)))
                layers.append(layer)
                cut=np.maximum(cut,m)
            self.arms.append((joints,layers))
        core=np.asarray(poly(TORSOS[kind]))>0
        body=self.art.copy()
        body.putalpha(Image.fromarray(np.where((cut>0)&~core,0,np.asarray(body.getchannel('A'))).astype('uint8')))
        self.body=without(body,Image.fromarray(np.where(core,cut,0).astype('uint8')))
        # Keep separate body parts (for example a shield behind the spear) while
        # removing tiny isolated remnants of the original strings and blade edges.
        alpha = self.body.getchannel('A')
        support = alpha.point(lambda v: 255 if v > 12 else 0).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(11))
        self.body.putalpha(Image.fromarray(np.minimum(np.asarray(alpha), np.asarray(support))))
        head_outline = {
            '19':[(28,22),(31,15),(37,11),(44,12),(50,19),(51,24),(49,29),(43,33),(36,33),(31,29)],
            '25':[(48,26),(51,20),(57,17),(64,20),(66,28),(63,34),(58,37),(51,34)],
            '32':[(43,15),(45,7),(53,4),(59,9),(61,16),(59,23),(54,27),(47,24)]
        }
        if kind in head_outline:
            # The drawn string crosses the cheek in the painted pose. Restore the head
            # under the moving string so the face remains intact during the release.
            head=self.art.copy()
            head.putalpha(Image.fromarray(np.minimum(np.asarray(self.art.getchannel('A')),np.asarray(poly(head_outline[kind])))))
            self.body.alpha_composite(head)

    def prepare_sword(self):
        rig = SWORD_RIGS[self.kind]
        masks = {}
        for name in ('upper', 'fore', 'steel', 'shield'):
            if name not in rig:
                continue
            mask = Image.new('L', self.art.size)
            ImageDraw.Draw(mask).polygon(rig[name], fill=255)
            masks[name] = mask
        hand = np.array(rig['hand'])
        # Transfer the hilt with the blade. The glove covers it again after the swing.
        hand_mask = Image.new('L', self.art.size)
        radius = 7 if self.kind == '17' else 10
        x,y = hand
        ImageDraw.Draw(hand_mask).ellipse((x-radius,y-radius,x+radius,y+radius),fill=255)
        # A narrow mask preserves the guard and the blade's ridge without lifting
        # bright pieces of tabard, sword belt or bracer along with the sword.
        self.weapon = ink_layer(self.art, masks['steel'])
        self.arm_upper = ink_layer(self.art, masks['upper'])
        self.arm_fore = ink_layer(self.art, masks['fore'])
        self.knuckles = ink_layer(self.art, hand_mask)
        gear = np.asarray(masks['steel'].filter(ImageFilter.MaxFilter(5)))
        fore_alpha = np.asarray(self.arm_fore.getchannel('A'))
        self.arm_fore.putalpha(Image.fromarray(np.where(gear>0,0,fore_alpha).astype('uint8')))
        cut = np.maximum.reduce([np.asarray(m) for m in masks.values()])
        cut = np.asarray(Image.fromarray(cut).filter(ImageFilter.MaxFilter(5)))
        torso_mask = Image.new('L', self.art.size)
        ImageDraw.Draw(torso_mask).polygon([tuple(np.array(p)*self.unit) for p in TORSOS[self.kind]], fill=255)
        core = np.asarray(torso_mask)>0
        self.body = (self.coat if self.kind == '17' else self.art).copy()
        alpha = np.asarray(self.body.getchannel('A'))
        self.body.putalpha(Image.fromarray(np.where((cut>0)&~core,0,alpha).astype('uint8')))
        self.body = without(self.body,Image.fromarray(np.where(core,cut,0).astype('uint8')))
        if self.kind == '17':
            self.shield = ink_layer(self.art, masks['shield'])

    def prepare_orc_guard(self):
        layers = {}
        for name in ('upper', 'fore', 'face', 'clear'):
            mask = Image.new('L', self.art.size)
            ImageDraw.Draw(mask).polygon(ORC_SHIELD[name], fill=255)
            if name == 'clear':
                mask = mask.point(lambda alpha: 255-alpha)
            layers[name] = ink_layer(self.art, mask)
        self.guard_layers = layers

    def orc_guard_pose(self, lift, place):
        # Keep the existing sword and gait sheets untouched. The new pose starts
        # with precisely the original sprite, including its painted silhouette.
        if lift == 0:
            origin = np.zeros(2)
            return place(self.art, origin, origin, np.eye(2))
        layer = self.guard_layers
        shoulder, elbow, wrist = [np.array(ORC_SHIELD[p]) for p in ('shoulder','elbow','wrist')]
        centre = self.unit * (11,47)
        raised = centre + lift*self.unit*(17.5,-18)
        turn = np.diag([1+.75*lift, 1-.05*lift])
        new_wrist = raised + turn@(wrist-centre)
        # Solve strict constant-length 2-link IK so the Orc's shield arm never squishes or stretches!
        hint_elbow = elbow + lift*np.array([2,-4]) + np.sin(pi*lift)*np.array([-5,1])
        l1 = float(np.linalg.norm(elbow - shoulder))
        l2 = float(np.linalg.norm(wrist - elbow))
        new_elbow, new_wrist_ik = solve_rigid_ik(shoulder, new_wrist, l1, l2, hint_elbow)
        origin = np.zeros(2)
        out = place(layer['clear'],origin,origin,np.eye(2))
        out.alpha_composite(place(layer['upper'],shoulder,shoulder,
                                  joint_transform(shoulder,elbow,shoulder,new_elbow)))
        out.alpha_composite(place(layer['fore'],elbow,new_elbow,
                                  joint_transform(elbow,wrist,new_elbow,new_wrist_ik)))
        out.alpha_composite(place(layer['face'],centre,raised,turn))
        return out

    def sword_pose(self, phase, place, canvas, guard=None):
        k = self.kind
        rig = SWORD_RIGS[k]
        shoulder, elbow, hand = [np.array(rig[p], dtype=float) for p in ('shoulder','elbow','hand')]
        ex,ey,hx,hy,bearing,shift = swing_key(phase*23,rig['keys'])
        pivot = self.unit * (50,69)
        if guard is not None:
            ex,ey,hx,hy,bearing,shift = np.array(rig['keys'][0])+guard*np.array([5,-3,12,-8,3,-2])
        # Pure rigid torso pivot rotation instead of horizontal shear (zero skewed helmet/shoulders!)
        lean_ang = atan2(shift, max(12.0, pivot[1] - shoulder[1]))
        R_torso = rotation(lean_ang)
        shoulder_now = pivot + R_torso @ (shoulder - pivot)
        # Strict constant-length 2-link IK guarantees zero forearm squishing or upper-arm stretching!
        l1 = float(np.linalg.norm(elbow - shoulder))
        l2 = float(np.linalg.norm(hand - elbow))
        new_elbow, new_hand = solve_rigid_ik(shoulder_now, np.array([hx, hy]), l1, l2, np.array([ex, ey]))
        out = canvas()
        if k == '17':
            # Reuse a double-support frame so the settling march and sword stance
            # share a baseline instead of jumping back to the airborne painted boot.
            self.marching_legs(out,0,place)
        out.alpha_composite(place(self.body,pivot,pivot,R_torso))
        if k=='17':
            guard_amt = 0 if guard is None else guard
            shield_centre = self.unit*(91,50)
            dest = shield_centre + self.unit*np.array([-6,-16])*guard_amt
            # Turn the painted outer face toward the archer and lift it in front of the chest.
            shield_matrix = np.diag([1+1.12*guard_amt,1-.045*guard_amt]) if guard_amt > 0 else R_torso
            shield_dest = dest if guard_amt > 0 else pivot + R_torso @ (shield_centre - pivot)
            out.alpha_composite(place(self.shield,shield_centre,shield_dest,shield_matrix))
        top = joint_transform(shoulder,elbow,shoulder_now,new_elbow)
        fore = joint_transform(elbow,hand,new_elbow,new_hand)
        out.alpha_composite(place(self.arm_upper,shoulder,shoulder_now,top))
        out.alpha_composite(place(self.arm_fore,elbow,new_elbow,fore))
        tip = np.array(rig['tip']) - hand
        blade_rotation = rotation(np.deg2rad(bearing)-atan2(tip[1],tip[0]))
        out.alpha_composite(place(self.weapon,hand,new_hand,blade_rotation))
        out.alpha_composite(place(self.knuckles,hand,new_hand,fore))
        return out

    def keep_grips(self,pen,points):
        for p in points:
            x,y=np.array(p)*self.unit
            pen.ellipse((x-7,y-6,x+7,y+6),fill=0)

    def prepare_legs(self):
        def polygon(points):
            m=Image.new('L',self.art.size)
            ImageDraw.Draw(m).polygon([tuple(np.array(p)*self.unit) for p in points],fill=255)
            return m
        left=[(0,80),(14,74),(23,72),(24,78),(18,84),(22,100),(0,100)]
        right=[(65,74),(75,78),(80,81),(79,89),(95,95),(96,100),(62,100),(65,89)]
        # Extend thigh layer slightly up under the surcoat so rigid 2-link IK never reveals a hip gap!
        right_full=[(56,66),(75,68),(82,81),(81,89),(96,95),(97,100),(60,100),(62,86),(55,74)]
        right_mask=polygon(right)
        self.leg=ink_layer(self.art, polygon(right_full))
        # Pre-split rigid thigh, shin (with smooth circular knee-cap overlap), and boot!
        h=self.size[1]; w=self.size[0]
        kx, ky = 71.0 * self.unit[0], 81.5 * self.unit[1]
        ax, ay = 74.5 * self.unit[0], 92.0 * self.unit[1]
        kr, ar = 11.5, 9.5
        def seg_mask(y_lo, y_hi, cap_pt=None, cap_r=0):
            m = Image.new('L', (w, h), 0)
            dm = ImageDraw.Draw(m)
            dm.rectangle((0, int(round(y_lo)), w, int(round(y_hi))), fill=255)
            if cap_pt is not None:
                cx, cy = cap_pt
                dm.ellipse((cx - cap_r, cy - cap_r, cx + cap_r, cy + cap_r), fill=255)
            return m
        self.leg_thigh = ink_layer(self.leg, seg_mask(0, ky + 3, (kx, ky), kr))
        self.leg_shin  = ink_layer(self.leg, seg_mask(ky - 3, ay + 2, (kx, ky), kr))
        self.leg_boot  = ink_layer(self.leg, seg_mask(ay - 3, h, (ax, ay), ar))
        self.coat=self.art.copy()
        self.coat.putalpha(Image.fromarray(np.where((np.asarray(polygon(left))|np.asarray(right_mask))>0,0,
                                                   np.asarray(self.art.getchannel('A'))).astype('uint8')))

    def articulated(self,targets,lean,place):
        base=np.array([50,91])*self.unit
        # Pure rigid torso lean rotation instead of horizontal shear (zero skewed helmet/shoulders!)
        R_torso=rotation(lean)
        out=place(self.body,base,base,R_torso)
        for (joints,layers),target in zip(self.arms,targets):
            s,e,h=joints
            shoulder=base+R_torso@(s-base)
            dest=np.array(target)*self.unit
            upper,lower=float(np.linalg.norm(e-s)),float(np.linalg.norm(h-e))
            # Strict constant-length 2-link IK: ZERO Elastigirl arm stretching at full reach!
            axis=dest-shoulder
            dist=max(1.0,float(np.linalg.norm(axis))); axis/=dist
            d=float(np.clip(dist,abs(upper-lower)+0.5,(upper+lower)*0.994))
            dest_clamped=shoulder+axis*d
            along=(d*d+upper*upper-lower*lower)/(2.0*d)
            side=1 if (h[0]-s[0])*(e[1]-s[1])-(h[1]-s[1])*(e[0]-s[0])>0 else -1
            elbow=shoulder+axis*along+np.array([-axis[1],axis[0]])*side*np.sqrt(max(0.0,upper*upper-along*along))
            for layer,p0,p1,q0,q1 in zip(layers,[s,e],[e,h],[shoulder,elbow],[elbow,dest_clamped]):
                src=p1-p0; dst=q1-q0
                rot=rotation(atan2(dst[1],dst[0])-atan2(src[1],src[0]))
                out.alpha_composite(place(layer,p0,q0,rot))
        return out

    def pose(self,phase,walk,place,point,canvas):
        # Render body and gear separately. All landmark positions below use image percentages.
        k=self.kind
        def rigid(art,pivot,dest,angle):
            return place(art,np.array(pivot)*self.unit,np.array(dest)*self.unit,rotation(angle))
        def gear_point(p,pivot,dest,angle):
            return point(rotation(angle)@((np.array(p)-pivot)*self.unit) + np.array(dest)*self.unit)
        if walk:
            return self.march(phase,rigid,place,canvas)
        left=k in ('23','24','25')
        side=-1 if left else 1
        if k in SWORD_RIGS:
            return self.sword_pose(phase,place,canvas)
        if k in PIKES:
            rear,front,tail,tip=PIKES[k]
            shift,angle=smooth_keys(phase,[0,.34,.48,.62,.72,1],
                                    [(0,0),(-5,.10),(-5,.10),(17,.24 if k=='18' else .20),(15,.23 if k=='18' else .19),(0,0)])
            dest=np.array(front)+[side*shift,-abs(shift)*.16]
            rot=rotation(angle)
            def move(p): return dest+(rot@((np.array(p)-front)*self.unit))/self.unit
            out=self.articulated([move(rear),dest],side*shift*.004,place); pen=ImageDraw.Draw(out)
            a,b=[np.array(gear_point(p,front,dest,angle)) for p in (tail,tip)]
            v=b-a; n=np.array([-v[1],v[0]])/np.linalg.norm(v)
            sw=max(.9,np.linalg.norm(v)*.007)
            def poly(pts,col): pen.polygon([tuple(p) for p in pts],fill=col)
            poly([a-n*sw,a+n*sw,b+n*sw*.4,b-n*sw*.4], '#49332a')
            pen.line([tuple(a-n*sw*.5),tuple(b-n*sw*.4)], fill='#99806b',width=1)
            socket=b-v*.17
            poly([socket-n*sw*2.5,b,socket+n*sw*2.5,socket-v*.03],'#53565e')
            poly([socket-n*sw*2.5,b,socket],'#d0caca')
            # Fingers overlap the shaft at both grips.
            for p in (rear,front):
                grip=self.hand_patch(p,5,4)
                out.alpha_composite(rigid(grip,p,move(p),angle))
            return out
        grip,hand,upper,lower,_=BOWS[k]
        # Begin with the nock going onto the string, draw to the cheek, then loose.
        draw=smooth_keys(phase,[0,.16,.55,.69,.74,.87,1],[.8,0,1,1,0,0,.8])
        raise_bow=smooth_keys(phase,[0,.18,.55,.76,1],[0,.68,1,.92,0])
        grip=np.array(grip,dtype=float);hand=np.array(hand,dtype=float)
        dest=grip+[side*2.5*raise_bow,(-11 if k=='32' else -2)*raise_bow]
        angle=(-.53 if k=='32' else -.06*side)*raise_bow
        tips=[np.array(limb,dtype=float) for limb in (upper,lower)]
        rest_nock=(tips[0][0]+tips[1][-1])*.5
        nock=rest_nock*(1-draw)+hand*draw
        nock_world=dest+rotation(angle)@((nock-grip)*self.unit)/self.unit
        hand_pos=nock_world.copy()
        if phase>=.69:
            hand_pos=smooth_keys(phase,[.69,.76,.87,1],[dest+rotation(angle)@((hand-grip)*self.unit)/self.unit,
                                   hand+[-side*5,-2],hand+[-side*4,-1],hand])
        out=self.articulated([hand_pos,dest],-side*.025*raise_bow,place);pen=ImageDraw.Draw(out)
        color={'19':'#925648','25':'#5b4043','32':'#bc8e43'}[k]
        width=max(2,round(np.linalg.norm(np.array(point(self.size))-point(np.zeros(2)))*.010))
        endpoints=[]
        for j,raw in enumerate(tips):
            pts=[]
            for idx,p in enumerate(raw):
                weight=(1-idx/(len(raw)-1)) if j==0 else idx/(len(raw)-1)
                bend=p+[-side*3.6*draw*weight**1.6, (1 if j==0 else -1)*2.5*draw*weight**2]
                pts.append(tuple(gear_point(bend,grip,dest,angle)))
            pen.line(pts, fill='#342923',width=width+1,joint='curve')
            pen.line(pts,fill=color,width=width,joint='curve')
            endpoints.append(pts[0] if j==0 else pts[-1])
        nock_px=point(nock_world*self.unit)
        pen.line([endpoints[0],tuple(nock_px),endpoints[1]], fill='#cfbd9e',width=1)
        if .10<=phase<.71:
            g=np.array(point(dest*self.unit));v=g-nock_px;length=np.linalg.norm(v)
            if length>0:
                aim=v/length; tip=nock_px+aim*np.linalg.norm((grip-hand)*self.unit)*(point([1,0])[0]-point([0,0])[0])*1.23
                normal=np.array([-aim[1],aim[0]])
                pen.line([tuple(nock_px),tuple(tip)],fill='#a9906c',width=2)
                pen.polygon([tuple(tip),tuple(tip-aim*5+normal*1.5),tuple(tip-aim*5-normal*1.5)],fill='#cfd3d5')
        out.alpha_composite(rigid(self.hand_patch(grip,5,4),grip,dest,angle))
        return out

    def hand_patch(self,p,rx,ry):
        mask=Image.new('L',self.art.size)
        x,y=p*self.unit
        ImageDraw.Draw(mask).ellipse((x-rx,y-ry,x+rx,y+ry),fill=255)
        patch=self.art.copy()
        patch.putalpha(Image.fromarray(np.minimum(np.asarray(self.art.getchannel('A')),np.asarray(mask))))
        return patch

    def marching_legs(self,out,phase,place):
        # Strictly rigid 2-link IK legs (constant thigh & shin lengths — ZERO 50% shin squishing!).
        hip_rest=np.array([64.0,69.5])*self.unit
        knee_rest=np.array([71.0,81.5])*self.unit
        ank_rest=np.array([74.5,92.0])*self.unit
        l1=float(np.linalg.norm(knee_rest-hip_rest))
        l2=float(np.linalg.norm(ank_rest-knee_rest))
        for off,centre,ground in [(0.5,42.0,90.5),(0.0,53.0,92.5)]:
            p=(phase+off)%1
            if p<.60:
                trail=1-2*p/.60; lift=0.0
                pitch=smooth_keys(p,[0,.14,.48,.60],[-.13,0,0,.18])
            else:
                q=(p-.60)/.40
                trail=-cos(pi*q); lift=4.6*sin(pi*q)**2
                pitch=smooth_keys(q,[0,.36,.78,1],[.18,.13,-.13,-.13])
            hip_now=np.array([centre-1.5,69.5])*self.unit
            dy=ground*self.unit[1]-hip_now[1]
            max_x=float(np.sqrt(max(9.0,((l1+l2)*0.965)**2-dy*dy)))
            stride_x=min(18.0*self.unit[0], max_x*0.92)
            dest=np.array([hip_now[0]+trail*stride_x, (ground-lift)*self.unit[1]])
            # Hint knee forward (rightward, +x) so Gondor soldier's knee bends naturally forward!
            hint_knee=0.5*(hip_now+dest)+np.array([16.0,0.0])
            knee_now,ank_now=solve_rigid_ik(hip_now,dest,l1,l2,hint_knee)
            out.alpha_composite(place(self.leg_thigh,hip_rest,hip_now,joint_transform(hip_rest,knee_rest,hip_now,knee_now)))
            out.alpha_composite(place(self.leg_shin,knee_rest,knee_now,joint_transform(knee_rest,ank_rest,knee_now,ank_now)))
            out.alpha_composite(place(self.leg_boot,ank_rest,ank_now,rotation(pitch)))

    def march(self,phase,rigid,place,canvas):
        out=canvas()
        self.marching_legs(out,phase,place)
        bob=.011*cos(4*pi*phase); sway=.011*sin(2*pi*phase)
        upper=rigid(self.coat,(50,72),(50+100*sway,72+100*bob),-.012*sin(2*pi*phase))
        out.alpha_composite(upper)
        return out
