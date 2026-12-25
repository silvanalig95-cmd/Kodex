// Builds web/js/icons.js from the Game-icons set (https://game-icons.net, CC BY 3.0).
// Usage:  npm i --no-save @iconify-json/game-icons && node scripts/build-icons.mjs
//    or:  node scripts/build-icons.mjs path/to/icons.json
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const src = process.argv[2] || require.resolve("@iconify-json/game-icons/icons.json");
const all = JSON.parse(readFileSync(src, "utf8")).icons;

// Icons the narrator may choose for Kodex entries, grouped only to help it pick. Saved worlds refer
// to these names, so a name that was ever listed stays; a name belongs to one group only.
const STORY = {
  person: `person hooded-figure cowled crown queen-crown wizard-face witch-face pirate-hat captain-hat-profile
    astronaut-helmet robot-helmet android-mask cyborg-face plague-doctor-profile drama-masks domino-mask prisoner
    blacksmith hood
    character king farmer miner cook mad-scientist graduate-cap police-officer-head sherlock-holmes bandit
    hooded-assassin swordman bowman pikeman guards executioner-hood cultist top-hat western-hat baby-face lovers
    three-friends`,
  creature: `wolf-head raven owl snake spider-face fox-head bear-head stag-head horse-head cat rat whale-tail octopus
    dragon-head ghost spectre alien-skull
    lion hound wolf-howl boar pig cow goat sheep camel rooster bat eagle-head cobra sea-serpent dinosaur-rex double-fish
    shark-jaws angler-fish crab bee spider-alt scorpion-tail hydra griffin-symbol unicorn minotaur ifrit daemon-skull
    spark-spirit evil-tree horned-reptile sea-creature animal-skull claw spider-bot delivery-drone battle-mech`,
  place: `castle castle-ruins lighthouse watchtower stone-tower windmill village house mountains mountain-cave volcano
    island forest willow-tree dead-wood ancient-ruins greek-temple obelisk stone-bridge harbor-dock well camping-tent
    modern-city factory radio-tower desert graveyard church ship-wreck clock-tower mine-wagon spooky-house doorway
    wooden-door gate ringed-planet spaceship cargo-ship galleon sailboat satellite
    tavern-sign saloon shop bank barn wood-cabin damaged-house barracks elven-castle locked-fortress rempart coliseum
    capitol hospital warehouse egyptian-pyramids dolmen crypt-entrance underground-cave gold-mine oil-rig
    offshore-platform bunker habitat-dome control-tower portal airtight-hatch stairs door window-bars stone-throne bed
    bookshelf theater-curtains street-light road crossroad rail-road subway gas-pump mechanic-garage barrier pipes
    submarine zeppelin battleship steam-locomotive`,
  item: `key skeleton-key padlock locked-chest open-treasure-chest two-coins gem-pendant cut-diamond ring
    round-bottom-flask potion-ball candle-flame old-lantern torch compass sextant hourglass pocket-watch gears
    ringing-bell violin anchor gavel scales tombstone coffin cauldron telescope magnifying-glass spyglass
    mirror-mirror chess-knight broadsword crossed-swords plain-dagger shield anvil rose feather quill-ink
    scroll-unfurled open-book envelope wax-seal treasure-map ray-gun rocket microchip circuitry radar-dish barrel
    wooden-crate cage passport flying-flag fountain-pen
    bowie-knife battle-axe wood-axe trident spears warhammer baseball-bat whip pocket-bow crossbow broadhead-arrow
    scythe pitchfork pistol-gun winchester-rifle ak47 energy-sword grenade unlit-bomb cannon catapult
    chest-armor chain-mail kevlar-vest round-shield cloak robe t-shirt trousers leather-boot gas-mask wood-stick
    flat-hammer hand-saw spanner trench-spade fishing-pole ladder knot grapple lockpicks
    gold-bar trophy-cup porcelain-vase strongbox wallet light-backpack briefcase basket cardboard-box jug wine-bottle
    coffee-cup magic-lamp poker-hand puppet chess-pawn key-card ticket horseshoe
    bread-slice cheese-wedge ham-shank shiny-apple big-egg water-bottle canned-fish wheat cooking-pot beer-stein
    candles light-bulb sleeping-bag cigarette smoking-pipe watch
    smartphone laptop usb-key walkie-talkie photo-camera cpu server-rack cryo-chamber power-generator tv megaphone
    vial pill bandage-roll health-potion
    old-wagon city-car jeep flatbed battle-tank helicopter airplane jet-fighter wood-canoe air-balloon steering-wheel`,
  lore: `all-seeing-eye third-eye skull-crossed-bones death-skull heart-organ broken-heart flame campfire waves
    water-drop moon sun polar-star family-tree skeletal-hand hanging-sign pine-tree secret-book
    crossed-bones tooth life-in-the-balance temptation choice all-for-one ages cycle oppression breaking-chain
    enlightenment backward-time open-palm lips maze`,
  // Signs a faction could bear.
  group: `knight-banner vertical-banner black-flag eagle-emblem swords-emblem griffin-shield skull-shield templar-shield
    checked-shield black-hand-shield fleur-de-lys heraldic-sun freemasonry anarchy ankh yin-yang seven-pointed-star
    law-star police-badge rank-3 star-medal stamper imperial-crown crenel-crown pope-crown crossed-axes crossed-sabres
    crossed-pistols pirate-skull winged-sword fist gear-hammer holy-symbol spades infinity moebius-triangle`,
  // Things that happen.
  event: `battle-gear sword-clash hill-conquest siege-tower tower-fall arson flood earth-crack falling-rocks
    meteor-impact falling-star eclipse explosion-rays nuclear-bomb coronation linked-rings firework-rocket
    glass-celebration peace-dove shaking-hands truce banging-gavel gibbet pyre vote revolt new-shoot journey footsteps
    chalk-outline-murder backstab ringing-alarm`,
  // Things one reads or hears as wording.
  text: `tied-scroll papers folded-paper stabbed-note book-cover burning-book stone-tablet rune-stone diploma newspaper
    wanted-reward wooden-sign checklist armor-blueprint portrait tablet audio-cassette files musical-notes talk
    thought-bubble help`,
  // Peoples, species, cultures and estates.
  folk: `dwarf-face elf-helmet goblin ogre giant fairy triton-head lizardman female-vampire werewolf shambling-zombie grim-reaper vintage-robot golem-head alien-stare bandana tribal-mask samurai-helmet
    crested-helmet horned-helm visored-helm brodie-helmet ample-dress`,
  // Teachings and powers one can learn or practise.
  craft: `spell-book crystal-wand bolt-spell-cast raise-zombie crystal-ball psychic-waves pestle-mortar dna1
    microscope reactor tinker stethoscope syringe high-kick anvil-impact sewing-needle paint-brush logging mining
    box-trap lyre guitar flute hunting-horn`,
  nature: `sun-cloud raining snowing fog wind-slap lightning-storm tornado sunrise galaxy earth-america falling-leaf
    sprout beech three-leaves cactus thorny-vine mushroom poppy grass rock minerals river at-sea iceberg oasis swamp field hills valley peaks monument-valley palm-tree coral lava steam hole`,
  // Plain marks for values, conditions and abilities: the boldest shapes of the set, to read at 18 px.
  sign: `health-normal hearts heart-plus healing-shield shield-disabled magic-shield shield-reflect biceps juggler lungs
    brain rear-aura eye-target eyeball human-ear meditation shamrock sprint run boot-prints achievement upgrade
    progression inspiration floating-crystal fairy-wand pentacle credits-currency tally-mark-5 chicken-leg meal
    scuba-tanks battery-pack power-lightning jerrycan heavy-bullets weight terror screaming tentacurl half-dead laurels
    organigram prayer angel-outfit public-speaker conversation liar angry-eyes heat-haze snowflake-2 fire radioactive
    biohazard poison-bottle hazard-sign medical-thermometer weight-lifting-up jump-across mountain-climbing hand
    first-aid-kit healing flat-paw-print archery-target punch quick-slash padlock-open ragged-wound droplets
    broken-bone tired-eye night-sleep knockout charm sight-disabled hearing-disabled halt falling invisible cursed-star`,
};
// Icons the interface itself uses.
const UI = `drop inner-self padlock-open perspective-dice-six-faces-random check-mark cancel info return-arrow
  plain-arrow book-pile conversation eyeball human-ear idea chat-bubble mesh-network candle-light
  dice-six-faces-one dice-six-faces-two dice-six-faces-three dice-six-faces-four dice-six-faces-five
  dice-six-faces-six`;

const words = (s) => s.split(/\s+/).filter(Boolean);
const story = Object.fromEntries(Object.entries(STORY).map(([k, v]) => [k, words(v)]));
const listed = Object.values(story).flat();
const twice = listed.filter((n, i) => listed.indexOf(n) !== i);
if (twice.length) throw new Error("Listed in two groups: " + twice.join(", "));
const names = [...new Set([...listed, ...words(UI)])];
const missing = names.filter((n) => !all[n]);
if (missing.length) throw new Error("Not in the icon set: " + missing.join(", "));

const paths = Object.fromEntries(names.sort().map((n) => [n, all[n].body.replaceAll(' fill="currentColor"', "")]));
const out = `// Generated by scripts/build-icons.mjs. Do not edit by hand.
// Icons from Game-icons.net by Lorc, Delapouite and contributors, licensed CC BY 3.0
// (https://creativecommons.org/licenses/by/3.0/). Paths are unmodified.

/** Icon names the narrator may choose for Kodex entries, grouped by entry type. */
export const STORY_ICONS = ${JSON.stringify(story, null, 1)};

/** Fallback icon per entry type. */
export const TYPE_ICON = { person: "person", place: "doorway", faction: "flying-flag", item: "locked-chest", creature: "wolf-head", lore: "secret-book" };

export const ICONS = ${JSON.stringify(paths, null, 0).replaceAll('","', '",\n"')};

export const hasIcon = (name) => Object.hasOwn(ICONS, name);

/** Inline SVG markup for an icon; unknown names fall back to a book. */
export function icon(name, cls = "") {
  const body = ICONS[name] || ICONS["open-book"];
  return \`<svg class="ic \${cls}" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">\${body}</svg>\`;
}
`;
const dest = new URL("../web/js/icons.js", import.meta.url);
writeFileSync(dest, out);
console.log(`${names.length} icons, ${(out.length / 1024).toFixed(0)} KB -> web/js/icons.js`);
