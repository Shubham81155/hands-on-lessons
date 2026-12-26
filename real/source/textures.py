"""Shrinks the downloaded surfaces and copies the skies: colour, normal, and AO + roughness + metal in one picture."""
import sys, os, shutil; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh()
for name, out, size in [('brick_wall_006', 'brick', 1024), ('snow_02', 'snow', 512), ('wood_floor_worn', 'boards', 1024), ('oak_wood_planks', 'oak', 1024), ('white_plaster_02', 'plaster', 512), ('concrete_floor_worn_001', 'concrete', 1024), ('long_white_tiles', 'tiles', 1024), ('herringbone_parquet', 'parquet', 1024), ('asphalt_track', 'asphalt', 1024), ('sand_01', 'sand', 1024), ('aerial_grass_rock', 'grass', 1024)]:
    for f, k, q in (('Diffuse', '', 80), ('nor_gl', '-n', 82), ('arm', '-arm', 72)):
        if out in ('snow', 'plaster') and k != '-n': continue                                              # only their bumps are used
        i = bpy.data.images.load(os.path.join(DL, name, f + '.jpg'))
        if k: i.colorspace_settings.name = 'Non-Color'
        save(i, out + k + '.jpg', q, size)
for n, out in [('christmas_photo_studio_07', 'studio'), ('hangar_interior', 'hangar'), ('horn-koppe_snow', 'snowfield'), ('rogland_clear_night', 'night'), ('goegap', 'desert'), ('zwartkops_straight_afternoon', 'day'), ('klippad_sunrise_1', 'dusk')]: shutil.copyfile(os.path.join(DL, n, n + '.hdr'), os.path.join(OUT, out + '.hdr'))
