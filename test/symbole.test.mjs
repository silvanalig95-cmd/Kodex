// The symbol library and the module that picks a symbol from a German name.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ICONS, STORY_ICONS, hasIcon } from "../web/js/icons.js";
import { entrySign, signFor, symbolNames } from "../web/js/symbole.js";

const words = (s) => s.split(/\s+/).filter(Boolean);

// The library as it was before it grew. Saved worlds refer to these names.
const OLD_GROUPS = {
  person: `person hooded-figure cowled crown queen-crown wizard-face witch-face pirate-hat captain-hat-profile
    astronaut-helmet robot-helmet android-mask cyborg-face plague-doctor-profile drama-masks domino-mask
    prisoner blacksmith hood`,
  creature: `wolf-head raven owl snake spider-face fox-head bear-head stag-head horse-head cat rat whale-tail octopus
    dragon-head ghost spectre alien-skull`,
  place: `castle castle-ruins lighthouse watchtower stone-tower windmill village house mountains mountain-cave
    volcano island forest willow-tree dead-wood ancient-ruins greek-temple obelisk stone-bridge harbor-dock
    well camping-tent modern-city factory radio-tower desert graveyard church ship-wreck clock-tower
    mine-wagon spooky-house doorway wooden-door gate ringed-planet spaceship cargo-ship galleon sailboat
    satellite`,
  item: `key skeleton-key padlock locked-chest open-treasure-chest two-coins gem-pendant cut-diamond ring
    round-bottom-flask potion-ball candle-flame old-lantern torch compass sextant hourglass pocket-watch
    gears ringing-bell violin anchor gavel scales tombstone coffin cauldron telescope magnifying-glass
    spyglass mirror-mirror chess-knight broadsword crossed-swords plain-dagger shield anvil rose feather
    quill-ink scroll-unfurled open-book envelope wax-seal treasure-map ray-gun rocket microchip circuitry
    radar-dish barrel wooden-crate cage passport flying-flag fountain-pen`,
  lore: `all-seeing-eye third-eye skull-crossed-bones death-skull heart-organ broken-heart flame campfire waves
    water-drop moon sun polar-star family-tree skeletal-hand hanging-sign pine-tree secret-book`,
};
const OLD_OTHER = `book-pile cancel candle-light chat-bubble check-mark conversation dice-six-faces-five
  dice-six-faces-four dice-six-faces-one dice-six-faces-six dice-six-faces-three dice-six-faces-two drop
  eyeball human-ear idea info inner-self mesh-network padlock-open perspective-dice-six-faces-random
  plain-arrow return-arrow`;

test("every icon of the old library is still there, in its old group", () => {
  for (const [group, names] of Object.entries(OLD_GROUPS)) {
    for (const name of words(names)) {
      assert.ok(hasIcon(name), `${name} is gone`);
      assert.ok(STORY_ICONS[group].includes(name), `${name} left the group ${group}`);
    }
  }
  for (const name of words(OLD_OTHER)) assert.ok(hasIcon(name), `${name} is gone`);
});

test("the library has the old groups and the new ones, each name once", () => {
  assert.deepEqual(Object.keys(STORY_ICONS), ["person", "creature", "place", "item", "lore", "group", "event", "text", "folk", "craft", "nature", "sign"]);
  const listed = Object.values(STORY_ICONS).flat();
  assert.equal(new Set(listed).size, listed.length);
  for (const name of listed) assert.ok(hasIcon(name), name);
  const total = Object.keys(ICONS).length;
  assert.ok(total >= 550 && total <= 660, `${total} icons`);
});

test("every symbol the module can answer with exists", () => {
  const names = symbolNames();
  assert.ok(names.length > 300);
  for (const name of names) assert.ok(hasIcon(name), name);
  // A row with a misspelt icon would be dropped without a sound: check the tables as written.
  const source = readFileSync(new URL("../web/js/symbole.js", import.meta.url), "utf8");
  const written = [...source.matchAll(/^\s*\["([a-z0-9-]+)", "/gm)].map((m) => m[1]);
  assert.ok(written.length > 600);
  for (const name of written) assert.ok(hasIcon(name), `${name} is not in the library`);
});

test("the values a sheet shows most often have a fixed symbol", () => {
  const fixed = {
    Lebenspunkte: "health-normal", Trefferpunkte: "health-normal", Leben: "health-normal", Gesundheit: "health-normal",
    "Temporäre Trefferpunkte": "healing-shield",
    Rüstungsklasse: "shield", Rüstung: "shield", Schutz: "shield",
    Stärke: "biceps", Kraft: "biceps", Geschicklichkeit: "juggler", Geschick: "juggler",
    Konstitution: "heart-organ", Zähigkeit: "heart-organ", Ausdauer: "lungs",
    Intelligenz: "brain", Verstand: "brain", Weisheit: "owl", Charisma: "rear-aura", Ausstrahlung: "rear-aura",
    Wahrnehmung: "eye-target", Willenskraft: "meditation", Wille: "meditation", Glück: "shamrock",
    Initiative: "sprint", Bewegung: "run", Tempo: "run", Übungsbonus: "achievement",
    Stufe: "upgrade", Erfahrung: "progression", Erfahrungspunkte: "progression", Inspiration: "inspiration",
    Mana: "floating-crystal", Magiepunkte: "floating-crystal", Zauberplätze: "floating-crystal",
    Gold: "two-coins", Geld: "two-coins", Münzen: "two-coins", Vermögen: "two-coins", Credits: "credits-currency",
    Proviant: "chicken-leg", Nahrung: "chicken-leg", Hunger: "meal", Wasser: "water-drop", Durst: "water-drop",
    Sauerstoff: "scuba-tanks", Luft: "scuba-tanks", Energie: "battery-pack", Strom: "power-lightning",
    Treibstoff: "jerrycan", Munition: "heavy-bullets", Moral: "flying-flag", Mut: "lion",
    Angst: "terror", Furcht: "terror", Stress: "screaming", Wahnsinn: "tentacurl", Verderbnis: "half-dead",
    Ruf: "laurels", Ansehen: "laurels", Leumund: "laurels", Ehre: "laurels",
    Einfluss: "organigram", Macht: "crenel-crown", Glaube: "prayer", Gunst: "angel-outfit",
    Schulden: "tally-mark-5", Zeit: "hourglass", Gewicht: "weight", Traglast: "weight",
    Hitze: "heat-haze", Kälte: "snowflake-2", Strahlung: "radioactive", Gift: "poison-bottle",
  };
  for (const [name, sign] of Object.entries(fixed)) assert.equal(signFor(name), sign, name);
  assert.equal(signFor("Lebenspunkte"), signFor("Trefferpunkte"));
});

test("skills, conditions and kinds of ability all get a symbol", () => {
  const named = `Akrobatik|Athletik|Arkane Kunde|Auftreten|Einschüchtern|Fingerfertigkeit|Geschichte|Heilkunde|Medizin|
    Heimlichkeit|Mit Tieren umgehen|Motiv erkennen|Nachforschungen|Naturkunde|Religion|Täuschen|Überlebenskunst|
    Überzeugen|Überreden|Handwerk|Schlösser öffnen|Klettern|Schwimmen|Reiten|Schiessen|Fernkampf|Nahkampf|Fahren|
    Steuern|Navigieren|Technik|Mechanik|Hacken|Computer|
    verwundet|blutend|vergiftet|krank|erschöpft|betäubt|verängstigt|bezaubert|blind|taub|gelähmt|liegend|
    unsichtbar|gesegnet|verflucht|betrunken|hungrig|unterkühlt|brennend|gefesselt|
    Zauber|Feuer|Eis|Blitz|Heilung|Gestaltwandel|Beschwörung|Illusion|Schild|Hieb|Schuss|Sprung|Gebet|Lied|
    Implantat|Hack`.split("|").map((n) => n.trim());
  assert.ok(named.length >= 60);
  for (const name of named) {
    const sign = signFor(name);
    assert.ok(sign, `no symbol for ${name}`);
    assert.ok(hasIcon(sign), sign);
  }
  assert.equal(signFor("Heimlichkeit"), "hood");
  assert.equal(signFor("Mit Tieren umgehen"), "flat-paw-print");
  assert.equal(signFor("Schlösser öffnen"), "padlock-open");
  assert.equal(signFor("vergiftet"), "poison-bottle");
  assert.equal(signFor("blind"), "sight-disabled");
  assert.equal(signFor("Feuer"), "fire");
  assert.equal(signFor("Heilung"), "heart-plus");
  assert.equal(signFor("Schild"), "magic-shield");
});

test("the specific word wins over the general one inside it", () => {
  assert.equal(signFor("Überlebenskunst"), "campfire"); // not Leben
  assert.equal(signFor("Lebensmittel"), "chicken-leg");
  assert.equal(signFor("Lebenskraft"), "health-normal"); // not Kraft
  assert.equal(signFor("Willenskraft"), "meditation");
  assert.equal(signFor("Heilkunde"), "first-aid-kit"); // not Heilung
  assert.equal(signFor("Feuerzauber"), "fire"); // not Zauber
  assert.equal(signFor("Zauberplätze"), "floating-crystal");
  assert.equal(signFor("Stärke-Rettungswurf"), "biceps");
  assert.equal(signFor("Erschöpfungsstufe"), "tired-eye"); // not Stufe
});

test("a stem does not fire inside another word", () => {
  // Ort in Wort: only Ortschaft and its like mean a place.
  assert.equal(entrySign("place", "Ortschaft"), "village");
  for (const name of ["Wort", "Antwort", "Wortschatz", "Machtwort"]) assert.equal(entrySign("place", name), null, name);
  assert.equal(entrySign("text", "Machtwort"), "talk");
  // Rat in Ratte, Pirat, Verrat.
  assert.equal(entrySign("group", "Der Rat"), "capitol");
  assert.equal(entrySign("group", "Rat der Ältesten"), "capitol");
  for (const name of ["Ratte", "Verrat", "Hochverrat"]) assert.equal(entrySign("group", name), null, name);
  assert.equal(entrySign("being", "Ratte"), "rat");
  assert.equal(entrySign("being", "Rat"), null);
  // Tor in Motor, Tornado, Torte.
  assert.equal(entrySign("place", "Tor"), "gate");
  assert.equal(entrySign("place", "Die Tore von Aldor"), "gate");
  for (const name of ["Motor", "Tornado", "Torte"]) assert.equal(entrySign("place", name), null, name);
  assert.equal(entrySign("thing", "Motor"), "gears");
  // And the same care elsewhere.
  assert.equal(entrySign("place", "See"), "at-sea");
  assert.equal(entrySign("place", "Bergsee"), "at-sea");
  assert.equal(entrySign("place", "Seele"), null);
  assert.equal(entrySign("place", "Hof"), "barn");
  assert.equal(entrySign("place", "Hoffnung"), null);
  assert.equal(entrySign("place", "Tal"), "valley");
  for (const name of ["Talent", "Kapital"]) assert.equal(entrySign("place", name), null, name);
  assert.equal(entrySign("being", "Wal"), "whale-tail");
  assert.equal(entrySign("being", "Wald"), null);
  assert.equal(entrySign("folk", "Waldelfen"), "elf-helmet");
  assert.equal(entrySign("folk", "Zwölf"), null);
  assert.equal(entrySign("folk", "Orkan"), null);
  assert.equal(entrySign("thing", "Ring"), "ring");
  assert.equal(entrySign("thing", "Hering"), null);
  assert.equal(entrySign("text", "Lied"), "musical-notes");
  assert.equal(entrySign("text", "Mitglied"), null);
  for (const name of ["Mitglied", "Soldaten", "Beruf", "Armut", "Mutter", "Preis", "Flucht", "Essenz", "Ursprung", "Streit", "Seele"]) {
    assert.equal(signFor(name), null, name);
  }
  assert.equal(signFor("Eisen"), "anvil"); // not Eis
  assert.equal(signFor("Unglück"), "cursed-star"); // not Glück
});

test("Swiss and standard spelling, umlauts written out or not, any case", () => {
  assert.equal(signFor("Staerke"), signFor("Stärke"));
  assert.equal(signFor("STÄRKE"), "biceps");
  assert.equal(signFor("stärke"), "biceps");
  assert.equal(signFor("Schießen"), signFor("Schiessen"));
  assert.equal(signFor("Schiessen"), "archery-target");
  assert.equal(signFor("Glueck"), "shamrock");
  assert.equal(signFor("Ruestungsklasse"), "shield");
  assert.equal(signFor("Zähigkeit"), signFor("Zaehigkeit"));
  assert.equal(signFor("Sta\u0308rke"), "biceps"); // a with a combining diaeresis
  assert.equal(entrySign("place", "Straße"), entrySign("place", "Strasse"));
  assert.equal(entrySign("place", "Strasse"), "road");
  assert.equal(entrySign("place", "Hoehle"), "mountain-cave");
  assert.equal(entrySign("thing", "Schluessel"), "key");
  assert.equal(entrySign("craft", "Bogenschießen"), entrySign("craft", "Bogenschiessen"));
});

test("the name decides; the text is asked only when the name says nothing", () => {
  assert.equal(signFor("Stärke", "Wie viel Gold du tragen kannst."), "biceps");
  assert.equal(signFor("Zähler", "Wie viel Proviant noch da ist."), "chicken-leg");
  assert.equal(signFor("Xyz"), null);
  assert.equal(signFor("Xyz", "Nichts, was man kennt."), null);
  assert.equal(signFor(""), null);
  assert.equal(signFor(null, undefined), null);
  // Of running text only the nouns count: "macht" is not "Macht".
  assert.equal(signFor("Xyz", "Das macht dich auf diese Weise schneller."), null);
  assert.equal(signFor("Xyz", "Deine Macht über andere."), "crenel-crown");
  assert.equal(entrySign("person", "Harald", "Ein alter Schmied am Hafen."), "blacksmith");
  assert.equal(entrySign("person", "Harald der Jäger", "Ein alter Schmied am Hafen."), "bowman");
  assert.equal(entrySign("place", "Altwasser", "Eine Hafenstadt an der Küste."), "rempart");
  assert.equal(entrySign("place", "Altwasser", "ein ort, an dem man trinkt"), null);
});

test("entries get a symbol by their form", () => {
  const expected = {
    person: { Schmied: "blacksmith", Waffenschmied: "blacksmith", Wirtin: "beer-stein", Händler: "scales", Priester: "cowled", Soldat: "rank-3", "Königliche Wache": "guards", Kapitän: "captain-hat-profile", Ärztin: "first-aid-kit", Magier: "wizard-face", Hexe: "witch-face", Dieb: "domino-mask", König: "king", Königin: "queen-crown", Bauer: "farmer", Landwirt: "farmer", Jäger: "bowman", Pilot: "captain-hat-profile", Ingenieur: "tinker", Richter: "gavel", Gelehrter: "graduate-cap", Kind: "baby-face", Bettler: "open-palm" },
    place: { "Der Rote Turm": "stone-tower", Leuchtturm: "lighthouse", Burg: "castle", Hafen: "harbor-dock", Hafenstadt: "rempart", Stadthafen: "harbor-dock", Schenke: "tavern-sign", Taverne: "tavern-sign", Gasthaus: "tavern-sign", Herberge: "tavern-sign", Tempel: "greek-temple", Markt: "shop", Schmiede: "anvil", Mine: "mine-wagon", Goldmine: "gold-mine", Schacht: "mine-wagon", Wald: "forest", Berg: "mountains", Bergwerk: "mine-wagon", Höhle: "mountain-cave", "Brücke über den Fluss": "stone-bridge", Friedhof: "graveyard", Dorf: "village", Stadt: "rempart", Insel: "island", Sumpf: "swamp", Wüste: "desert", Fluss: "river", Station: "habitat-dome", Raumstation: "satellite", Schiff: "galleon", Raumschiff: "spaceship", "U-Boot": "submarine", Labor: "microscope", Bibliothek: "bookshelf", Kerker: "window-bars", Mühle: "windmill", Kammer: "door", Zimmer: "door", Keller: "stairs" },
    group: { Diebesgilde: "domino-mask", Händlergilde: "scales", Schmiedezunft: "gear-hammer", Piraten: "pirate-skull", "Kirche des Lichts": "pope-crown", Rebellen: "fist", "Königreich Aldor": "imperial-crown", Konzern: "moebius-triangle", "Orden der Flamme": "knight-banner" },
    thing: { Schwert: "broadsword", Feuerschwert: "broadsword", Dolch: "plain-dagger", Bogen: "pocket-bow", Schild: "shield", "Rostiger Schlüssel": "key", Brief: "envelope", "Wilhelms Brief": "envelope", Buch: "open-book", Zauberbuch: "spell-book", Karte: "treasure-map", Trank: "potion-ball", Heiltrank: "health-potion", Münze: "two-coins", Laterne: "old-lantern", Seil: "knot", Rüstung: "chest-armor", Helm: "visored-helm", Amulett: "gem-pendant", Werkzeug: "tinker", Schmiedehammer: "flat-hammer", Waffe: "crossed-swords", Gewehr: "winchester-rifle", Pistole: "pistol-gun", Fahrzeug: "city-car", Wagen: "old-wagon", Boot: "wood-canoe" },
    being: { Wolf: "wolf-head", Schattenwolf: "wolf-head", Höhlenbär: "bear-head", Feuerdrache: "dragon-head", Riesenspinne: "spider-face", Riesenhai: "shark-jaws", Geist: "ghost", Zombie: "shambling-zombie", Drohne: "delivery-drone" },
    lore: { "Gesetz der Gastfreundschaft": "scales", "Gerücht über den König": "talk", "Legende vom Drachen": "scroll-unfurled", Fluch: "cursed-star" },
    event: { "Schlacht am Fluss": "sword-clash", "Belagerung von Aldor": "siege-tower", "Der grosse Brand": "arson", Sturmflut: "flood", Erdbeben: "earth-crack", "Die Pest": "biohazard", Krönung: "coronation", Hochzeit: "linked-rings", Begräbnis: "coffin", Erntefest: "firework-rocket", "Vertrag von Tann": "shaking-hands", Prozess: "banging-gavel", Entdeckung: "magnifying-glass", Explosion: "explosion-rays", Sonnenfinsternis: "eclipse", "Gründung der Stadt": "new-shoot", Aufstand: "revolt", Reise: "journey" },
    text: { Schriftrolle: "tied-scroll", Liebesbrief: "envelope", Tagebuch: "secret-book", Steintafel: "stone-tablet", Runen: "rune-stone", Vertrag: "diploma", Zeitung: "newspaper", Datenpad: "tablet", Kriegslied: "musical-notes", Prophezeiung: "crystal-ball" },
    folk: { Zwerge: "dwarf-face", Elfen: "elf-helmet", Orks: "ogre", Roboter: "vintage-robot", Aliens: "alien-stare", Meervolk: "triton-head", Untote: "shambling-zombie", Adel: "crown", Mönche: "cowled", Bauern: "farmer" },
    craft: { Feuermagie: "fire", Heilkunst: "stethoscope", Alchemie: "pestle-mortar", Technik: "tinker", Wissenschaft: "microscope", Kampfkunst: "high-kick", Schmiedekunst: "anvil-impact", Musik: "lyre", Magie: "spell-book", Nekromantie: "raise-zombie" },
  };
  for (const [form, names] of Object.entries(expected)) {
    for (const [name, sign] of Object.entries(names)) assert.equal(entrySign(form, name), sign, `${form}: ${name}`);
  }
  // The same word reads differently by form, and an unknown form or name gives nothing.
  assert.equal(entrySign("place", "Schloss"), "elven-castle");
  assert.equal(entrySign("thing", "Schloss"), "padlock");
  assert.equal(entrySign("person", "Mara"), null);
  assert.equal(entrySign("faction", "Turm"), null);
  assert.equal(entrySign("toString", "Turm"), null);
  assert.equal(entrySign(undefined, "Turm"), null);
});
