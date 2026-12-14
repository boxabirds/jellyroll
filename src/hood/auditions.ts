/**
 * The sound audition (experiments/sound-audition, kept out of the repository): each moment of the game that needed a sound, the note
 * written while listening, and the free recordings tried for it, by file name (see src/audio/samples/CREDITS.md for the packs).
 */
export interface Audition { title: string; note: string; files: readonly string[] }

export const AUDITIONS: readonly Audition[] = [
  {
    title: "Merge: jelly mushroom (meadow)",
    note: "A wet pop. Squish-pop and bubbles are the closest matches.",
    files: [
      "oga-squish-squishpop.mp3",
      "oga-pops-pop1.ogg",
      "oga-pops-pop2.ogg",
      "oga-pops-pop3.ogg",
      "oga-water-slime-bubble_01.ogg",
      "oga-water-slime-bubble_02.ogg",
      "oga-water-slime-bubble_03.ogg",
      "oga-water-slime-slime_01.ogg",
      "oga-water-slime-slime_05.ogg",
      "oga-squish-squish_01.mp3"
    ]
  },
  {
    title: "Merge: snowball (ice)",
    note: "Packed snow. Kenney's snow footsteps are the only snow recordings in these packs.",
    files: [
      "kenney-impact-footstep_snow_000.ogg",
      "kenney-impact-footstep_snow_001.ogg",
      "kenney-impact-footstep_snow_002.ogg",
      "kenney-impact-footstep_snow_003.ogg",
      "kenney-impact-footstep_snow_004.ogg"
    ]
  },
  {
    title: "Merge: cactus (dunes)",
    note: "GAP: no boing or spring in these packs. These are plucks and wooden thuds, not a spring.",
    files: [
      "kenney-interface-pluck_001.ogg",
      "kenney-interface-pluck_002.ogg",
      "kenney-impact-impactWood_light_001.ogg",
      "kenney-impact-impactPlank_medium_001.ogg",
      "kenney-interface-tick_002.ogg",
      "kenney-interface-drop_002.ogg"
    ]
  },
  {
    title: "Merge: crystal (scree)",
    note: "Glass. Kenney has real glass impacts and a few interface chimes.",
    files: [
      "kenney-impact-impactGlass_light_000.ogg",
      "kenney-impact-impactGlass_light_002.ogg",
      "kenney-impact-impactGlass_medium_000.ogg",
      "kenney-impact-impactGlass_medium_001.ogg",
      "kenney-interface-glass_001.ogg",
      "kenney-interface-glass_003.ogg",
      "kenney-interface-glass_005.ogg",
      "kenney-interface-bong_001.ogg"
    ]
  },
  {
    title: "Merge: ember (lava)",
    note: "GAP: no fire or hiss in these packs. Bubbling and splashes stand in for a lava pop.",
    files: [
      "oga-water-slime-bubble_01.ogg",
      "oga-water-slime-bubble_03.ogg",
      "oga-water-slime-splash_03.ogg",
      "oga-water-slime-splash_08.ogg",
      "oga-water-slime-slime_10.ogg",
      "oga-mud-mud_05.ogg"
    ]
  },
  {
    title: "Jump",
    note: "A stretchy, wet lift-off.",
    files: [
      "oga-water-slime-slime_06.ogg",
      "oga-water-slime-slime_09.ogg",
      "oga-water-slime-slime_12.ogg",
      "oga-squish-squish_03.mp3",
      "oga-squish-squish_05.mp3",
      "kenney-interface-drop_001.ogg"
    ]
  },
  {
    title: "Landing, soft",
    note: "A gentle wet thud.",
    files: [
      "kenney-impact-impactSoft_medium_000.ogg",
      "kenney-impact-impactSoft_medium_001.ogg",
      "oga-mud-mud_01.ogg",
      "oga-mud-mud_02.ogg",
      "oga-squish-squish_04.mp3"
    ]
  },
  {
    title: "Landing, hard",
    note: "A heavy splat.",
    files: [
      "kenney-impact-impactSoft_heavy_000.ogg",
      "kenney-impact-impactSoft_heavy_002.ogg",
      "oga-squish-squishsplat_impact.mp3",
      "oga-water-slime-splash_02.ogg",
      "oga-mud-mud_10.ogg"
    ]
  },
  {
    title: "Magnet / power-up pickup",
    note: "A bright, friendly confirmation.",
    files: [
      "kenney-interface-confirmation_001.ogg",
      "kenney-interface-confirmation_002.ogg",
      "kenney-interface-confirmation_003.ogg",
      "kenney-interface-confirmation_004.ogg",
      "kenney-interface-glass_002.ogg",
      "kenney-interface-bong_001.ogg",
      "kenney-interface-pluck_001.ogg"
    ]
  },
  {
    title: "Seed packet",
    note: "Rattle, then pops as the seeds sprout.",
    files: [
      "kenney-interface-tick_001.ogg",
      "kenney-interface-tick_002.ogg",
      "kenney-interface-scratch_001.ogg",
      "kenney-interface-scroll_003.ogg",
      "oga-pops-3pops.ogg",
      "oga-water-slime-bubble_02.ogg"
    ]
  }
];
