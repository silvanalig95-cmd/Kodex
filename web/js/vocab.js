// The few fixed words the program itself knows. Everything else in a world (its kinds of
// entries, its values, its calendar) is defined by that world. Shared by server and page.

/** The shapes an entry can have. A world's own kinds each map to one of them. */
export const FORMS = {
  person: "jemand, mit dem man sprechen kann",
  place: "ein Ort, an dem man sein kann",
  group: "ein Zusammenschluss, dem man angehören oder begegnen kann",
  thing: "ein Ding, das man besitzen, benutzen oder verlieren kann",
  being: "ein Wesen oder eine Erscheinung, die handelt, aber keine Person ist",
  lore: "Wissen: ein Brauch, ein Gesetz, ein Gerücht, eine Geschichte, eine Technik",
  event: "ein Ereignis: etwas, das geschehen ist oder gerade geschieht (Krieg, Gründung, Unglück, Fest)",
  text: "eine Schrift: ein Wortlaut, den man lesen oder hören kann (Brief, Buch, Inschrift, Lied, Vertrag)",
  folk: "ein Volk, eine Art oder ein Stand: wozu jemand von Herkunft gehört",
  craft: "eine Lehre oder Kraft, die man lernen und ausüben kann (Magie, Technik, Kampfkunst, Wissenschaft)",
};

/** The icon an entry gets when its kind names none, by form. */
export const FORM_ICON = { person: "person", place: "doorway", group: "flying-flag", thing: "locked-chest", being: "wolf-head", lore: "secret-book", event: "hourglass", text: "scroll-unfurled", folk: "family-tree", craft: "third-eye" };

/** Which icon groups suit which form, to help the world builder choose. */
export const FORM_ICON_GROUPS = { person: ["person"], place: ["place", "nature"], group: ["group", "lore"], thing: ["item"], being: ["creature"], lore: ["lore", "craft"], event: ["event", "nature"], text: ["text"], folk: ["folk", "person"], craft: ["craft", "lore"] };

/**
 * How two entries can hang together. `word` is how a tie reads from its first entry to its
 * second when the world gave it no words of its own, `back` the other way round.
 */
export const TIE_SORTS = {
  member: { label: "Zugehörigkeit", word: "gehört zu", back: "hat als Mitglied", hint: "jemand gehört einer Gruppe, einem Volk oder einer Lehre an, oder eine Gruppe ist Teil einer grösseren; \"role\" nennt Rang oder Amt" },
  kin: { label: "Verwandtschaft und Nähe", word: "verbunden mit", back: "verbunden mit", hint: "Familie, Freundschaft, Liebe, Lehrverhältnis, alte Rechnung zwischen zwei Leuten; \"word\" und \"back\" sagen, wer wem was ist" },
  stance: { label: "Haltung", word: "steht zu", back: "", hint: "wie a zu b steht, mit \"level\" von -3 (Todfeind) bis 3 (verbündet); gilt nur in diese Richtung" },
  rule: { label: "Herrschaft und Besitz", word: "verfügt über", back: "untersteht", hint: "wer über einen Ort, eine Gruppe oder ein Ding verfügt: regiert, besitzt, führt, bewacht" },
  company: { label: "Gefolge", word: "begleitet", back: "wird begleitet von", hint: "wer mit jemandem zieht oder für ihn arbeitet; \"along\": false, wenn er gerade nicht dabei ist; \"role\" nennt, als was" },
  way: { label: "Wege", word: "Weg nach", back: "Weg nach", hint: "ein Weg zwischen zwei Orten; \"lasts\" nennt die Dauer, \"text\" Art und Gefahr" },
  due: { label: "Schuld und Versprechen", word: "schuldet", back: "hat zugut bei", hint: "a schuldet b etwas oder hat b etwas zugesagt: Geld, einen Gefallen, einen Eid; \"word\" sagt was für eine Schuld (schuldet, hat versprochen, hat geschworen), \"text\" worum es geht, \"amount\" und \"trait\" eine Zahl in einem Wert, \"within\" die Frist als Dauer" },
  offer: { label: "Angebot", word: "bietet an", back: "angeboten von", hint: "a (Händlerin, Laden, Markt, Gruppe) bietet b an (ein Ding, ein Können, einen Dienst als Eintrag): \"price\" in Worten, oder \"amount\" und \"trait\" als Zahl in einem Wert; \"stock\": wie viele da sind" },
  other: { label: "Weiteres", word: "verbunden mit", back: "", hint: "alles andere, in eigenen Worten: erschuf, verehrt, fürchtet, stammt aus, spricht" },
};

/** How one stands to another, from -3 to 3. */
export const STANCE_WORDS = { "-3": "Todfeind", "-2": "feindlich", "-1": "abgeneigt", 0: "gleichgültig", 1: "gewogen", 2: "freundlich", 3: "verbündet" };

/** How large a place is, from the smallest to the largest. A place lies in a larger one. */
export const PLACE_SIZES = [
  ["raum", "Raum", "Zimmer, Kammer, Abteil, Deck"],
  ["gebaeude", "Gebäude", "Haus, Turm, Schiff, Zug, Höhle"],
  ["quartier", "Quartier", "Teil einer Ortschaft: Gasse, Platz, Hafen, Viertel, Hof"],
  ["ort", "Ort", "Dorf, Stadt, Station, Lager"],
  ["gegend", "Gegend", "Tal, Wald, Küste, Strecke"],
  ["land", "Land", "Reich, Provinz, grosse Insel"],
  ["erdteil", "Erdteil", ""],
  ["welt", "Welt", "auch eine andere Ebene oder ein Planet"],
];
/** The sizes with what each is meant for, for the instructions to the narrator and the builder. */
export const PLACE_SIZE_HELP = PLACE_SIZES.map(([id, name, hint]) => `${id} (${name}${hint ? `: ${hint}` : ""})`).join("; ");

/** Colours a kind can take, named after the pigments of medieval book painting. */
export const PIGMENTS = {
  lapis: "Lapislazuli",
  indigo: "Indigo",
  zinnober: "Zinnober",
  mennige: "Mennige",
  krapp: "Krapplack",
  purpur: "Purpur",
  ocker: "Ocker",
  auripigment: "Auripigment",
  gruenspan: "Grünspan",
  malachit: "Malachit",
  umbra: "Umbra",
};

/** How a fact or an event relates to what the player can do about it. */
export const STATUS = {
  fixed: { label: "fest", hint: "Steht fest und lässt sich nicht mehr ändern." },
  open: { label: "beeinflussbar", hint: "Gilt jetzt, kann sich aber durch dein Handeln ändern." },
  scheduled: { label: "kommt", hint: "Geschieht in jedem Fall, ob du dabei bist oder nicht." },
  unwritten: { label: "offen", hint: "Erwähnt, aber noch nicht ausgeschrieben." },
};

/** The stages in which a world is written, in order. */
export const STAGES = [
  { id: "premise", label: "Prämisse", doing: "Die Welt nimmt Gestalt an" },
  { id: "truth", label: "Geschichte", doing: "Was hier im Gang ist, wird geschrieben und versiegelt" },
  { id: "ground", label: "Schauplätze und Dinge", doing: "Orte, Dinge und Wissen entstehen" },
  { id: "people", label: "Leute und Gruppen", doing: "Die Welt bevölkert sich" },
  { id: "calendar", label: "Kalender und Einstiege", doing: "Was kommt, wird festgeschrieben" },
  { id: "rules", label: "Spielweise", doing: "Die Welt bekommt ihre Werte und Verfahren" },
];
