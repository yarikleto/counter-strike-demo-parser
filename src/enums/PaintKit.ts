/**
 * CS:GO's weapon finishes by paint kit index, from the game's
 * `items_game.txt` (extracted by saul/demofile, MIT).
 */
export interface PaintKit {
  readonly index: number;
  readonly name: string;
  readonly displayName: string;
}

let byIndex: ReadonlyMap<number, PaintKit> | undefined;

export function paintKit(index: number): PaintKit | undefined {
  byIndex ??= new Map(
    TABLE.split("\n").map((line) => {
      const [id, name, displayName] = line.split("|") as [string, string, string];
      return [Number(id), Object.freeze({ index: Number(id), name, displayName })];
    }),
  );
  return byIndex.get(index);
}

const TABLE = `0|default|-
2|so_olive|Groundwater
3|so_red|Candy Apple
5|hy_ddpat|Forest DDPAT
6|hy_arctic|Arctic Camo
8|hy_desert|Desert Storm
9|hy_tiger|Bengal Tiger
10|hy_copperhead|Copperhead
11|hy_skulls|Skulls
12|hy_webs|Crimson Web
13|hy_splatter|Blue Streak
14|hy_ak47lam|Red Laminate
15|hy_gelpen|Gunsmoke
16|hy_v_tiger|Jungle Tiger
17|hy_ddpat_urb|Urban DDPAT
20|hy_zombie|Virus
21|hy_granite|Granite Marbleized
22|sp_spray|Contrast Spray
25|sp_leaves|Forest Leaves
26|sp_short_tape|Lichen Dashed
27|sp_tape|Bone Mask
28|an_navy|Anodized Navy
30|sp_snake|Snake Camo
32|an_silver|Silver
33|an_red|Hot Rod
34|am_urban|Metallic DDPAT
36|am_ossify|Ossified
37|aa_flames|Blaze
38|aa_fade|Fade
39|so_yellow|Bulldozer
40|so_night|Night
41|aq_copper|Copper
42|aq_blued|Blue Steel
43|aq_forced|Stained
44|aq_oiled|Case Hardened
46|so_pmc|Contractor
47|so_space_marine|Colony
48|am_dragon_glock|Dragon Tattoo
51|am_lightning_awp|Lightning Strike
59|am_zebra|Slaughter
60|am_zebra_dark|Dark Water
61|aa_vertigo|Hypnotic
62|cu_spring_nova|Bloomstick
67|am_slither_p90|Cold Blooded
70|am_carbon_fiber|Carbon Fiber
71|am_scorpion_p2000|Scorpion
72|sp_mesh_tan|Safari Mesh
73|hy_feathers_aug|Wings
74|hy_arctic_contrast|Polar Camo
75|hy_blizzard|Blizzard Marbleized
76|hy_forest_winter|Winter Forest
77|hy_forest_boreal|Boreal Forest
78|hy_forest_night|Forest Night
83|hy_ddpat_orange|Orange DDPAT
84|hy_ddpat_pink|Pink DDPAT
90|hy_mottled_sand|Mudder
92|hy_reef|Cyanospatter
93|so_caramel|Caramel
95|so_grassland|Grassland
96|so_moss|Blue Spruce
98|so_purple|Ultraviolet
99|so_sand|Sand Dune
100|so_stormfront|Storm
101|so_tornado|Tornado
102|so_whiteout|Whiteout
104|sp_leaves_grassland|Grassland Leaves
107|sp_mesh_arctic_contrast|Polar Mesh
110|sp_mesh_forest_fire|Condemned
111|sp_mesh_glacier|Glacier Mesh
116|sp_mesh_sand|Sand Mesh
119|sp_spray_desert_sage|Sage Spray
122|sp_spray_jungle|Jungle Spray
124|sp_spray_sand|Sand Spray
125|cu_xray_p250|X-Ray
135|sp_tape_dots_urban|Urban Perforated
136|sp_tape_dots_waves|Waves Perforated
141|sp_tape_orange|Orange Peel
143|sp_tape_urban|Urban Masked
147|sp_tape_short_jungle|Jungle Dashed
148|sp_tape_short_sand|Sand Dashed
149|sp_tape_short_urban|Urban Dashed
151|so_jungle|Jungle
153|so_tangerine|Demolition
154|cu_broken_path_famas|Afterimage
155|cu_bullet_rain_m4a1|Bullet Rain
156|cu_catskulls_p90|Death by Kitty
157|sp_palm|Palm
158|cu_walnut_nova|Walnut
159|aq_brass|Brass
162|sp_splash_p250|Splash
164|hy_hunter_modern|Modern Hunter
165|hy_hunter_blaze_pink|Splash Jam
166|hy_hunter_blaze_orange|Blaze Orange
167|sp_nukestripe_orange|Radiation Hazard
168|sp_nukestripe_green|Nuclear Threat
169|sp_nukestripe_maroon|Fallout Warning
170|sp_zebracam|Predator
171|sp_nukestripe_brown|Irradiated Alert
172|hy_ak47lam_bw|Black Laminate
174|hy_blam_simple|BOOM
175|sp_dapple|Scorched
176|sp_zebracam_bw|Faded Zebra
177|hy_icosahedron|Memento
178|hy_doomkitty|Doomkitty
179|sp_nukestripe_green_tec9|Nuclear Threat
180|cu_fireserpent_ak47_bravo|Fire Serpent
181|cu_favela_awp|Corticera
182|cu_dragon_p90_bravo|Emerald Dragon
183|hy_siege_bravo|Overgrowth
184|cu_favela_p2000|Corticera
185|am_scales_bravo|Golden Koi
186|sp_spray_waves_bravo|Wave Spray
187|sp_star_bravo|Zirka
188|aq_etched_mac10_bravo|Graven
189|hy_ocean_bravo|Bright Water
190|cu_season_elites_bravo|Black Limba
191|hy_seaside_bravo|Tempest
192|hy_crumple_bravo|Shattered
193|sp_skull_diagram_bravo|Bone Pile
194|sp_spitfire_famas_bravo|Spitfire
195|hy_bluepolygon_bravo|Demeter
196|an_emerald_bravo|Emerald
197|an_navy_bravo|Anodized Navy
198|sp_hazard_bravo|Hazard
199|sp_tape_dots_bravo|Dry Season
200|hy_mayan_dreams_bravo|Mayan Dreams
201|sp_palm_bravo|Palm
202|hy_ddpat_jungle_bravo|Jungle DDPAT
203|aq_steel_bravo|Rust Coat
204|hy_ali_tile_bravo|Mosaico
205|so_jungle_bravo|Jungle
206|so_tornado_bravo|Tornado
207|hy_crumple_dark_bravo|Facets
208|so_sand_bravo|Sand Dune
209|so_olive_bravo|Groundwater
210|an_gunmetal_bravo|Anodized Gunmetal
211|am_ossify_blue_p2000_bravo|Ocean Foam
212|am_crumple_bravo|Graphite
213|am_ossify_blue|Ocean Foam
214|am_crumple|Graphite
215|cu_xray_m4|X-Ray
216|an_titanium30v|Blue Titanium
217|hy_redtiger|Blood Tiger
218|hy_bluehex|Hexane
219|hy_redhex|Hive
220|am_ossify_red|Hemoglobin
221|am_electric_red|Serum
222|cu_shark|Blood in the Water
223|hy_flowers|Nightshade
224|hy_water_crest|Water Sigil
225|sp_camo_wood_blue|Ghost Camo
226|hy_ak47lam_blue|Blue Laminate
227|hy_hive|Electric Hive
228|hy_modspots|Blind Spot
229|sp_zebracam_blue|Azure Zebra
230|am_ddpatdense_silver|Steel Disruption
231|am_ddpatdense_peacock|Cobalt Disruption
232|hy_webs_darker|Crimson Web
233|sp_palm_shadow|Tropical Storm
234|sp_twigs|Ash Wood
235|hy_varicamo|VariCamo
236|hy_varicamo_night|Night Ops
237|hy_varicamo_urban|Urban Rubble
238|hy_varicamo_blue|VariCamo Blue
240|hy_varicamo_desert|CaliCamo
241|sp_mesh_slashes|Hunting Blind
242|sp_mesh_army|Army Mesh
243|sp_mesh_python|Gator Mesh
244|sp_mesh_hot_and_cold|Teardown
245|sp_spray_army|Army Recon
246|aa_fade_metallic|Amber Fade
247|aq_damascus_sg553|Damascus Steel
248|am_crystallized|Red Quartz
249|am_crystallized_blue|Cobalt Quartz
250|hy_varicamo_red|Full Stop
251|hy_snakeskin|Pit Viper
252|am_crystallized_silver|Silver Quartz
253|aa_fade_grassland|Acid Fade
254|so_orange_accents|Nitro
255|cu_m4_asimov|Asiimov
256|cu_sawedoff_octopump|The Kraken
257|cu_m4a1-s_elegant|Guardian
258|cu_p250_refined|Mehndi
259|cu_awp_cobra|Redline
260|cu_famas_pulse|Pulse
261|hy_marina_sunrise|Marina
262|am_thorny_rose_mp9|Rose Iron
263|cu_skull_nova|Rising Skull
264|cu_sandstorm|Sandstorm
265|hy_kami|Kami
266|aq_obsidian|Magma
267|am_turqoise_halftone|Cobalt Halftone
268|am_diamond_plate|Tread Plate
269|am_fuschia|The Fuschia Is Now
270|aq_etched_cz75|Victoria
271|am_p250_beaded_paint|Undertow
272|am_fluted_tec9|Titanium Bit
273|aq_engraved_deagle|Heirloom
274|am_copper_flecks|Copper Galaxy
275|hy_poly_camo|Red FragCam
276|so_panther|Panther
277|aq_usp_stainless|Stainless
278|hy_craquelure|Blue Fissure
279|cu_awp_asimov|Asiimov
280|cu_aug_chameleonaire|Chameleon
281|cu_ump_corporal|Corporal
282|cu_ak47_cobra|Redline
283|cu_p90_trigon|Trigon
284|cu_mac10_redhot|Heat
285|sp_negev_turq_terrain|Terrain
286|cu_nova_antique|Antique
287|cu_sg553_pulse|Pulse
288|an_famas_sgt|Sergeant
289|cu_tec9_sandstorm|Sandstorm
290|cu_usp_elegant|Guardian
291|cu_mag7_heaven|Heaven Guard
293|hy_nerodia|Death Rattle
294|so_green|Green Apple
295|cu_money|Franklin
296|am_crystallized_dark|Meteorite
297|so_orca|Tuxedo
298|am_army_shine|Army Sheen
299|am_oval_hex|Caged Steel
300|cu_pinstripe_ak47|Emerald Pinstripe
301|am_m4a1-s_alloy_orange|Atomic Alloy
302|cu_ak47_rubber|Vulcan
303|cu_tec9_asiimov|Isaac
304|cu_ssg08_immortal|Slashed
305|cu_aug_progressiv|Torque
306|cu_bizon_antique|Antique
307|cu_retribution|Retribution
308|hy_galil_kami|Kami
309|cu_m4a1_howling|Howl
310|cu_mac10_decay|Curse
311|cu_p90_scorpius|Desert Warfare
312|cu_scar_cyrex|Cyrex
313|cu_usp_spitfire|Orion
314|cu_xm1014_heaven_guard|Heaven Guard
315|am_nitrogen|Poison Dart
316|cu_panther_ak47|Jaguar
317|cu_bratatat_negev|Bratatat
318|cu_usp_sandpapered|Road Rash
319|hy_ssg08_marker|Detour
320|hy_snakeskin_red|Red Python
321|cu_m4a1-s_silence|Master Piece
322|so_orange_accents2|Nitro
323|aq_steel|Rust Coat
325|am_royal|Chalice
326|am_metals|Knight
327|am_chainmail|Chainmail
328|aq_handcannon|Hand Cannon
329|am_metal_inlay|Dark Age
330|hy_vines|Briar
332|hy_indigo_usp|Royal Blue
333|so_indigo_and_grey|Indigo
334|am_gyrate|Twist
335|an_royalbleed|Module
336|cu_titanstorm|Desert-Strike
337|cu_korupt|Tatter
338|cu_p2000_pulse|Pulse
339|cu_kaiman|Caiman
340|cu_well_traveled_ak47|Jet Set
341|cu_green_leather_ak47|First Class
342|cu_brown_leather_p90|Leather
343|cu_luggage_mac10|Commuter
344|cu_medieval_dragon_awp|Dragon Lore
345|cu_green_leather_sawedoff|First Class
346|cu_luggage_p2000|Coach Class
347|aq_pilot_deagle|Pilot
348|cu_leather_xm1014|Red Leather
349|cu_bizon-osiris|Osiris
350|cu_c75a-tiger|Tigris
351|cu_deagle_aureus|Conspiracy
352|aq_57_feathers|Fowl Play
353|cu_glock-liquescent|Water Elemental
354|cu_mp7-commander|Urban Hazard
355|cu_negev_titanstorm|Desert-Strike
356|cu_nova_koi|Koi
357|cu_p2000_ivory|Ivory
358|cu_bittersweet|Supernova
359|cu_p90-asiimov|Asiimov
360|cu_m4a1s_cyrex|Cyrex
361|aq_leviathan|Abyss
362|hy_lines_orange|Labyrinth
363|cu_luggage_sg553|Traveler
364|cu_luggage_usp-s|Business Class
365|hy_plaid1|Olive Plaid
366|hy_plaid2|Green Plaid
367|am_nuclear_pattern1_glock|Reactor
368|hy_nuclear_pattern2_mp9|Setting Sun
369|sp_nuclear_pattern3_negev|Nuclear Waste
370|am_nuclear_skulls1_xm1014|Bone Machine
371|am_nuclear_skulls2_famas|Styx
372|am_nuclear_skulls3_mac10|Nuclear Garden
373|hy_nuclear_skulls4_p250|Contamination
374|hy_nuclear_skulls5_tec9|Toxic
375|sp_nukestripe_orange_aug|Radiation Hazard
376|so_grey_nuclear_green_bizon|Chemical Green
377|so_grey_nuclear_orange_five_seven|Hot Shot
378|sp_nukestripe_maroon_sg553|Fallout Warning
379|cu_cerbrus_galil|Cerberus
380|cu_tribute_ak47|Wasteland Rebel
381|aq_glock_coiled|Grinder
382|am_g3sg1_murky|Murky
383|aq_m4a1s_basilisk|Basilisk
384|cu_m4a4_griffin|Griffin
385|sp_mag7_firebitten|Firestarter
386|cu_mp9_chevron|Dart
387|cu_fiveseven_urban_hazard|Urban Hazard
388|aq_p250_cartel|Cartel
389|cu_p2000_fire_elemental|Fire Elemental
390|aq_sawedoff_blackgold|Highwayman
391|cu_scar20_intervention|Cardiac
392|sp_ump45_d-visions|Delusion
393|cu_xm1014_caritas|Tranquility
394|aq_ak47_cartel|Cartel
395|am_awp_glory|Man-o'-war
396|cu_elites_urbanstorm|Urban Shock
397|aq_deagle_naga|Naga
398|cu_galil_abrasion|Chatterbox
399|cu_glock_deathtoll|Catacombs
400|cu_m4a4_ancestral|龍王 (Dragon King)
401|cu_m249_sektor|System Lock
402|am_mac10_malachite|Malachite
403|cu_mp9_deadly_poison|Deadly Poison
404|cu_p250_mandala|Muertos
405|cu_sawedoff_deva|Serenity
406|aq_scar20_leak|Grotto
407|aq_xm1014_sigla|Quicksilver
409|an_tiger_orange|Tiger Tooth
410|aq_damascus|Damascus Steel
411|aq_damascus_90|Damascus Steel
413|am_marble_fade|Marble Fade
414|aq_steel_knife|Rust Coat
415|am_ruby_marbleized|Doppler
416|am_sapphire_marbleized|Doppler
417|am_blackpearl_marbleized|Doppler
418|am_doppler_phase1|Doppler
419|am_doppler_phase2|Doppler
420|am_doppler_phase3|Doppler
421|am_doppler_phase4|Doppler
422|cu_ak47_mastery|Elite Build
423|aq_mp7_ultramodern|Armor Core
424|aq_awp_twine|Worm God
425|am_bronze_sparkle|Bronze Deco
426|aq_p250_contour|Valence
427|cu_fiveseven_banana|Monkey Business
428|cu_galil_eco|Eco
429|aq_famas_jinn|Djinn
430|cu_m4a1_hyper_beast|Hyper Beast
431|cu_mag7_redhot|Heat
432|am_negev_glory|Man-o'-war
433|cu_mac10_neonrider|Neon Rider
434|cu_sawedoff_origami|Origami
435|cu_cz75_precision|Pole Position
436|am_ump_racer|Grand Prix
437|am_aqua_flecks|Twilight Galaxy
438|cu_chronos_g3sg1|Chronos
439|hy_hades|Hades
440|hy_icarus|Icarus Fell
441|cu_labyrinth|Minotaur's Labyrinth
442|sp_labyrinth|Asterion
443|sp_labyrinth2|Pathfinder
444|sp_labyrinth3|Daedalus
445|an_red_m4a1s|Hot Rod
446|cu_medusa_awp|Medusa
447|gs_mother_of_pearl_elite|Duelist
448|aa_pandora|Pandora's Box
449|cu_poseidon|Poseidon
450|hy_zodiac1|Moon in Libra
451|hy_zodiac2|Sun in Leo
452|hy_zodiac3|Shipping Forecast
453|an_emerald|Emerald
454|so_khaki_green|Para Green
455|cu_anime_aug|Akihabara Accept
456|am_bamboo_jungle|Hydroponic
457|hy_bamboo_jungle_ink|Bamboo Print
458|hy_bamboo_jungle_black|Bamboo Shadow
459|hy_bamboo_jungle|Bamboo Forest
460|am_geometric_steps|Aqua Terrace
462|hy_geometric_steps_green|Counter Terrace
463|hy_geometric_steps_yellow|Terrace
464|hy_kimono_diamonds|Neon Kimono
465|hy_kimono_diamonds_orange|Orange Kimono
466|hy_kimono_diamonds_red|Crimson Kimono
467|sp_kimono_diamonds|Mint Kimono
468|am_seastorm|Midnight Storm
469|am_seastorm_blood|Sunset Storm 壱
470|am_seastorm_shojo|Sunset Storm 弐
471|am_kimono_sunrise|Daybreak
472|so_keycolors|Impact Drill
473|so_aqua|Seabird
474|cu_ak47_courage_alt|Aquamarine Revenge
475|cu_awp_hyper_beast|Hyper Beast
476|cu_cz75a_chastizer|Yellow Jacket
477|am_famas_dots|Neural Net
478|cu_galilar_particles|Rocket Pop
479|aq_glock18_flames_blue|Bunsen Burner
480|cu_m4a4_evil_daimyo|Evil Daimyo
481|cu_mp7_nemsis|Nemesis
482|am_mp9_nitrogen|Ruby Poison Dart
483|cu_negev_annihilator|Loudmouth
484|cu_nova_ranger|Ranger
485|aq_p2000_boom|Handgun
486|cu_p90_mastery|Elite Build
487|cu_sg553_cyrex|Cyrex
488|cu_ump45_uproar|Riot
489|cu_usp_progressiv|Torque
490|cu_ak47_winter_sport|Frontside Misty
491|cu_dualberretta_dragons|Dualing Dragons
492|cu_famas_lenta|Survivor Z
493|gs_g3sg1_flux_purple|Flux
494|gs_galil_nightwing|Stone Cold
495|gs_glock18_wrathys|Wraiths
496|gs_m249_nebula_crusader|Nebula Crusader
497|gs_m4a1s_snakebite_gold|Golden Coil
498|cu_mac10_alekhya_duo|Rangeen
499|cu_mag7_myrcene|Cobalt Core
500|cu_mp7_classified|Special Delivery
501|hy_p250_crackshot|Wingshot
502|gs_scar20_peacemaker03|Green Marine
503|cu_ssg08_technicality|Big Iron
504|cu_usp_kill_confirmed|Kill Confirmed
505|aq_xm1014_scumbria|Scumbria
506|cu_ak47_point_disarray|Point Disarray
507|am_aug_jumble|Ricochet
508|cu_bizon_noxious|Fuel Rod
509|aq_deagle_corinthian|Corinthian
510|cu_fiveseven_retrobution|Retrobution
511|cu_g3sg1_executioner|The Executioner
512|gs_m4a4_royal_squire|Royal Paladin
514|cu_negev_impact|Power Loader
515|am_p2000_imperial_red|Imperial
516|cu_p90_shapewood|Shapewood
517|gs_sawedoff_necromancer|Yorick
518|hy_scar20_jungler|Outbreak
519|gs_sg553_tiger_moth|Tiger Moth
520|cu_tec9_avalanche|Avalanche
521|aq_xm1014_hot_rod|Teclu Burner
522|aa_fade_revolver|Fade
523|aa_fade_metallic_revolver|Amber Fade
524|gs_ak47_supercharged|Fuel Injector
525|cu_awp_mastery|Elite Build
526|cu_bizon_citizen|Photic Zone
527|aq_deserteagle_kumichodragon|Kumicho Dragon
528|aq_dualberettas_cartel|Cartel
529|aq_famas_contour|Valence
530|cu_fiveseven_augmented|Triumvirate
532|gs_glock18_award|Royal Legion
533|gs_m4a4_pioneer|The Battlestar
534|am_mac10_electricity|Lapis Gator
535|gs_mag7_praetorian|Praetorian
536|sp_mp7_impire|Impire
537|cu_nova_hyperbeast|Hyper Beast
538|cu_ssg08_necropos|Necropos
539|gs_tec9_jambiya|Jambiya
540|gs_usp_voltage|Lead Conduit
541|cu_aug_swallows|Fleet Flock
542|cu_bizon_Curse|Judgement of Anubis
543|gs_cz75a_redastor|Red Astor
544|gs_dualberettas_ventilators|Ventilators
545|sp_g3sg1_militiaorange|Orange Crash
546|gs_galilar_incenerator|Firefight
547|cu_m249_spectre|Spectre
548|cu_m4a1s_soultaker|Chantico's Fire
549|am_mp9_bioleak|Bioleak
550|hy_p2000_oceani|Oceanic
551|cu_p250_asiimov|Asiimov
552|gs_sawedoff_fubar|Fubar
553|cu_sg553_atlas|Atlas
554|gs_ssg08_armacore|Ghost Crusader
555|am_tec9_redblast|Re-Entry
556|cu_ump45_primalsaber|Primal Saber
557|cu_xm1014_spectrum|Black Tie
558|cu_bayonet_lore|Lore
559|cu_flip_lore|Lore
560|cu_gut_lore|Lore
561|cu_karam_lore|Lore
562|cu_m9_bay_lore|Lore
563|cu_bayonet_stonewash|Black Laminate
564|cu_flip_stonewash|Black Laminate
565|cu_gut_stonewash|Black Laminate
566|cu_karam_stonewash|Black Laminate
567|cu_m9_bay_stonewash|Black Laminate
568|am_emerald_marbleized|Gamma Doppler
569|am_gamma_doppler_phase1|Gamma Doppler
570|am_gamma_doppler_phase2|Gamma Doppler
571|am_gamma_doppler_phase3|Gamma Doppler
572|am_gamma_doppler_phase4|Gamma Doppler
573|gs_bayonet_autotronic|Autotronic
574|gs_flip_autotronic|Autotronic
575|gs_gut_autotronic|Autotronic
576|gs_karam_autotronic|Autotronic
577|gs_m9_bay_autotronic|Autotronic
578|hy_ocean_knife|Bright Water
579|hy_ocean_knife_90|Bright Water
580|am_marked_up|Freehand
581|am_marked_up_90|Freehand
582|am_marked_up_fine|Freehand
583|gs_aug_aristocrat|Aristocrat
584|gs_awp_phobos|Phobos
585|cu_five_seven_daimyo|Violent Daimyo
586|cu_glock_wasteland_rebel|Wasteland Rebel
587|gs_m4a1_mecha_industries|Mecha Industries
588|cu_m4a4_desolate_space|Desolate Space
589|aq_mac_10_alien_camo|Carnivore
590|aq_nova_sci_fi|Exo
591|gs_p2000_imperial_dragon|Imperial Dragon
592|gs_p250_metal_panels|Iron Clad
593|gs_p90_full_throttle|Chopper
594|gs_pp_bizon_harvester|Harvester
595|cu_r8_cybersport|Reboot
596|cu_sawed_off_lime|Limelight
597|gs_scar20_bloodsport|Bloodsport
598|cu_sg553_aerial|Aerial
599|am_tec_9_sea_salt|Ice Cap
600|cu_ak47_anarchy|Neon Revolution
601|gs_aug_syd_mead|Syd Mead
602|gs_cz75_tread|Imprint
603|aq_desert_eagle_constable|Directive
604|gs_famas_rally|Roll Cage
605|aq_five_seven_scumbria|Scumbria
606|gs_g3sg1_ventilator|Ventilator
607|cu_glock18_weasel|Weasel
608|cu_mag7_tribal|Petroglyph
609|cu_mp9_narcis|Airlock
610|hy_negev_dazzle|Dazzle
611|cu_p90_grimm|Grim
612|gs_scar20_powercore|Powercore
613|cu_sg556_triarch|Triarch
614|gs_tec9_supercharged|Fuel Injector
615|cu_ump45_metritera|Briefing
616|hy_xm1014_fractal_blue|Slipstream
617|am_blackpearl_marbleized_b|Doppler
618|am_doppler_phase2_b|Doppler
619|am_sapphire_marbleized_b|Doppler
620|cu_purple_huntsman|Ultraviolet
621|so_purple_falchion|Ultraviolet
622|am_czv2_mf|Polymer
623|aq_glock_dark-fall|Ironwork
624|cu_ssg08_dragonfire_scope|Dragonfire
625|gs_dual_berettas_golden_venice|Royal Consorts
626|gs_famas_mecha|Mecha Industries
627|gs_final_pooldeadv2|Cirrus
628|gs_g3sg1_viper_yellow|Stinger
629|cu_galil_ar-camo|Black Sand
630|aa_hide-mp9|Sand Scale
631|cu_m4a1_flashback|Flashback
632|gs_m4a4_sector|Buzz Kill
633|am_mag7_malform|Sonar
634|am_nova_sand|Gila
635|gs_p2000-sport|Turf
636|gs_p90_shallow_grave|Shallow Grave
637|cu_usp_cyrex|Cyrex
638|cu_wp_sawedoff|Wasteland Princess
639|gs_ak47_bloodsport|Bloodsport
640|cu_awp_psychopath|Fever Dream
641|hy_bizon_torn_green|Jungle Slipstream
642|cu_blueprint_scar|Blueprint
643|gs_cz_snakes_purple|Xiangliu
644|gs_m4a1_decimator|Decimator
645|cu_desert_eagle_corroden|Oxide Blaze
646|cu_fiveseven_vein|Capillary
647|sp_galil_wave|Crimson Tsunami
648|sp_m249_frog_original|Emerald Poison Dart
649|sp_mp7_tribal_yellow|Akoben
650|am_p250_sputnik|Ripple
651|aa_mac10_the_last_dive|Last Dive
652|gs_ump_abyss|Scaffold
653|cu_usps_noir|Neo-Noir
654|aq_xm_leaf_fade|Seasons
655|aq_sawedoff_zander2|Zander
656|gs_ak_colony01_red|Orbit Mk01
657|cu_usps_blueprint|Blueprint
658|gs_dualberettas_cobra|Cobra Strike
659|sp_famas_macabre|Macabre
660|cu_fiveseven_hyperbeast|Hyper Beast
661|cu_galil_candychaos|Sugar Rush
662|cu_awp_hannya|Oni Taiji
663|cu_m4a1s_metritera|Briefing
664|cu_m4a4_hellfire|Hellfire
665|am_mac10_aloha|Aloha
666|am_mag7_caustic|Hard Water
667|cu_p2000_hunter|Woodsman
668|cu_p250_axiom|Red Rock
669|hy_p90_barebones_blue|Death Grip
670|cu_ssg08_deathshead|Death's Head
671|aq_tec9_chalk_pattern|Cut Out
672|aq_ump45_flameflower|Metal Flowers
673|aq_sawed-off_flower|Morris
674|cu_aug_orange_triangle|Triqua
675|gs_ak47_empress|The Empress
676|cu_bizon_all_in|High Roller
677|gs_g3sg1_cetme_redux|Hunter
678|cu_p250_cybercroc|See Ya Later
679|cu_mp9_goo|Goo
680|cu_glock_indigo|Off World
681|gs_m4a1_shatter|Leaded Glass
682|am_mac10_oceani|Oceanic
683|gs_r8_llamacannon|Llama Cannon
684|cu_tec9_cracked_opal|Cracked Opal
685|hy_scar20_jungle_slipstream|Jungle Slipstream
686|gs_sg553_phantom|Phantom
687|gs_cz75_tacticat|Tacticat
688|cu_ump45_x-ray_machine|Exposure
689|aq_xm1014_ziggy_anarchy|Ziggy
690|gs_aug_stymphalian_birds|Stymphalian
691|gs_awp_death|Mortis
692|cu_bizon_riot|Night Riot
693|gs_fiveseven_hot_rod_violet|Flame Test
694|aa_glock_18_urban_moon_fever|Moonrise
695|cu_m4a4_neo_noir|Neo-Noir
696|gs_mp7_bloodsport|Bloodsport
697|cu_mp9_black_sand|Black Sand
698|sp_negev_lionfish|Lionfish
699|gs_nova_anchorite|Wild Six
700|cu_p2000_urban_hazard|Urban Hazard
701|gs_revolver_tread|Grip
702|sp_sg533_aloha|Aloha
703|aq_mag7_swag7|SWAG-7
704|cu_ump45_white_fang|Arctic Wolf
705|cu_usp_cut|Cortex
706|cu_xm1014_oxide_blaze|Oxide Blaze
707|cu_ak_neon_rider|Neon Rider
708|hy_aug_torn_orange|Amber Slipstream
709|cu_cz75_eco|Eco
710|sp_elites_winter_raider|Shred
711|gs_deagle_aggressor|Code Red
712|gs_g3sg1_buccaneer|High Seas
713|gs_glock_thunder_dust|Warhawk
714|cu_m4a1s_nightmare|Nightmare
715|cu_mp9_vein|Capillary
716|cu_nova_toy_soldier|Toy Soldier
717|gs_p90_tread|Traction
718|am_awp_pawpaw|PAW
719|gs_powercore_mp7|Powercore
720|cu_sawedoff_devourer|Devourer
721|cu_r8_survivalist|Survivalist
722|cu_tec9_snake|Snek-9
723|cu_famas_owl_orange|Eye of Athena
724|cu_ak_island_floral|Wild Lotus
725|hy_bloom_red|Day Lily
726|sp_bloom_orange|Sunset Lily
727|am_bloom_blue|Midnight Lily
728|sp_bud_green|Teal Blossom
729|hy_bud_red|Crimson Blossom
730|sp_bud_blue|Dark Blossom
731|hy_leaf_green|Banana Leaf
732|hy_leaf_blue|Synth Leaf
733|sp_leaf_orange|Rust Leaf
734|cu_mp9_island_floral|Wild Lily
735|sp_nightstripe|Night Stripe
736|gs_awp_enamel|The Prince
737|gs_mag7_glass|Cinquedea
738|hy_murano_orange|Orange Murano
739|am_murano_violet|Violet Murano
740|hy_murano_blue|Navy Murano
741|am_ren_dark|Dark Filigree
742|am_ren_red|Red Filigree
743|hy_ren_orange|Orange Filigree
744|am_veneto_red|Baroque Red
745|hy_veneto_purple|Baroque Purple
746|am_veneto2|Baroque Orange
747|cu_dual_elites_rally|Twin Turbo
748|gs_mac10_checker|Calf Skin
749|gs_p250_checker|Vino Primo
750|cu_sg553_rally|Integrale
751|gs_ssg08_checker|Hand Brake
752|aa_fade_mp7|Fade
753|sp_tape_short_rally|Dirt Drop
754|aq_steel_inferno|Rust Coat
755|hy_splatter3|Slide
756|gs_awp_gungnir|Gungnir
757|am_jorm_green|Emerald Jörmungandr
758|am_jorm_orange|Flame Jörmungandr
759|am_jorm_blue|Astral Jörmungandr
760|am_knots_silver|Frost Borre
761|am_knots_brown|Copper Borre
762|so_rune_stone|Red Stone
763|gs_negev_thor|Mjölnir
764|gs_deagle_fennec|Fennec Fox
765|aa_desert_bloom_bright|Desert Blossom
775|hy_blueprint_white|Facility Sketch
776|hy_blueprint_aqua|Facility Negative
777|hy_blueprint_red|Facility Draft
778|hy_blueprint_bluered|Facility Dark
779|am_circuitboard_orange|Random Access
780|am_circuitboard_silver|Mainframe
781|am_circuitboard_aqua|Co-Processor
782|am_circuitboard_green|Motherboard
783|hy_ducts_yellow|Bulkhead
784|hy_ducts_green|Coolant
785|hy_ducts_grey|Mandrel
786|hy_ducts_blue|Exchanger
787|hy_nuclear_hotorange|Core Breach
788|hy_nuclear_skulls_redblue|Acheron
789|am_nuclear_skulls_green|Nuclear Garden
790|hy_nuclear_skulls_aqua|Cold Fusion
791|gs_tec9_envoy|Remote Control
792|gs_m4a1s_operator|Control Panel
793|hy_red_hex|Converter
794|sp_mesh_safetyblack|Sweeper
795|hy_mesh_safetyorange|Safety Net
796|sp_mesh_safetyred|Check Engine
797|aa_vertigo_red|Brake Light
798|so_orange_accents3|Nitro
799|aa_vertigo_blue|High Beam
800|hy_labrat_mp5|Lab Rats
801|cu_ak47_asiimov|Asiimov
802|cu_ump_arrows|Momentum
803|cu_awp_neonoir|Neo-Noir
804|gs_mp9_colony01|Modest Threat
805|gs_deagle_mecha|Mecha Industries
806|gs_g3sg1_savage|Scavenger
807|hy_galil_signal_red|Signal
808|cu_glock18_corroden|Oxide Blaze
809|gs_nova_hunter_brute|Wood Fired
810|gs_mp5_festival_drip|Phosphor
811|gs_m4a4_chopper_ghost|Magnesium
812|gs_mac10_exo_pipes|Pipe Down
813|aa_p250_gravediggers|Nevermore
814|cu_sawedoff_black_sand|Black Sand
815|gs_sg553_over_heated|Danger Close
816|gs_tec9_fubar|Fubar
817|cu_usp_flashback|Flashback
818|am_ddpat_purple|Purple DDPAT
819|gs_awp_hydra|Desert Hydra
820|am_mirage_flowers_metalic|Music Box
821|am_moro_textile_bright|Elegant Vines
822|am_navy_shine|Navy Sheen
823|gs_aug_sand_storm|Sand Storm
824|sp_dry_wood|Drift Wood
825|sp_desert_skulls_dawn|Drought
826|sp_mirage_flowers_tan|Sienna Damask
827|sp_moro_carving_burnt|Humidor
828|sp_moro_textile_green_vine|Verdant Growth
829|hy_lizard_skin|Anolis
835|sp_famas_ghost_insects|Crypsis
836|cu_ak47_aztec|Uncharted
837|cu_five_seven_angry|Angry Mob
838|cu_awp_viper|Atheris
839|cu_tec9_bamboo|Bamboozle
840|gs_mac10_fish_bait|Whitefish
841|gs_deagle_exo|Light Rail
842|sp_galil_akoben|Akoben
843|cu_revolver_oppressor|Skull Crusher
844|gs_m4a4_emperor|The Emperor
845|cu_aug_momentum|Momentum
846|gs_mp5sd_astromatic|Gauss
847|cu_mp7_racketeer|Mischief
848|aq_p250_verdigris|Verdigris
849|cu_p90_offworld|Off World
850|cu_xm1014_incinerator|Incinegator
851|aa_ump45_moonrise_sunset|Moonrise
852|am_doppler_phase1_widow|Doppler
853|am_doppler_phase2_widow|Doppler
854|am_doppler_phase3_widow|Doppler
855|am_doppler_phase4_widow|Doppler
856|am_marble_fade_widow|Marble Fade
857|aq_damascus_prisma|Damascus Steel
858|aq_damascus_widow|Damascus Steel
859|am_crystallized_green|Emerald Quartz
860|hy_gelpen_dark|Pyre
861|sp_asgard_wall|Barricade
862|am_crystallized_dark_green|Moss Quartz
863|sp_knots_blue|Night Borre
864|so_red_sg553|Candy Apple
865|hy_canals_tile|Stone Mosaico
866|sp_spray_water|Canal Spray
867|am_stained_glass|Stained Glass
868|hy_flowers_stmarc|Sea Calico
869|sp_palm_sunset|Sundown
870|sp_palm_green|Jungle Thicket
871|sp_twigs_beach|Surfwood
872|hy_bamboo_stmarc|Bamboo Garden
873|so_aqua_stmarc|Seabird
879|aa_fade_ump|Fade
880|hy_desert_bloom|Parched
884|cu_bizon_road_warrior|Embargo
885|gs_ak47_nibbler|Rat Rod
886|cu_aug_whitefang|Arctic Wolf
887|cu_awp_virus|Containment Breach
888|gs_mp5_etch|Acid Wash
889|gs_tec9_decimator|Decimator
890|cu_nova_featherswing|Plume
891|cu_g3sg1_blacksand|Black Sand
892|gs_r8_memento|Memento
893|cu_mp7_replica|Neon Ply
894|cu_p2000_obsidian|Obsidian
895|gs_dual_elites_rose|Balance
896|sp_scar20_striker_dust|Torn
897|cu_sg553_reactor|Colony IV
898|gs_mac10_stalker|Stalker
899|cu_ssg08_tickler|Bloodshot
900|gs_m249_warbird_veteran|Warbird
902|aq_m249_aztec|Aztec
903|gs_dual_elites_classic|Elite 1.6
904|cu_famas_nuke_tension|Decommissioned
905|cu_tec9_flash|Flash Out
906|cu_fiveseven_gsg9|Buddy
907|gs_p250_inferno|Inferno
908|gs_mac10_dust_crate|Classic Crate
909|gs_mag7_popdog|Popdog
910|cu_mp9_hydra|Hydra
911|cu_p90_nostalgia|Nostalgia
913|am_aug_death_by_doggy|Death by Puppy
914|cu_scar_assault|Assault
915|gs_mp5_fbi|Agent
916|cu_ump_bomb|Plastique
917|cu_awp_wildfire|Wildfire
918|cu_glock_hero|Sacrifice
919|gs_famas_legacy_gold|Commemoration
920|hy_veneto_tan|Boroque Sand
921|gs_ak47_gold_arabesque|Gold Arabesque
922|am_lizard_red|Orange Anolis
923|gs_mp5_neon_flektarn|Oxide Oasis
924|hy_brush_camo_tan|Desert Brush
925|hy_ddpat_desert|Desert DDPAT
926|hy_ddpat_urban_red|Red DDPAT
927|hy_dry_wood|Spalted Wood
928|hy_desert_multicam|Black & Tan
929|hy_torn_camo_paints|Quick Sand
930|sp_moro_carving_lightblue|New Roots
931|sp_moro_carving_yellow|Old Roots
932|sp_moro_textile_purple_yellow|Withered Vine
933|sp_palm_night|Midnight Palm
934|sp_desert_skulls|Bleached
935|sp_zebracam_red|Prey
941|cu_ak-47_phantom_disruptor|Phantom Disruptor
942|gs_aug_thunderstorm|Tom Cat
943|cu_awp_vein|Capillary
944|cu_cz75_cerakote|Distressed
945|cu_deagle_replica|Blue Ply
946|cu_m4a1s_csgo2048|Player Two
947|cu_mac10_nacre|Disco Tech
948|gs_mag7_justice|Justice
949|cu_mp5_desert_strike|Desert Strike
950|cu_negev_prototype|Prototype
951|aq_p2000_acid_clover|Acid Etched
952|gs_r8_leviathan|Bone Forged
953|cu_sawedoff_apocalypto|Apocalypto
954|gs_scar20_enforcer|Enforcer
955|cu_sg553_darkwing|Darkwing
956|cu_ssg08_fever_dream|Fever Dream
957|cu_glock18_warmaiden|Bullet Queen
958|cu_negev_ultralight|Ultralight
959|cu_ak47_anubis|Legion of Anubis
960|aq_p2000_lost_world|Gnarled
961|cu_mag7_monster_call|Monster Call
962|cu_deag_printstream|Printstream
963|cu_glock_eyecontact|Vogue
964|gs_tec9_guerilla|Brother
965|cu_mac10_isoonna|Allure
966|gs_sg553_rusty|Ol' Rusty
967|cu_ssg08_mainframe|Mainframe 001
968|cu_p250_cassette|Cassette
969|gs_p90_container|Freight
970|cu_xm1014_amulet_blue|Entombed
971|cu_m4a4_queenfairy|Tooth Fairy
972|gs_galil_phoenix|Connexion
973|gs_bizon_hellraider|Runic
974|gs_mp5sd_wasteland_legacy|Kitbash
975|gs_awp_exoskeleton|Exoskeleton
976|gs_cz75_vendetta|Vendetta
977|hy_p90_dino_rampage|Cocoa Rampage
978|gs_dual_elites_dezastre|Dezastre
979|cu_five_seven_diary|Fairy Tale
980|gs_g3sg1_disrupt|Digital Mesh
981|gs_galil_vandal|Vandal
982|cu_p250_infect|Contaminant
983|cu_m249_deep_relief|Deep Relief
984|cu_m4a1s_printstream|Printstream
985|cu_m4a4_cyberpunk|Cyber Security
986|gs_mp5_conditionzero|Condition Zero
987|cu_nova_polymer|Clear Polymer
988|cu_glock_noir|Neo-Noir
989|cu_ssg08_chromatic|Parallax
990|gs_ump_gold_bismuth|Gold Bismuth
991|cu_usp_krokos|Monster Mashup
992|am_numbers_bronze|The Bronze
993|cu_csgo_camo|Global Offensive
994|am_authority_brown|Charter
995|am_intelligence_grey|Surveillance
996|am_intelligence_orange|Threat Detected
997|am_numbers_red_blue|Dispatch
998|hy_numbers_green|Switch Board
999|am_numbers_magenta|Prime Conspiracy
1000|cu_jaguar_p90|Run and Hide
1001|cu_m4a1_snake|Welcome to the Jungle
1002|aa_fade_red_blue|Berries And Cherries
1003|cu_ump_crime_scene|Crime Scene
1004|cu_ak_xray|X-Ray
1005|am_heist_plans_green|Heist
1006|am_heist_plans_purple|Night Heist
1007|am_heist_plans_yellow|Vault Heist
1008|hy_houndstooth_brown|Houndstooth
1009|gs_mac10_snake|Hot Snakes
1010|hy_phoenix_tags_lilac|Phoenix Chalk
1011|am_phoenix_tags_blue|Phoenix Marker
1012|hy_phoenix_tags_red|Phoenix Stencil
1013|sp_phoenix_tags_purple|Phoenix Blacklight
1014|hy_tigers_tan|Clay Ambush
1015|am_tigers_brown|Tiger Pit
1016|cu_money_glock|Franklin
1017|am_m4a1s_bluesmoke|Blue Phosphor
1018|cu_ak_jaguar|Panthera onca
1019|am_black_panther|Panther Camo
1020|aa_ancient_brown|Ancient Earth
1021|am_ancient_warm|Ancient Lore
1022|aa_ruins_green|Lush Ruins
1023|hy_drywood_green|Tall Grass
1024|hy_ancient_tiles_peach|Blast From the Past
1025|am_gold_brick|Gold Brick
1026|aa_awp_fade|Fade
1027|am_intelligence_magenta|Target Acquired
1028|hy_authority_purple|Magna Carta
1029|am_tigers_blue|Silk Tiger
1030|hy_p250_tiger|Bengal Tiger
1031|sp_ancient_bright|Ancient Visions
1032|hy_ruins_red|Dusk Ruins
1033|am_jade|Carved Jade
1034|am_ancient_wine|Ancient Ritual
1035|gs_ak47_professional|Slate
1036|cu_cz75_whirlwind|Circaetus
1037|cu_mp9_food_chain|Food Chain
1038|cu_galil_chroma_pink|Chromatic Aberration
1039|gs_glock_polymer|Clear Polymer
1040|gs_usps_hangedman|The Traitor
1041|cu_m4a4_love|In Living Color
1042|gs_m249_combine|O.S.I.P.R.
1043|cu_negev_devtexture|dev_texture
1044|gs_p250_cybershell|Cyber Shell
1045|cu_mac10_portable|Button Masher
1046|aq_xm1014_punk|XOXO
1047|gs_r8_rustking|Junk Yard
1048|gs_sg553_deathmetal|Heavy Metal
1049|am_ump45_electrowave|Oscillator
1050|cu_deag_trigger_discipline|Trigger Discipline
1051|sp_nova_wind_dispersal|Windblown
1052|cu_ssg08_scorpion|Death Strike
1053|am_nuclear_pattern4_famas|Meltdown
1055|aa_spacerace_orange|Space Race
1056|sp_spacerace_blue|Sputnik
1058|hy_technowar_rwb|POP AWP
1059|sp_technowar_red|Fizzy POP
1060|hy_trainarchitect_green|Spring Twilly
1061|hy_trainarchitect|Autumn Twilly
1063|gs_m4a4_coalition|The Coalition
1064|gs_train_cz75|Syndicate
1065|so_whiteout_riptide|Whiteout
1066|aa_wiring_yellow|Faulty Wiring
1067|cu_mac10_propaganda|Propaganda
1070|hy_ak47lam_green|Green Laminate
1071|sp_galil_caution|CAUTION!
1072|hy_geometric_steps_pearl|Prism Terrace
1073|gs_m4a1_vertigo|Imminent Danger
1074|hy_vertigogeo|Schematic
1075|hy_vertigospray_blue|Strats
1076|hy_vertigoillusion|Framework
1077|hy_vertigoillusion_yellow|Interlock
1078|sp_tire_tread_blue|Blue Tire
1079|sp_tire_tread_red|Red Tire
1080|hy_vertigospray|Infrastructure
1081|aa_vertigogeo_neon|Digital Architect
1082|cu_vertigo_fiveseven|Fall Hazard
1083|aa_wiring|Breaker Box
1084|cu_sg553_caution|Hazard Pay
1085|aa_engine_performance|Mechanism
1086|sp_engine_dirty|Oil Change
1087|gs_ak47_abstract|Leet Museo
1088|gs_aug_plague|Plague
1089|gs_mag7_bismuth|BI83 Spectrum
1090|cu_deagle_kitch|Ocean Drive
1091|gs_dual_berettas_tread|Tread
1092|cu_famas_spectron|ZX Spectron
1093|gs_five_seven_efusion|Boost Protocol
1094|aa_mp9_fuji_pink|Mount Fuji
1095|cu_g3sg1_tacticalmap|Keeping Tabs
1096|cu_mp7_khaki|Guerrilla
1097|gs_m4_flowers|Spider Lily
1098|cu_mac10_toybox|Toybox
1099|gs_bizon_flasher|Lumen
1100|cu_glock_snackattack|Snack Attack
1101|cu_ssg_overtake|Turbo Peek
1102|cu_usp_black_lotus|Black Lotus
1103|gs_xm1014_watchdog|Watchdog
1104|cu_bowie_lore|Lore
1105|cu_butterfly_lore|Lore
1106|cu_falchion_lore|Lore
1107|cu_huntsman_lore|Lore
1108|cu_push_lore|Lore
1109|gs_bowie_black_laminate|Black Laminate
1110|gs_butterfly_black_laminate|Black Laminate
1111|gs_falchion_black_laminate|Black Laminate
1112|gs_huntsman_black_laminate|Black Laminate
1113|gs_push_black_laminate|Black Laminate
1114|gs_bowie_autotronic|Autotronic
1115|gs_butterfly_autotronic|Autotronic
1116|gs_falchion_autotronic|Autotronic
1117|gs_huntsman_autotronic|Autotronic
1118|gs_push_autotronic|Autotronic
1119|am_emerald_marbleized_glock|Gamma Doppler
1120|am_gamma_doppler_phase1_glock|Gamma Doppler
1121|am_gamma_doppler_phase2_glock|Gamma Doppler
1122|am_gamma_doppler_phase3_glock|Gamma Doppler
1123|am_gamma_doppler_phase4_glock|Gamma Doppler
1125|cu_bizon_spacecat|Space Cat
1126|cu_elites_beware|Melondrama
1127|gs_famas_rapid_eyes|Rapid Eye Movement
1128|cu_fiveseven_alpha_omega|Scrawl
1129|cu_g3sg1_glade|Dream Glade
1130|gs_m4a1s_insomnia|Night Terror
1131|cu_mac10_pixie|Ensnared
1132|cu_mag7_predictor|Foresight
1133|cu_mp7_fear|Abyssal Apparition
1134|gs_mp9_starlight|Starlight Protector
1135|am_xm_zombie_offensive|Zombie Offensive
1136|cu_usp_to_hell|Ticket to Hell
1137|gs_mp5_kid_necronomicon|Necro Jr.
1138|cu_p2k_flying_dream|Lifted Spirits
1139|sp_scar_chickenfight|Poultrygeist
1140|cu_sawedoff_ouija|Spirit Board
1141|cu_ak47_nightwish|Nightwish
1142|cu_usp_printstream|Printstream
1143|cu_ak47_cogthings|Ice Coaled
1144|cu_awp_chroma_pink|Chromatic Aberration
1145|gs_revolver_purple_elite|Crazy 8
1146|gs_famas_corp_meow|Meow 36
1147|cu_galil_destroyer|Destroyer
1148|cu_m249_downvote|Downtown
1149|cu_m4a4_elite_tactical|Poly Mag
1150|cu_mac10_monkeyflage|Monkeyflage
1151|cu_sg553_cyber_dragon|Dragon Tech
1152|cu_negev_clear_sky|Drop Me
1153|gs_p250_visions|Visions
1154|gs_p90_tangled|Vent Rush
1155|cu_sawedoff_kisslove|Kiss♥Love
1156|cu_dual_elites_evil_flora|Flora Carnivora
1157|gs_ump_roadblock|Roadblock
1158|gs_glock_elite_camo|Winterized
10006|bloodhound_black_silver|Charred
10007|bloodhound_snakeskin_brass|Snakebite
10008|bloodhound_metallic|Bronzed
10009|handwrap_leathery|Leather
10010|handwrap_camo_grey|Spruce DDPAT
10013|slick_black|Lunar Weave
10015|slick_military|Convoy
10016|slick_red|Crimson Weave
10018|sporty_light_blue|Superconductor
10019|sporty_military|Arid
10021|handwrap_red_slaughter|Slaughter
10024|motorcycle_basic_black|Eclipse
10026|motorcycle_mint_triangle|Spearmint
10027|motorcycle_mono_boom|Boom!
10028|motorcycle_triangle_blue|Cool Mint
10030|specialist_ddpat_green_camo|Forest DDPAT
10033|specialist_kimono_diamonds_red|Crimson Kimono
10034|specialist_emerald_web|Emerald Web
10035|specialist_orange_white|Foundation
10036|handwrap_fabric_orange_camo|Badlands
10037|sporty_purple|Pandora's Box
10038|sporty_green|Hedge Maze
10039|bloodhound_guerrilla|Guerrilla
10040|slick_snakeskin_yellow|Diamondback
10041|slick_snakeskin_white|King Snake
10042|slick_plaid_purple|Imperial Plaid
10043|slick_stitched_black_orange|Overtake
10044|slick_stitched_green_grey|Racing Green
10045|sporty_poison_frog_blue_white|Amphibious
10046|sporty_poison_frog_red_green|Bronze Morph
10047|sporty_black_webbing_yellow|Omega
10048|sporty_blue_pink|Vice
10049|motorcycle_choco_boom|POW!
10050|motorcycle_basic_green_orange|Turtle
10051|motorcycle_yellow_camo|Transport
10052|motorcycle_trigrid_blue|Polygon
10053|handwrap_leathery_fabric_blue_skulls|Cobalt Skulls
10054|handwrap_leathery_fabric_geometric_blue|Overprint
10055|handwrap_leathery_ducttape|Duct Tape
10056|handwrap_leathery_fabric_green_camo|Arboreal
10057|bloodhound_hydra_black_green|Emerald
10058|bloodhound_hydra_green_leather_mesh_brass|Mangrove
10059|bloodhound_hydra_snakeskin_brass|Rattler
10060|bloodhound_hydra_case_hardened|Case Hardened
10061|specialist_webs_red|Crimson Web
10062|specialist_forest_brown|Buckshot
10063|specialist_fade|Fade
10064|specialist_winterhex|Mogul
10065|specialist_marble_fade|Marble Fade
10066|specialist_ricksaw_camo|Lt. Commander
10067|specialist_tiger_orange|Tiger Strike
10068|specialist_fbi|Field Agent
10069|slick_rezan|Rezan the Red
10070|slick_jaguar_white|Snow Leopard
10071|slick_jaguar_yellow|Queen Jaguar
10072|slick_stitched_black_white|Black Tie
10073|sporty_slingshot|Slingshot
10074|sporty_hunter|Big Game
10075|sporty_houndstooth_red|Scarlet Shamagh
10076|sporty_jaguar|Nocts
10077|motorcycle_checker_flag_blue_green|Finish Line
10078|motorcycle_smoke|Smoke Out
10079|motorcycle_carbonfiber_red|Blood Pressure
10080|motorcycle_commando_ksk|3rd Commando Company
10081|handwrap_fabric_houndstooth_orange|Desert Shamagh
10082|handwrap_leathery_fabric_giraffe|Giraffe
10083|handwrap_leathery_snakeskin_orange|Constrictor
10084|handwrap_leathery_caution|CAUTION!
10085|operation10_metalic_green|Jade
10086|operation10_poison_frog_black_yellow|Yellow-banded
10087|operation10_floral|Needle Point
10088|operation10_snakeskin_black|Unhinged`;
