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
};

/** The icon an entry gets when its kind names none, by form. */
export const FORM_ICON = { person: "person", place: "doorway", group: "flying-flag", thing: "locked-chest", being: "wolf-head", lore: "secret-book" };

/** Which icon groups suit which form, to help the world builder choose. */
export const FORM_ICON_GROUPS = { person: ["person"], place: ["place"], group: ["item", "lore"], thing: ["item"], being: ["creature"], lore: ["lore", "item"] };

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
