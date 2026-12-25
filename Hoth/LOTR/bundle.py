from pathlib import Path
import base64, json, re

root = Path(__file__).resolve().parent
g = root / 'game'
assets = {
    p.name: 'data:image/' + ('jpeg' if p.suffix == '.jpg' else p.suffix[1:]) + ';base64,' + base64.b64encode(p.read_bytes()).decode()
    for p in sorted(g.iterdir())
    if p.suffix in ['.png', '.jpg', '.webp']
}
audio_assets = {
    p.name: 'data:audio/' + ('mpeg' if p.suffix == '.mp3' else 'mp4') + ';base64,' + base64.b64encode(p.read_bytes()).decode()
    for p in sorted(g.iterdir())
    if p.suffix in ['.mp3', '.m4a', '.wav']
}
required_audio = {'troll_select.mp3', 'troll_wide.mp3'}
missing_audio = required_audio - audio_assets.keys()
assert not missing_audio, f'Missing audio: {sorted(missing_audio)}'
required = {'ground_macro.webp', 'ground_mini.webp', 'mt_mindolluin.webp', 'ground_props.webp', 'ground_craters.webp', 'white_tree.png', 'eagle.png', 'wagon.png', 'motion_wagon.webp', 'mordor_wagon.png', 'motion_mordor_wagon.webp', 'corsair.png', 'iron-ingot.png', 'barge_hull.png', 'barge_bridge_deck.png', 'barge_bridge_outer.png', 'barge_horn_front.png', 'osg_dome.png', 'osg_bridge.png', 'osg_tower.png', 'osg_arch.png', 'mt_base.webp', 'mt_prow.webp', 'mt_walls.webp', 'mt_archways.webp', 'mt_stone_white.jpg', 'mt_stone_black.jpg', 'mt_pave.jpg', 'gate_bastion.png', 'gate_returns.png', 'gate_open.png', 'gate_door_l.png', 'gate_door_r.png', 'wt_wall_black.png', 'wt_wall_white.png', 'boulder_sheet.png', 'chasm_front_rim.png', '45_open.png', '45_w.png', '45_w_open.png', '45_nw.png', '45_nw_open.png', '45_n.png', '45_n_open.png'}
required.update(f'{i}.png' for i in range(47))
required.update({'sauron_lift.webp', 'sauron_strike.webp', 'sauron_follow.webp', 'sauron_start.webp', 'sauron_stop.webp', 'balrog_whip.webp', 'balrog_whip_flames.webp', 'balrog_whip_burst.webp', 'catapult_fire.webp', 'mumakil_charge.webp', '35_fly.png', 'motion_35_fly.webp', 'guard_17.webp', 'guard_23.webp', 'ground_materials.webp', 'ground_coverage.png'})
required.update(f'motion_{k}.webp' for k in (*range(16, 37), 39, 41, 42, 43, 44, 45, '45_w', '45_nw', '45_n', 46, 'eagle'))
required.update({'21_e.webp', '21_ne.webp', '21_n.webp', '21_s.webp', '27_w.webp', '27_nw.webp', '27_n.webp', '27_s.webp', 'osg_bridge_span.webp', 'homestead_1.webp', 'homestead_2.webp', 'homestead_3.webp', 'homestead_4.webp', '26_v1.webp', '26_v2.webp', 'troll_walk_1.webp', 'troll_walk_2.webp', 'troll_swing_0.webp', 'troll_swing_1.webp', 'troll_swing_2.webp', 'harad_drummer.webp', '29_w.webp', '29_nw.webp', '29_n.webp', '29_s.webp', 'grond_ram.webp', 'grond_ram_w.webp', 'orc_fellbeast.png', 'motion_orc_fellbeast.webp', 'crow.png', 'motion_crow.webp', '35_grounded.png', '35_grounded_headless.png', 'motion_35_grounded.webp', 'motion_35_grounded_headless.webp', 'fellbeast_head.png', 'eowyn_foot.png', 'morgul_ring.webp', 'morgul_plumes.webp', 'trench_1.webp', 'trench_2.webp'})
missing = required - assets.keys()
assert not missing, f'Missing sprites: {sorted(missing)}'

html = (g / 'index.html').read_text()
html = re.sub(
    r'<script src="([^"]+)"></script>',
    lambda m: '<script>\n' + (g / m[1]).read_text() + '\n</script>',
    html
)
html = html.replace('<script>', '<script>const embeddedArt=' + json.dumps(assets) + ';const embeddedAudio=' + json.dumps(audio_assets) + ';</script><script>', 1)
out = root / 'Battle of Minas Tirith.html'
out.write_text(html)
print(f'Bundled {out.name} ({len(html) // 1024} KB, {len(assets)} embedded assets, {len(audio_assets)} audio samples)')
