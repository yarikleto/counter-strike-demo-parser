/**
 * Class and display names of CS:GO's items by item definition index, from the
 * game's `items_game.txt` (extracted by saul/demofile, MIT).
 */
export interface ItemInfo {
  readonly itemDefIndex: number;
  readonly className: string;
  readonly displayName: string;
}

const ITEMS: readonly (readonly [number, string, string])[] = [
  [1, "weapon_deagle", "Desert Eagle"],
  [2, "weapon_elite", "Dual Berettas"],
  [3, "weapon_fiveseven", "Five-SeveN"],
  [4, "weapon_glock", "Glock-18"],
  [7, "weapon_ak47", "AK-47"],
  [8, "weapon_aug", "AUG"],
  [9, "weapon_awp", "AWP"],
  [10, "weapon_famas", "FAMAS"],
  [11, "weapon_g3sg1", "G3SG1"],
  [13, "weapon_galilar", "Galil AR"],
  [14, "weapon_m249", "M249"],
  [16, "weapon_m4a1", "M4A4"],
  [17, "weapon_mac10", "MAC-10"],
  [19, "weapon_p90", "P90"],
  [20, "weapon_zone_repulsor", "Repulsor Device"],
  [23, "weapon_mp5sd", "MP5-SD"],
  [24, "weapon_ump45", "UMP-45"],
  [25, "weapon_xm1014", "XM1014"],
  [26, "weapon_bizon", "PP-Bizon"],
  [27, "weapon_mag7", "MAG-7"],
  [28, "weapon_negev", "Negev"],
  [29, "weapon_sawedoff", "Sawed-Off"],
  [30, "weapon_tec9", "Tec-9"],
  [31, "weapon_taser", "Zeus x27"],
  [32, "weapon_hkp2000", "P2000"],
  [33, "weapon_mp7", "MP7"],
  [34, "weapon_mp9", "MP9"],
  [35, "weapon_nova", "Nova"],
  [36, "weapon_p250", "P250"],
  [37, "weapon_shield", "Riot Shield"],
  [38, "weapon_scar20", "SCAR-20"],
  [39, "weapon_sg556", "SG 553"],
  [40, "weapon_ssg08", "SSG 08"],
  [41, "weapon_knifegg", "Knife"],
  [42, "weapon_knife", "Knife"],
  [43, "weapon_flashbang", "Flashbang"],
  [44, "weapon_hegrenade", "High Explosive Grenade"],
  [45, "weapon_smokegrenade", "Smoke Grenade"],
  [46, "weapon_molotov", "Molotov"],
  [47, "weapon_decoy", "Decoy Grenade"],
  [48, "weapon_incgrenade", "Incendiary Grenade"],
  [49, "weapon_c4", "C4 Explosive"],
  [57, "weapon_healthshot", "Medi-Shot"],
  [59, "weapon_knife_t", "Knife"],
  [60, "weapon_m4a1_silencer", "M4A1-S"],
  [61, "weapon_usp_silencer", "USP-S"],
  [63, "weapon_cz75a", "CZ75-Auto"],
  [64, "weapon_revolver", "R8 Revolver"],
  [68, "weapon_tagrenade", "Tactical Awareness Grenade"],
  [69, "weapon_fists", "Bare Hands"],
  [70, "weapon_breachcharge", "Breach Charge"],
  [72, "weapon_tablet", "Tablet"],
  [75, "weapon_axe", "Axe"],
  [76, "weapon_hammer", "Hammer"],
  [78, "weapon_spanner", "Wrench"],
  [80, "weapon_knife_ghost", "Knife"],
  [81, "weapon_firebomb", "Fire Bomb"],
  [82, "weapon_diversion", "Diversion Device"],
  [83, "weapon_frag_grenade", "Frag Grenade"],
  [84, "weapon_snowball", "Snowball"],
  [85, "weapon_bumpmine", "Bump Mine"],
  [500, "weapon_bayonet", "Bayonet"],
  [503, "weapon_knife_css", "Classic Knife"],
  [505, "weapon_knife_flip", "Flip Knife"],
  [506, "weapon_knife_gut", "Gut Knife"],
  [507, "weapon_knife_karambit", "Karambit"],
  [508, "weapon_knife_m9_bayonet", "M9 Bayonet"],
  [509, "weapon_knife_tactical", "Huntsman Knife"],
  [512, "weapon_knife_falchion", "Falchion Knife"],
  [514, "weapon_knife_survival_bowie", "Bowie Knife"],
  [515, "weapon_knife_butterfly", "Butterfly Knife"],
  [516, "weapon_knife_push", "Shadow Daggers"],
  [517, "weapon_knife_cord", "Paracord Knife"],
  [518, "weapon_knife_canis", "Survival Knife"],
  [519, "weapon_knife_ursus", "Ursus Knife"],
  [520, "weapon_knife_gypsy_jackknife", "Navaja Knife"],
  [521, "weapon_knife_outdoor", "Nomad Knife"],
  [522, "weapon_knife_stiletto", "Stiletto Knife"],
  [523, "weapon_knife_widowmaker", "Talon Knife"],
  [525, "weapon_knife_skeleton", "Skeleton Knife"],
];

let byIndex: ReadonlyMap<number, ItemInfo> | undefined;

export function itemInfo(itemDefIndex: number): ItemInfo | undefined {
  byIndex ??= new Map(
    ITEMS.map(([index, className, displayName]) => [
      index,
      Object.freeze({ itemDefIndex: index, className, displayName }),
    ]),
  );
  return byIndex.get(itemDefIndex);
}
