/* Beispielinhalte für den Prototyp. Im Spiel liefert das Sprachmodell diese Daten.
 * Eintrag: n Name, t Typ (p Person, o Ort, f Fraktion, g Gegenstand, w Wesen, e Ereignis), k bekannt, m gesamt.
 * Verweise im Text: [[kennung|sichtbarer Text]], Orte ohne eigenen Eintrag: [[ort:kennung|Text]] */
const KODEX_WELTEN = {
 "wasser": {
  "name": "Grauwasser",
  "art": "kueste",
  "seed": "Grauwasser|388",
  "titel": "Unter dem Steg",
  "ort": "Salzfähre, Tag 12, nach Einbruch der Nacht",
  "sel": "kloeppel",
  "tat": "Ich greife ins Wasser und ziehe es hoch.",
  "probe": "Kraft 15 gegen 13, gelungen",
  "wahl": [
   "Den Klöppel einstecken",
   "Ilve nach dem Zeichen fragen",
   "Zum Lotsenturm aufbrechen"
  ],
  "g": [
   "Du folgst dem [[laeufer|Schlickläufer]] unter den Steg der [[faehre|Salzfähre]]. Zwischen den Pfählen steht das Wasser schwarz und still, und etwas Schweres zieht an deinem Stiefel.",
   "Deine Hand schliesst sich um kalte Bronze. Es ist der [[kloeppel|Klöppel]] der [[glocke|Nebelglocke]], schwerer, als er sein dürfte. In das Metall ist ein Zeichen geritzt, das du vom Tor des [[turm|Lotsenturms]] kennst.",
   "„Leg ihn zurück“, sagt [[ilve|Ilve Harrach]] über dir. „Die [[gilde|Lotsengilde]] hat ihn nicht verloren. Sie hat ihn versenkt.“"
  ],
  "orte": [
   [
    "faehre",
    "Salzfähre",
    "hafen"
   ],
   [
    "turm",
    "Lotsenturm",
    "stadt"
   ],
   [
    "x1",
    "Alte Giesserei",
    "ruine"
   ],
   [
    "x2",
    "Das Südufer",
    "hafen"
   ],
   [
    "x3",
    "Kalter Rücken",
    "gipfel"
   ],
   [
    "x4",
    "Haus im Schilf",
    "ruine"
   ]
  ],
  "eintraege": {
   "kloeppel": {
    "n": "Klöppel der Nebelglocke",
    "t": "g",
    "k": 4,
    "m": 9,
    "neu": 1,
    "rang": "Einzigartig",
    "kurz": "Bronzener Schlegel der [[glocke|Nebelglocke]], geborgen aus dem Wasser unter der [[faehre|Salzfähre]].",
    "werte": [
     [
      "Gewicht",
      "11 Pfund, in der Hand das Doppelte"
     ],
     [
      "Zustand",
      "Unbeschädigt"
     ],
     [
      "Zeichen",
      "Marke der [[gilde|Lotsengilde]]"
     ],
     [
      "Wirkung",
      "Nebel weicht drei Schritte vor dir zurück"
     ]
    ],
    "fakten": [
     [
      "Lag unter dem Steg, mit einer Kette beschwert",
      "gesehen"
     ],
     [
      "Die [[gilde|Gilde]] hat ihn selbst versenkt",
      "sagt Ilve"
     ],
     [
      "Er wurde gestohlen",
      "sagt die Gilde"
     ]
    ],
    "offen": "Wer hat das Zeichen eingeritzt?"
   },
   "glocke": {
    "n": "Nebelglocke",
    "t": "g",
    "k": 5,
    "m": 8,
    "rang": "Einzigartig",
    "kurz": "Bronzeglocke am Ende des Stegs. Sie weist den Booten den Weg und schweigt seit drei Nächten.",
    "werte": [
     [
      "Material",
      "Bronze, älter als der Steg"
     ],
     [
      "Standort",
      "[[faehre|Salzfähre]]"
     ],
     [
      "Fehlt",
      "[[kloeppel|Klöppel]], inzwischen gefunden"
     ],
     [
      "Wirkung",
      "Hält den Nebel von der Fahrrinne fern"
     ]
    ],
    "fakten": [
     [
      "Frisches Salz weit über der Wasserlinie",
      "gesehen"
     ],
     [
      "Läutete zuletzt vor der [[ebbe|Langen Ebbe]] von allein",
      "sagt Ilve"
     ]
    ],
    "offen": "Wer hat sie gegossen?"
   },
   "ilve": {
    "n": "Ilve Harrach",
    "t": "p",
    "k": 5,
    "m": 8,
    "rang": "Vorsichtig",
    "kurz": "Meisterin der [[faehre|Salzfähre]], mit Ölmantel und wenig Geduld. Sie weiss mehr, als sie sagt.",
    "werte": [
     [
      "Rolle",
      "Fährmeisterin"
     ],
     [
      "Aufenthalt",
      "[[faehre|Salzfähre]]"
     ],
     [
      "Früher",
      "Lotsin der [[gilde|Lotsengilde]]"
     ],
     [
      "Haltung",
      "Vorsichtig, seit heute besorgt"
     ]
    ],
    "fakten": [
     [
      "Wusste, wo der [[kloeppel|Klöppel]] lag",
      "gesehen"
     ],
     [
      "Verliess die Gilde im Streit",
      "vermutet"
     ]
    ],
    "offen": "Warum hat sie geschwiegen?"
   },
   "gilde": {
    "n": "Lotsengilde",
    "t": "f",
    "k": 4,
    "m": 11,
    "rang": "Misstrauisch",
    "kurz": "Kontrolliert alle Fahrrinnen im Grauwasser und lässt sich dafür gut bezahlen.",
    "werte": [
     [
      "Sitz",
      "[[turm|Lotsenturm]]"
     ],
     [
      "Anspruch",
      "Alleinrecht auf alle Fahrrinnen"
     ],
     [
      "Bekannt",
      "[[ilve|Ilve Harrach]], ausgetreten"
     ]
    ],
    "fakten": [
     [
      "Meldete den [[kloeppel|Klöppel]] als gestohlen",
      "gehört"
     ],
     [
      "Hat ihn selbst versenkt",
      "sagt Ilve"
     ]
    ],
    "offen": "Wem nützt der Nebel?"
   },
   "laeufer": {
    "n": "Schlickläufer",
    "t": "w",
    "k": 3,
    "m": 6,
    "rang": "Harmlos",
    "kurz": "Kleines Tier mit zu vielen Beinen. Es lebt unter dem Steg der [[faehre|Salzfähre]].",
    "werte": [
     [
      "Grösse",
      "Wie eine Katze, flacher"
     ],
     [
      "Frisst",
      "Salz, am liebsten von Bronze"
     ],
     [
      "Verhalten",
      "Neugierig, führt dich zu Metall"
     ]
    ],
    "fakten": [
     [
      "Hat dich zum [[kloeppel|Klöppel]] geführt",
      "gesehen"
     ]
    ],
    "offen": "Wovor läuft er davon?"
   },
   "faehre": {
    "n": "Salzfähre",
    "t": "o",
    "k": 6,
    "m": 9,
    "rang": "Besucht",
    "kurz": "Einziger Übergang am Nordufer. Seit die [[glocke|Nebelglocke]] schweigt, legt kein Boot mehr ab.",
    "werte": [
     [
      "Lage",
      "Nordufer des Grauwassers"
     ],
     [
      "Leitung",
      "[[ilve|Ilve Harrach]]"
     ],
     [
      "Zustand",
      "Betrieb eingestellt"
     ]
    ],
    "fakten": [
     [
      "Unter dem Steg steht eine zweite, ältere Reihe Pfähle",
      "gesehen"
     ]
    ],
    "offen": "Wohin fuhr die Fähre früher?"
   },
   "turm": {
    "n": "Lotsenturm",
    "t": "o",
    "k": 2,
    "m": 8,
    "rang": "Besucht",
    "kurz": "Sitz der [[gilde|Lotsengilde]], eine Stunde östlich der [[faehre|Salzfähre]].",
    "werte": [
     [
      "Lage",
      "Nordufer, auf einem Felsen"
     ],
     [
      "Herr",
      "[[gilde|Lotsengilde]]"
     ]
    ],
    "fakten": [
     [
      "Das Tor trägt dasselbe Zeichen wie der [[kloeppel|Klöppel]]",
      "gesehen"
     ]
    ],
    "offen": "Was liegt im verschlossenen Keller?"
   },
   "ebbe": {
    "n": "Die Lange Ebbe",
    "t": "e",
    "k": 3,
    "m": 12,
    "rang": "Vor vierzig Jahren",
    "kurz": "Ein Sommer, in dem sich das Grauwasser zurückzog und nicht wiederkam.",
    "werte": [
     [
      "Dauer",
      "Vom Heuet bis zum ersten Schnee"
     ],
     [
      "Ort",
      "Ganzes Grauwasser"
     ]
    ],
    "fakten": [
     [
      "Danach stand das Wasser nie wieder so hoch",
      "vermutet"
     ],
     [
      "[[ilve|Ilve]] erlebte sie als Kind",
      "gehört"
     ]
    ],
    "offen": "Was hat das Wasser zurückgebracht?"
   }
  },
  "tag": "Tag 12, Nacht",
  "folgen": [
   {
    "tat": "Ich stecke den Klöppel ein.",
    "text": [
     "Du wickelst den [[kloeppel|Klöppel]] in deinen Mantel. Sofort steht der Nebel drei Schritte weiter weg, als hätte er dich gerade erst bemerkt.",
     "[[ilve|Ilve]] sieht es auch. Sie sagt nichts, aber sie geht einen Schritt zurück."
    ],
    "gepaeck": [
     "Klöppel der Nebelglocke",
     1,
     "11 Pfund",
     "Schwerer, als er sein dürfte.",
     "kloeppel"
    ],
    "oeffne": "gepaeck",
    "hinweis": "Neu im Gepäck: Klöppel der Nebelglocke"
   },
   {
    "tat": "Ich halte Ilve das Zeichen hin: Woher kennst du das?",
    "probe": "Überzeugen 17 gegen 14, gelungen",
    "text": [
     "[[ilve|Ilve Harrach]] schaut lange auf das Metall. „Das ist die Marke vom [[lotse|alten Lotsen]]. Der letzte, der die Glocke noch selbst gestimmt hat.“",
     "„Er wohnt im [[ort:x4|Haus im Schilf]]. Falls er noch wohnt.“"
    ],
    "ort": "x4",
    "neu": "lotse",
    "oeffne": "karte",
    "hinweis": "Neuer Ort auf der Karte: Haus im Schilf"
   },
   {
    "tat": "Ich breche zum Lotsenturm auf.",
    "text": [
     "Der Weg zum [[turm|Lotsenturm]] führt über den alten Damm. Nach einer Stunde siehst du das Tor. Das Zeichen darauf ist grösser als du, und jemand hat frisch darübergemalt.",
     "Hinter dir ist die [[faehre|Salzfähre]] im Nebel verschwunden."
    ],
    "reise": "turm",
    "fakt": [
     "turm",
     "Das Zeichen am Tor wurde vor Kurzem übermalt"
    ],
    "oeffne": "karte",
    "hinweis": "Du bist unterwegs zum Lotsenturm"
   }
  ],
  "neu": {
   "lotse": {
    "n": "Der alte Lotse",
    "t": "p",
    "k": 1,
    "m": 7,
    "neu": 1,
    "rang": "Gerücht",
    "kurz": "Soll die [[glocke|Nebelglocke]] früher von Hand gestimmt haben.",
    "werte": [
     [
      "Aufenthalt",
      "[[ort:x4|Haus im Schilf]], vielleicht"
     ]
    ],
    "fakten": [
     [
      "Das Zeichen auf dem [[kloeppel|Klöppel]] ist seine Marke",
      "sagt Ilve"
     ]
    ],
    "offen": "Lebt er noch?"
   }
  },
  "gepaeck": [
   [
    "Öllampe",
    1,
    "2 Pfund",
    "Noch für zwei Nächte Öl."
   ],
   [
    "Seil",
    1,
    "3 Pfund",
    "Zwölf Schritte, an einer Stelle geflickt."
   ],
   [
    "Salzbrot",
    3,
    "1 Pfund",
    "Hart, aber ehrlich."
   ],
   [
    "Fährmarke",
    1,
    "",
    "Gilt für eine Überfahrt mit der [[faehre|Salzfähre]]."
   ]
  ],
  "aufgabe": [
   "Das Schweigen der Nebelglocke",
   [
    [
     "Den Klöppel finden",
     1
    ],
    [
     "Herausfinden, wem das Zeichen gehört",
     0
    ],
    [
     "Die Glocke wieder läuten",
     0
    ]
   ]
  ],
  "chronik": [
   [
    "Tag 9",
    "Ankunft an der [[faehre|Salzfähre]]. Kein Boot legt ab."
   ],
   [
    "Tag 11",
    "Die [[gilde|Lotsengilde]] meldet den Klöppel als gestohlen."
   ],
   [
    "Tag 12, Abend",
    "[[ilve|Ilve Harrach]] zeigt dir die stille [[glocke|Nebelglocke]]."
   ]
  ],
  "kap": {
   "ilve": [
    [
     "Als Fährmeisterin",
     2
    ],
    [
     "Der Streit mit der Gilde",
     1
    ],
    [
     "Was sie verschweigt",
     2
    ],
    [
     "Eure Gespräche",
     5
    ]
   ],
   "glocke": [
    [
     "Beschreibung",
     1
    ],
    [
     "Das Schweigen",
     2
    ],
    [
     "Widersprüche",
     1
    ]
   ],
   "faehre": [
    [
     "Der Steg",
     3
    ],
    [
     "Die alten Pfähle",
     1
    ],
    [
     "Fährhaus und Schuppen",
     2
    ]
   ]
  }
 },
 "nadir": {
  "name": "Nadir",
  "art": "krater",
  "seed": "Nadir|719",
  "titel": "Hinter der Wand",
  "ort": "Dock 3, Zyklus 412, Notbeleuchtung",
  "sel": "kern",
  "tat": "Ich löse die Abdeckung und sehe hinein.",
  "probe": "Technik 15 gegen 13, gelungen",
  "wahl": [
   "Den Kern einstecken",
   "Ilka nach dem Zeichen fragen",
   "Zur Kuppelstadt aufbrechen"
  ],
  "g": [
   "Du folgst der [[drohne|Wartungsdrohne]] in den Schacht unter [[dock|Dock 3]]. Die Notlampen flackern, und hinter der Wand schlägt etwas im Takt eines Herzens.",
   "Dahinter liegt der [[kern|Navigationskern]] der [[boje|Leitboje]], noch warm. In das Gehäuse ist ein Zeichen graviert, das du von der Schleuse der [[kuppel|Kuppelstadt]] kennst.",
   "„Steck ihn zurück“, sagt [[ilka|Ilka Voss]] über Funk. „Das [[syndikat|Lotsensyndikat]] hat ihn nicht verloren. Sie haben ihn versteckt.“"
  ],
  "orte": [
   [
    "dock",
    "Dock 3",
    "hafen"
   ],
   [
    "kuppel",
    "Kuppelstadt",
    "stadt"
   ],
   [
    "x1",
    "Tiefbohrung",
    "ruine"
   ],
   [
    "x2",
    "Funkfeuer",
    "gipfel"
   ],
   [
    "x3",
    "Station Nadir",
    "stadt"
   ],
   [
    "x4",
    "Glasfeld",
    "ruine"
   ]
  ],
  "eintraege": {
   "kern": {
    "n": "Navigationskern",
    "t": "g",
    "k": 4,
    "m": 9,
    "neu": 1,
    "rang": "Einzigartig",
    "kurz": "Herzstück der [[boje|Leitboje]], gefunden hinter einer Wand in [[dock|Dock 3]].",
    "werte": [
     [
      "Masse",
      "4 Kilogramm"
     ],
     [
      "Zustand",
      "Läuft, obwohl kein Strom anliegt"
     ],
     [
      "Zeichen",
      "Marke des [[syndikat|Lotsensyndikats]]"
     ],
     [
      "Wirkung",
      "Zeigt Routen, die in keiner Karte stehen"
     ]
    ],
    "fakten": [
     [
      "War hinter der Wandverkleidung verschraubt",
      "gesehen"
     ],
     [
      "Das [[syndikat|Syndikat]] hat ihn selbst versteckt",
      "sagt Ilka"
     ],
     [
      "Er wurde gestohlen",
      "sagt das Syndikat"
     ]
    ],
    "offen": "Woher nimmt er seine Energie?"
   },
   "boje": {
    "n": "Leitboje",
    "t": "g",
    "k": 5,
    "m": 8,
    "rang": "Stumm",
    "kurz": "Weist Schiffen den Weg durch den Staubring. Seit drei Zyklen sendet sie nicht mehr.",
    "werte": [
     [
      "Standort",
      "Umlaufbahn über [[dock|Dock 3]]"
     ],
     [
      "Fehlt",
      "[[kern|Navigationskern]], inzwischen gefunden"
     ]
    ],
    "fakten": [
     [
      "Das letzte Signal war kein Code, sondern ein Rhythmus",
      "gesehen"
     ]
    ],
    "offen": "Wer hat sie gebaut?"
   },
   "ilka": {
    "n": "Ilka Voss",
    "t": "p",
    "k": 5,
    "m": 8,
    "rang": "Vorsichtig",
    "kurz": "Leitet [[dock|Dock 3]] fast allein. Sie weiss mehr, als sie funkt.",
    "werte": [
     [
      "Rolle",
      "Dockmeisterin"
     ],
     [
      "Früher",
      "Pilotin im [[syndikat|Lotsensyndikat]]"
     ]
    ],
    "fakten": [
     [
      "Wusste, wo der [[kern|Kern]] lag",
      "gesehen"
     ]
    ],
    "offen": "Warum hat sie geschwiegen?"
   },
   "syndikat": {
    "n": "Lotsensyndikat",
    "t": "f",
    "k": 4,
    "m": 11,
    "rang": "Misstrauisch",
    "kurz": "Verkauft sichere Routen durch den Staubring. Ohne [[boje|Leitboje]] verkauft es mehr davon.",
    "werte": [
     [
      "Sitz",
      "[[kuppel|Kuppelstadt]]"
     ],
     [
      "Anspruch",
      "Alleinrecht auf alle Routen"
     ]
    ],
    "fakten": [
     [
      "Meldete den [[kern|Kern]] als gestohlen",
      "gehört"
     ]
    ],
    "offen": "Wem gehört das Syndikat?"
   },
   "drohne": {
    "n": "Wartungsdrohne",
    "t": "w",
    "k": 3,
    "m": 6,
    "rang": "Eigensinnig",
    "kurz": "Sollte längst abgeschaltet sein. Sie lebt in den Schächten von [[dock|Dock 3]].",
    "werte": [
     [
      "Grösse",
      "Wie eine Katze"
     ],
     [
      "Verhalten",
      "Sammelt warme Dinge"
     ]
    ],
    "fakten": [
     [
      "Hat dich zum [[kern|Kern]] geführt",
      "gesehen"
     ]
    ],
    "offen": "Wer gibt ihr Befehle?"
   },
   "dock": {
    "n": "Dock 3",
    "t": "o",
    "k": 6,
    "m": 9,
    "rang": "Besucht",
    "kurz": "Letzter offener Anlegeplatz am Kraterrand. Seit die [[boje|Leitboje]] schweigt, landet hier niemand mehr.",
    "werte": [
     [
      "Lage",
      "Nördlicher Kraterrand"
     ],
     [
      "Leitung",
      "[[ilka|Ilka Voss]]"
     ]
    ],
    "fakten": [
     [
      "Hinter den Wänden liegt ein älteres Dock",
      "gesehen"
     ]
    ],
    "offen": "Wer hat hier vor euch gebaut?"
   },
   "kuppel": {
    "n": "Kuppelstadt",
    "t": "o",
    "k": 2,
    "m": 8,
    "rang": "Besucht",
    "kurz": "Sitz des [[syndikat|Lotsensyndikats]], unter drei gesprungenen Kuppeln.",
    "werte": [
     [
      "Herr",
      "[[syndikat|Lotsensyndikat]]"
     ]
    ],
    "fakten": [
     [
      "Die Schleuse trägt dasselbe Zeichen wie der [[kern|Kern]]",
      "gesehen"
     ]
    ],
    "offen": "Was liegt unter der dritten Kuppel?"
   },
   "stille": {
    "n": "Die Grosse Stille",
    "t": "e",
    "k": 3,
    "m": 12,
    "rang": "Vor vierzig Jahren",
    "kurz": "Elf Tage, in denen auf Nadir kein einziges Gerät sendete.",
    "werte": [
     [
      "Dauer",
      "Elf Tage"
     ]
    ],
    "fakten": [
     [
      "Danach war die Zeit auf allen Uhren gleich falsch",
      "gehört"
     ]
    ],
    "offen": "Was hat in dieser Zeit zugehört?"
   }
  },
  "tag": "Zyklus 412",
  "folgen": [
   {
    "tat": "Ich stecke den Kern ein.",
    "text": [
     "Der [[kern|Navigationskern]] wird in deiner Tasche nicht kälter. Dein Anzug meldet eine Route, die du nie eingegeben hast.",
     "Die [[drohne|Wartungsdrohne]] folgt dir jetzt."
    ],
    "gepaeck": [
     "Navigationskern",
     1,
     "4 Kilogramm",
     "Läuft ohne Strom.",
     "kern"
    ],
    "oeffne": "gepaeck",
    "hinweis": "Neu im Gepäck: Navigationskern"
   },
   {
    "tat": "Ich frage Ilka, was das Zeichen bedeutet.",
    "probe": "Überzeugen 17 gegen 14, gelungen",
    "text": [
     "Rauschen. Dann [[ilka|Ilka Voss]]: „Das ist die Marke der [[erste|ersten Mannschaft]]. Offiziell gab es die nie.“",
     "„Sie haben am [[ort:x4|Glasfeld]] gegraben. Geh da nicht allein hin.“"
    ],
    "ort": "x4",
    "neu": "erste",
    "oeffne": "karte",
    "hinweis": "Neuer Ort auf der Karte: Glasfeld"
   },
   {
    "tat": "Ich breche zur Kuppelstadt auf.",
    "text": [
     "Der Rover kriecht am Kraterrand entlang. Über der [[kuppel|Kuppelstadt]] blinkt ein Licht, das auf keiner Frequenz sendet.",
     "Hinter dir geht in [[dock|Dock 3]] die Notbeleuchtung aus."
    ],
    "reise": "kuppel",
    "fakt": [
     "kuppel",
     "Über der Stadt blinkt ein Licht ohne Sender"
    ],
    "oeffne": "karte",
    "hinweis": "Du bist unterwegs zur Kuppelstadt"
   }
  ],
  "neu": {
   "erste": {
    "n": "Die erste Mannschaft",
    "t": "f",
    "k": 1,
    "m": 9,
    "neu": 1,
    "rang": "Gerücht",
    "kurz": "Soll auf Nadir gewesen sein, bevor es Aufzeichnungen gab.",
    "werte": [
     [
      "Spuren",
      "[[ort:x4|Glasfeld]]"
     ]
    ],
    "fakten": [
     [
      "Der [[kern|Kern]] trägt ihre Marke",
      "sagt Ilka"
     ]
    ],
    "offen": "Wohin sind sie gegangen?"
   }
  },
  "gepaeck": [
   [
    "Handlampe",
    1,
    "",
    "Ladung für neun Stunden."
   ],
   [
    "Dichtband",
    2,
    "",
    "Hält fast alles, ausser Versprechen."
   ],
   [
    "Notration",
    3,
    "",
    "Geschmack: ja."
   ],
   [
    "Dockmarke",
    1,
    "",
    "Zugang zu [[dock|Dock 3]]."
   ]
  ],
  "aufgabe": [
   "Das Schweigen der Leitboje",
   [
    [
     "Den Navigationskern finden",
     1
    ],
    [
     "Herausfinden, wem das Zeichen gehört",
     0
    ],
    [
     "Die Boje wieder senden lassen",
     0
    ]
   ]
  ],
  "chronik": [
   [
    "Zyklus 409",
    "Landung an [[dock|Dock 3]]. Niemand antwortet."
   ],
   [
    "Zyklus 411",
    "Das [[syndikat|Syndikat]] meldet den Kern als gestohlen."
   ],
   [
    "Zyklus 412",
    "Die [[drohne|Wartungsdrohne]] will dir etwas zeigen."
   ]
  ],
  "kap": {
   "ilka": [
    [
     "Als Dockmeisterin",
     2
    ],
    [
     "Ihre Zeit beim Syndikat",
     1
    ],
    [
     "Funksprüche",
     4
    ]
   ],
   "dock": [
    [
     "Der Anlegeplatz",
     2
    ],
    [
     "Hinter den Wänden",
     1
    ]
   ]
  }
 },
 "staub": {
  "name": "Staubmeile",
  "karg": true,
  "art": "gebirge",
  "seed": "Staubmeile|356",
  "titel": "Unter dem Sand",
  "ort": "Alte Pumpstation, Tag 12, Sandsturm",
  "sel": "ventil",
  "tat": "Ich stemme die Tür auf.",
  "probe": "Kraft 15 gegen 13, gelungen",
  "wahl": [
   "Das Ventil einstecken",
   "Mara nach dem Zeichen fragen",
   "Nach Letzthalt aufbrechen"
  ],
  "g": [
   "Du folgst der Fährte des [[laeufer|Staubläufers]] bis zur alten [[pumpe|Pumpstation]]. Der Wind hat die Tür zugeweht, und darunter riecht es nach Wasser. Frischem Wasser.",
   "Im Sand liegt das [[ventil|Hauptventil]] des [[brunnen|Tiefbrunnens]], schwerer, als es sein dürfte. In das Metall ist ein Zeichen geschlagen, das du vom Tor in [[halt|Letzthalt]] kennst.",
   "„Lass es liegen“, sagt [[mara|Mara Quill]] hinter dir. „Die [[wacht|Wasserwacht]] hat es nicht verloren. Sie hat es vergraben.“"
  ],
  "orte": [
   [
    "pumpe",
    "Pumpstation",
    "ruine"
   ],
   [
    "halt",
    "Letzthalt",
    "stadt"
   ],
   [
    "x1",
    "Roter Zahn",
    "gipfel"
   ],
   [
    "x2",
    "Schrottfeld",
    "ruine"
   ],
   [
    "x3",
    "Salzpfanne",
    "hafen"
   ],
   [
    "x4",
    "Galgenhügel",
    "gipfel"
   ]
  ],
  "eintraege": {
   "ventil": {
    "n": "Hauptventil",
    "t": "g",
    "k": 4,
    "m": 9,
    "neu": 1,
    "rang": "Einzigartig",
    "kurz": "Gusseisernes Rad vom [[brunnen|Tiefbrunnen]], ausgegraben in der alten [[pumpe|Pumpstation]].",
    "werte": [
     [
      "Gewicht",
      "11 Pfund, in der Hand das Doppelte"
     ],
     [
      "Zustand",
      "Kein Rost, trotz allem"
     ],
     [
      "Zeichen",
      "Marke der [[wacht|Wasserwacht]]"
     ],
     [
      "Wirkung",
      "Öffnet, was die Wacht verschlossen hat"
     ]
    ],
    "fakten": [
     [
      "Lag eine Armlänge tief, in Öltuch gewickelt",
      "gesehen"
     ],
     [
      "Die [[wacht|Wacht]] hat es selbst vergraben",
      "sagt Mara"
     ],
     [
      "Es wurde gestohlen",
      "sagt die Wacht"
     ]
    ],
    "offen": "Wer hat das Zeichen eingeschlagen?"
   },
   "brunnen": {
    "n": "Tiefbrunnen",
    "t": "o",
    "k": 5,
    "m": 8,
    "rang": "Trocken",
    "kurz": "Hat drei Siedlungen versorgt. Seit das [[ventil|Hauptventil]] fehlt, kommt nur noch Luft.",
    "werte": [
     [
      "Tiefe",
      "Mehr Seil, als ihr habt"
     ],
     [
      "Fehlt",
      "[[ventil|Hauptventil]], inzwischen gefunden"
     ]
    ],
    "fakten": [
     [
      "Nachts hört man unten Wasser",
      "gehört"
     ]
    ],
    "offen": "Wohin fliesst es jetzt?"
   },
   "mara": {
    "n": "Mara Quill",
    "t": "p",
    "k": 5,
    "m": 8,
    "rang": "Vorsichtig",
    "kurz": "Hütet die [[pumpe|Pumpstation]], obwohl dort nichts mehr pumpt.",
    "werte": [
     [
      "Rolle",
      "Mechanikerin"
     ],
     [
      "Früher",
      "Bei der [[wacht|Wasserwacht]]"
     ]
    ],
    "fakten": [
     [
      "Wusste, wo das [[ventil|Ventil]] lag",
      "gesehen"
     ]
    ],
    "offen": "Warum hat sie geschwiegen?"
   },
   "wacht": {
    "n": "Wasserwacht",
    "t": "f",
    "k": 4,
    "m": 11,
    "rang": "Misstrauisch",
    "kurz": "Verteilt das Wasser und verdient daran, dass es knapp bleibt.",
    "werte": [
     [
      "Sitz",
      "[[halt|Letzthalt]]"
     ],
     [
      "Anspruch",
      "Jeder Tropfen im Umkreis von drei Tagen"
     ]
    ],
    "fakten": [
     [
      "Meldete das [[ventil|Ventil]] als gestohlen",
      "gehört"
     ]
    ],
    "offen": "Wie voll sind ihre Speicher wirklich?"
   },
   "laeufer": {
    "n": "Staubläufer",
    "t": "w",
    "k": 3,
    "m": 6,
    "rang": "Harmlos",
    "kurz": "Mageres Tier mit zu vielen Beinen. Es findet Wasser, bevor du es riechst.",
    "werte": [
     [
      "Grösse",
      "Wie ein Hund, flacher"
     ],
     [
      "Frisst",
      "Alles Feuchte"
     ]
    ],
    "fakten": [
     [
      "Hat dich zur [[pumpe|Pumpstation]] geführt",
      "gesehen"
     ]
    ],
    "offen": "Wovor läuft er davon?"
   },
   "pumpe": {
    "n": "Pumpstation",
    "t": "o",
    "k": 6,
    "m": 9,
    "rang": "Besucht",
    "kurz": "Halb im Sand versunken. [[mara|Mara Quill]] hält sie in Schuss.",
    "werte": [
     [
      "Lage",
      "Westlich von [[halt|Letzthalt]]"
     ],
     [
      "Zustand",
      "Ausser Betrieb"
     ]
    ],
    "fakten": [
     [
      "Unter dem Boden liegt ein zweiter Raum",
      "gesehen"
     ]
    ],
    "offen": "Wer hat hier zuletzt gearbeitet?"
   },
   "halt": {
    "n": "Letzthalt",
    "t": "o",
    "k": 2,
    "m": 8,
    "rang": "Besucht",
    "kurz": "Sitz der [[wacht|Wasserwacht]]. Das Tor geht nur bei Sonnenaufgang auf.",
    "werte": [
     [
      "Herr",
      "[[wacht|Wasserwacht]]"
     ]
    ],
    "fakten": [
     [
      "Das Tor trägt dasselbe Zeichen wie das [[ventil|Ventil]]",
      "gesehen"
     ]
    ],
    "offen": "Was steht auf den überstrichenen Schildern?"
   },
   "regen": {
    "n": "Der Letzte Regen",
    "t": "e",
    "k": 3,
    "m": 12,
    "rang": "Vor vierzig Jahren",
    "kurz": "Eine Woche Regen, nach der nie wieder einer fiel.",
    "werte": [
     [
      "Dauer",
      "Sieben Tage"
     ]
    ],
    "fakten": [
     [
      "Das Wasser war warm und schmeckte nach Eisen",
      "gehört"
     ]
    ],
    "offen": "Was kam mit dem Regen herunter?"
   }
  },
  "tag": "Tag 12, Sturm",
  "folgen": [
   {
    "tat": "Ich stecke das Ventil ein.",
    "text": [
     "Das [[ventil|Hauptventil]] zieht deinen Rucksack nach unten. Irgendwo tief unter dir gluckert es, einmal, wie eine Antwort.",
     "[[mara|Mara]] flucht leise und lädt nach."
    ],
    "gepaeck": [
     "Hauptventil",
     1,
     "11 Pfund",
     "Kein Rost, trotz allem.",
     "ventil"
    ],
    "oeffne": "gepaeck",
    "hinweis": "Neu im Gepäck: Hauptventil"
   },
   {
    "tat": "Ich zeige Mara das Zeichen.",
    "probe": "Überzeugen 17 gegen 14, gelungen",
    "text": [
     "[[mara|Mara Quill]] spuckt in den Sand. „Das ist vom [[graeber|Brunnengräber]]. Dem haben sie dafür die Hände genommen.“",
     "„Liegt am [[ort:x4|Galgenhügel]]. Oder sitzt da. Kommt drauf an, wen du fragst.“"
    ],
    "ort": "x4",
    "neu": "graeber",
    "oeffne": "karte",
    "hinweis": "Neuer Ort auf der Karte: Galgenhügel"
   },
   {
    "tat": "Ich breche nach Letzthalt auf.",
    "text": [
     "Bis [[halt|Letzthalt]] ist es eine halbe Nacht. Am Tor stehen zwei Wachen mehr als sonst, und keine sieht dich an.",
     "Der Sturm deckt die [[pumpe|Pumpstation]] hinter dir wieder zu."
    ],
    "reise": "halt",
    "fakt": [
     "halt",
     "Am Tor stehen doppelt so viele Wachen wie sonst"
    ],
    "oeffne": "karte",
    "hinweis": "Du bist unterwegs nach Letzthalt"
   }
  ],
  "neu": {
   "graeber": {
    "n": "Der Brunnengräber",
    "t": "p",
    "k": 1,
    "m": 7,
    "neu": 1,
    "rang": "Gerücht",
    "kurz": "Hat den [[brunnen|Tiefbrunnen]] gegraben und dafür bezahlt.",
    "werte": [
     [
      "Aufenthalt",
      "[[ort:x4|Galgenhügel]], so oder so"
     ]
    ],
    "fakten": [
     [
      "Das Zeichen auf dem [[ventil|Ventil]] ist seins",
      "sagt Mara"
     ]
    ],
    "offen": "Lebt er noch?"
   }
  },
  "gepaeck": [
   [
    "Feldflasche",
    1,
    "",
    "Halb voll, warm."
   ],
   [
    "Patronen",
    6,
    "",
    "Sechs sind nicht viele."
   ],
   [
    "Dörrfleisch",
    3,
    "",
    "Von etwas mit Beinen."
   ],
   [
    "Passierschein",
    1,
    "",
    "Für [[halt|Letzthalt]], abgelaufen."
   ]
  ],
  "aufgabe": [
   "Wem gehört das Wasser?",
   [
    [
     "Das Hauptventil finden",
     1
    ],
    [
     "Herausfinden, wem das Zeichen gehört",
     0
    ],
    [
     "Den Brunnen öffnen",
     0
    ]
   ]
  ],
  "chronik": [
   [
    "Tag 9",
    "Der [[brunnen|Tiefbrunnen]] gibt nur noch Luft."
   ],
   [
    "Tag 11",
    "Die [[wacht|Wasserwacht]] meldet das Ventil als gestohlen."
   ],
   [
    "Tag 12",
    "Ein [[laeufer|Staubläufer]] riecht etwas."
   ]
  ],
  "kap": {
   "mara": [
    [
     "Als Mechanikerin",
     2
    ],
    [
     "Ihre Zeit bei der Wacht",
     1
    ],
    [
     "Eure Gespräche",
     3
    ]
   ],
   "pumpe": [
    [
     "Der Schuppen",
     1
    ],
    [
     "Unter dem Boden",
     2
    ]
   ]
  }
 }
};
