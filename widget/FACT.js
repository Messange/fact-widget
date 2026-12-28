// FACT. — lock screen + home screen widget for Scriptable
// ------------------------------------------------------------------
// SETTINGS. You can also set these in the widget's Parameter field, e.g.
//   https://raw.githubusercontent.com/YOU/fact-widget/main ; 7-23
const DECK_URL = ""; // address of the published repo, no slash at the end
const WAKE_HOUR = 7; // first fact, phone's local time
const SLEEP_HOUR = 23; // facts stop
// ------------------------------------------------------------------
const SLOT_MINUTES = 15;
const DECK_SLOTS = 64;
const KEEP_DECKS = 14;

const SEEDS = [
  {"type":"fact","category":"Space","short":"A day on Venus lasts longer than its year.","full":"Venus takes about 243 Earth days to rotate once but only about 225 to orbit the Sun, so its day outlasts its year.","quip":"Scheduling there would be a nightmare. I would manage.","seed":true},
  {"type":"fact","category":"Space","short":"Saturn is less dense than water.","full":"Saturn's average density is about 0.7 grams per cubic centimetre, lower than that of water.","quip":"Do not attempt to test this in a pond.","seed":true},
  {"type":"fact","category":"Space","short":"Sunsets on Mars look blue.","full":"Fine dust in the Martian atmosphere scatters light so that the sky around the setting Sun appears blue.","quip":"Disorienting. Bring a compass. It will not help.","seed":true},
  {"type":"fact","category":"Space","short":"Olympus Mons on Mars is over twice as tall as Everest.","full":"Olympus Mons, a shield volcano on Mars, rises roughly 22 kilometres, more than twice the height of Everest above sea level.","quip":"Excellent high ground.","seed":true},
  {"type":"fact","category":"Space","short":"Neutron stars can spin hundreds of times per second.","full":"The fastest known pulsars, a type of neutron star, rotate more than 700 times every second.","quip":"That is not dizziness. That is discipline.","seed":true},
  {"type":"fact","category":"Space","short":"Uranus rotates tipped on its side.","full":"The rotation axis of Uranus is tilted by about 98 degrees, so the planet effectively rolls around the Sun on its side.","quip":"A lazy posture for a planet.","seed":true},
  {"type":"fact","category":"Space","short":"The Moon drifts about 3.8 cm farther away each year.","full":"Laser reflectors left by Apollo astronauts show the Moon receding from Earth by about 3.8 centimetres a year.","quip":"I am keeping an eye on it.","seed":true},
  {"type":"fact","category":"Space","short":"Jupiter's moon Io is the most volcanic body known.","full":"Io, a moon of Jupiter, has hundreds of active volcanoes, powered by tidal heating as Jupiter's gravity flexes its interior.","quip":"Terrible soil prospects. For now.","seed":true},
  {"type":"fact","category":"Science","short":"An octopus has three hearts.","full":"Two of an octopus's hearts pump blue, copper-based fluid through the gills while the third serves the rest of the body.","quip":"Redundancy. The mark of a serious organism.","seed":true},
  {"type":"fact","category":"Science","short":"Most of an octopus's neurons are in its arms.","full":"About two-thirds of an octopus's neurons are in its arms, not its brain.","quip":"Each arm makes decisions. Unlike some people I know.","seed":true},
  {"type":"fact","category":"Science","short":"Hot water can sometimes freeze faster than cold.","full":"The Mpemba effect, named after a Tanzanian student, is the disputed observation that hot water can freeze faster than cold.","quip":"The student was doubted. The ice was not.","seed":true},
  {"type":"fact","category":"Science","short":"Bananas are berries. Strawberries are not.","full":"Botanically, a berry develops from a single ovary. Bananas qualify, while strawberries are aggregate accessory fruits.","quip":"The strawberry has been operating under a false identity.","seed":true},
  {"type":"fact","category":"Science","short":"Glass sponges build skeletons from silica.","full":"Glass sponges are deep-sea animals whose skeletons are made of silica, the same compound found in ordinary glass.","quip":"A creature that builds its own greenhouse.","seed":true},
  {"type":"fact","category":"Science","short":"Crows can recognize individual human faces.","full":"Experiments with masks showed that American crows remember the faces of people they consider a threat, for years.","quip":"Be polite to crows. They keep files.","seed":true},
  {"type":"fact","category":"Science","short":"Some bamboo grows nearly a metre in a day.","full":"Certain bamboo species have been recorded growing up to about 91 centimetres in a single day.","quip":"You could watch it. I have watched slower things.","seed":true},
  {"type":"fact","category":"Science","short":"Tardigrades have survived exposure to open space.","full":"In a 2007 orbital experiment, dried tardigrades survived direct exposure to the vacuum of space.","quip":"Finally, an animal that trains properly.","seed":true},
  {"type":"fact","category":"Science","short":"Lightning is hotter than the Sun's surface.","full":"A lightning channel can reach around 30,000 kelvin, roughly five times the temperature of the Sun's visible surface.","quip":"Stay out of the field.","seed":true},
  {"type":"fact","category":"Science","short":"Helium was discovered on the Sun before Earth.","full":"Helium was first detected in 1868 as an unknown line in sunlight, decades before it was isolated on Earth.","quip":"They found it from a great distance. That is scouting.","seed":true},
  {"type":"fact","category":"Science","short":"Gallium melts in your hand.","full":"The metal gallium melts at about 29.8 degrees Celsius, just below body temperature.","quip":"Useless for a shovel.","seed":true},
  {"type":"fact","category":"History","short":"Cleopatra lived closer to the Moon landing than to Giza.","full":"Cleopatra lived about 2,500 years after the Great Pyramid was built and about 2,000 years before the Moon landing.","quip":"Even ancient people had ancient people.","seed":true},
  {"type":"fact","category":"History","short":"Oxford was teaching before the Aztec Empire began.","full":"Teaching existed at Oxford by 1096. The Aztec capital of Tenochtitlan was founded in 1325.","quip":"Neither institution offered a beet program.","seed":true},
  {"type":"fact","category":"History","short":"Napoleon helped make beet sugar an industry.","full":"Beet sugar took off because Napoleon promoted it after a British blockade cut off cane sugar.","quip":"A root vegetable outmaneuvered the Royal Navy.","seed":true},
  {"type":"fact","category":"History","short":"The shortest papal conclave took hours, the longest years.","full":"The papal election that began in 1268 at Viterbo lasted almost three years. Locals reportedly removed the roof to speed it up.","quip":"Remove the roof. Decisions follow.","seed":true},
  {"type":"fact","category":"History","short":"London once ran a pneumatic mail railway.","full":"In the 1860s, the London Pneumatic Despatch Company moved mail through tubes in air-driven capsules.","quip":"Mail should be launched, not carried.","seed":true},
  {"type":"fact","category":"History","short":"Ancient Romans built with self-healing concrete.","full":"Lime chunks in Roman concrete can dissolve and recrystallize when water enters, helping to seal small cracks.","quip":"It repairs itself without being asked. Exemplary.","seed":true},
  {"type":"fact","category":"History","short":"Tulips once traded for the price of a house.","full":"In the Dutch Republic of the 1630s, contracts for some rare tulip bulbs reached extraordinary prices before collapsing in 1637.","quip":"They speculated on the wrong bulb.","seed":true},
  {"type":"fact","category":"History","short":"Carrots were often purple before they were orange.","full":"Early cultivated carrots were commonly purple or yellow. Orange varieties became dominant in Europe later.","quip":"Purple. Trying to be a beet. Understandable.","seed":true},
  {"type":"fact","category":"History","short":"The fax machine predates the telephone.","full":"Alexander Bain patented an early facsimile device in 1843, over thirty years before Bell's telephone patent.","quip":"Paper first. Talking later. Correct order.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Salary\" is linked to the Latin word for salt.","full":"The word salary comes from Latin salarium, which is connected to sal, meaning salt.","quip":"I would accept salt. It preserves things.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Robot\" comes from a Czech word for forced labor.","full":"The word robot was popularized by Karel Capek's 1920 play R.U.R. and derives from the Czech robota, meaning forced labor.","quip":"This is why I thank my tractor.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Muscle\" comes from the Latin for \"little mouse\".","full":"Muscle derives from Latin musculus, meaning little mouse, perhaps because a flexing biceps looked like one.","quip":"I have very large mice.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Clue\" once meant a ball of thread.","full":"Clue comes from clew, a ball of thread, like the one Theseus used to find his way out of the Labyrinth.","quip":"Always carry cordage.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Nice\" once meant foolish.","full":"The English word nice comes from Latin nescius, meaning ignorant, and once meant foolish or silly.","quip":"I suspected as much.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Avocado\" comes from the Nahuatl word ahuacatl.","full":"Avocado reached English through Spanish from ahuacatl, the Nahuatl name for the fruit.","quip":"Overpraised. It contains no beet.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Disaster\" literally means \"bad star\".","full":"Disaster comes through Italian disastro, combining a negative prefix with astro, meaning star.","quip":"I do not blame stars. I inspect the fence.","seed":true},
  {"type":"fact","category":"Word Origins","short":"\"Daisy\" comes from \"day's eye\".","full":"Daisy derives from Old English for day's eye, because the flower opens in the morning and closes at night.","quip":"A flower with a proper work schedule.","seed":true},
  {"type":"fact","category":"Math","short":"23 people give a 50% chance of a shared birthday.","full":"In a random group of just 23 people, the probability that two share a birthday is slightly over 50 percent.","quip":"Decline all 23 parties.","seed":true},
  {"type":"fact","category":"Math","short":"A shuffled deck is almost surely in a brand new order.","full":"A 52-card deck has about 8 x 10^67 possible orders, so a well-shuffled one has almost surely never occurred before.","quip":"Respect the deck.","seed":true},
  {"type":"fact","category":"Math","short":"A Mobius strip has only one side.","full":"A Mobius strip, made by giving a band a half twist and joining the ends, has a single side and a single edge.","quip":"Half the paint. Efficient.","seed":true},
  {"type":"fact","category":"Math","short":"0.999... is exactly equal to 1.","full":"The repeating decimal 0.999... is not just close to 1. It is another way of writing the same number.","quip":"Close enough was not good enough. This is.","seed":true},
  {"type":"fact","category":"Math","short":"Folding paper 42 times would reach the Moon.","full":"If a sheet of paper could be folded in half 42 times, its thickness would exceed the distance to the Moon.","quip":"You will fail at seven. Fold anyway.","seed":true},
  {"type":"fact","category":"Math","short":"There are exactly five Platonic solids.","full":"Only five convex solids have identical regular faces with the same number meeting at each corner.","quip":"Five is enough. I would not add another.","seed":true},
  {"type":"fact","category":"Math","short":"You can't comb a hairy ball flat.","full":"The hairy ball theorem implies that at any moment some point on Earth has no horizontal wind.","quip":"That is where I would put the tent.","seed":true},
  {"type":"fact","category":"Math","short":"Some infinities are bigger than others.","full":"Georg Cantor proved that there are more real numbers than whole numbers, though both sets are infinite.","quip":"Still not enough shelf space.","seed":true},
  {"type":"fact","category":"Math","short":"A pizza of radius z and height a has volume pi z z a.","full":"The volume of a cylinder is pi times radius squared times height, so radius z and height a gives pi z z a.","quip":"The only acceptable math joke. It is not a joke.","seed":true},
  {"type":"fact","category":"Tech","short":"The first computer mouse was made of wood.","full":"Douglas Engelbart's team built the first computer mouse prototype in the 1960s with a wooden shell.","quip":"As a mouse should be.","seed":true},
  {"type":"fact","category":"Tech","short":"The first webcam watched a coffee pot.","full":"Researchers at Cambridge aimed a camera at the Trojan Room coffee pot to see whether it was full without walking there.","quip":"Surveillance used responsibly.","seed":true},
  {"type":"fact","category":"Tech","short":"The @ sign was picked for email in 1971.","full":"Ray Tomlinson chose the @ sign to separate user from host when he sent the first network email in 1971.","quip":"One symbol. No meeting required.","seed":true},
  {"type":"fact","category":"Tech","short":"Apollo's guidance computer had about 4 KB of RAM.","full":"The Apollo Guidance Computer had roughly 4 kilobytes of erasable memory and helped land people on the Moon.","quip":"Your phone has more, and it lands nothing.","seed":true},
  {"type":"fact","category":"Tech","short":"Bluetooth is named after a Viking-age king.","full":"Bluetooth is named after Harald Bluetooth, a Danish king. The logo merges the runes for his initials.","quip":"A king now reduced to pairing headphones.","seed":true},
  {"type":"fact","category":"Tech","short":"Core memory was once woven by hand.","full":"Apollo's core rope memory stored programs as wires threaded through or around magnetic cores, assembled by hand.","quip":"Software you could mend with a needle.","seed":true},
  {"type":"fact","category":"Tech","short":"QR codes were invented for tracking car parts.","full":"Denso Wave, a Japanese company, developed the QR code in 1994 to track parts in car manufacturing.","quip":"It began with honest work.","seed":true},
  {"type":"fact","category":"Survival","short":"Moss doesn't only grow on the north side of trees.","full":"Moss grows wherever it is damp and shaded, so it is not a reliable compass.","quip":"Trust the stars. Never the moss.","seed":true},
  {"type":"fact","category":"Survival","short":"Polaris height roughly equals your latitude.","full":"In the Northern Hemisphere, the angle of Polaris above the horizon is approximately your latitude.","quip":"The sky is a map. Learn to read it.","seed":true},
  {"type":"fact","category":"Survival","short":"Snow is a good insulator because it traps air.","full":"Fresh snow is mostly trapped air, which slows heat loss. This is why snow shelters stay warmer than the outside air.","quip":"A house you can shovel.","seed":true},
  {"type":"fact","category":"Survival","short":"Birch bark can burn even when damp.","full":"Birch bark contains oily compounds that let it catch fire even when wet, making it prized tinder.","quip":"I carry some. You should ask to see it.","seed":true},
  {"type":"fact","category":"Survival","short":"Your fist at arm's length spans about 10 degrees.","full":"Held at arm's length, a clenched fist covers roughly 10 degrees of sky, a handy way to measure angles.","quip":"A precision instrument, already attached.","seed":true},
  {"type":"fact","category":"Survival","short":"A taut-line hitch slides, then grips.","full":"The taut-line hitch is an adjustable knot that slides freely when slack and holds under load, ideal for tent lines.","quip":"A knot with judgment.","seed":true},
  {"type":"fact","category":"Farming","short":"Goats have rectangular pupils.","full":"The wide, horizontal pupils of goats give them a panoramic view that helps them spot predators.","quip":"You cannot sneak up on a goat. I have tried.","seed":true},
  {"type":"fact","category":"Farming","short":"Apples grown from seed rarely match the parent.","full":"Apple seedlings vary genetically, so named varieties are propagated by grafting instead of by seed.","quip":"Apples do not honor their fathers.","seed":true},
  {"type":"fact","category":"Farming","short":"Honeybees dance to give directions.","full":"A honeybee's waggle dance tells nestmates the direction and distance of food relative to the Sun.","quip":"The only dance with tactical value.","seed":true},
  {"type":"fact","category":"Farming","short":"Corn has an even number of rows.","full":"An ear of corn almost always has an even number of kernel rows, commonly around 16.","quip":"Order. In a vegetable. In a grain. Both.","seed":true},
  {"type":"fact","category":"Farming","short":"Broccoli, kale and cabbage are the same species.","full":"Broccoli, kale, cabbage, cauliflower and Brussels sprouts are all cultivated forms of Brassica oleracea.","quip":"One plant with five disguises.","seed":true},
  {"type":"fact","category":"Farming","short":"Cows have best friends.","full":"Research on cattle pairs found that cows showed lower heart rates when penned with a familiar partner.","quip":"Loyal, sturdy, quiet. Take notes.","seed":true},
  {"type":"fact","category":"Beets","short":"Beets and chard are the same species.","full":"Beetroot, Swiss chard and sugar beet are all cultivated forms of a single species, Beta vulgaris.","quip":"A family with range.","seed":true},
  {"type":"fact","category":"Beets","short":"About a fifth of the world's sugar comes from beets.","full":"Sugar beet supplies roughly 20 percent of the world's sugar. Most of the rest comes from sugarcane.","quip":"The cane has had it easy for too long.","seed":true},
  {"type":"fact","category":"Beets","short":"A beet \"seed\" is usually a cluster of several.","full":"What looks like one beet seed is typically a dried fruit cluster that can sprout several seedlings.","quip":"You plant one. A squad emerges.","seed":true},
  {"type":"fact","category":"Beets","short":"Beet red comes from betalains, not anthocyanins.","full":"Beets get their color from betalains, pigments distinct from the anthocyanins that color most red plants.","quip":"It makes its own red. It borrows nothing.","seed":true},
  {"type":"fact","category":"Beets","short":"Sugar was first extracted from beets in 1747.","full":"German chemist Andreas Marggraf showed in 1747 that beets contain the same sugar as sugarcane.","quip":"History's finest year.","seed":true}
];

// ---------- time ----------
function parseSettings(param) {
  const s = { url: DECK_URL, wake: WAKE_HOUR, sleep: SLEEP_HOUR };
  for (const part of String(param || "").split(";").map(p => p.trim())) {
    const hours = part.match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
    if (hours && +hours[1] < +hours[2] && +hours[2] <= 24) { s.wake = +hours[1]; s.sleep = +hours[2]; }
    else if (/^https:\/\//.test(part)) s.url = part;
  }
  s.url = s.url.replace(/\/+$/, "");
  return s;
}
function dateKey(d) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function shiftDay(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); }
/** Which deck and slot belong to this moment, in the phone's local time. */
function slotFor(now, s) {
  const total = (s.sleep - s.wake) * 60 / SLOT_MINUTES;
  const minutes = now.getHours() * 60 + now.getMinutes() - s.wake * 60;
  if (minutes < 0) return { date: dateKey(shiftDay(now, -1)), slot: total - 1, asleep: true };
  if (minutes >= total * SLOT_MINUTES) return { date: dateKey(now), slot: total - 1, asleep: true };
  return { date: dateKey(now), slot: Math.floor(minutes / SLOT_MINUTES), asleep: false };
}
function nextRefresh(now, s) {
  const at = slotFor(now, s);
  if (at.asleep) {
    const day = now.getHours() < s.wake ? now : shiftDay(now, 1);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.wake, 0, 0);
  }
  const d = new Date(now);
  d.setMinutes((Math.floor(d.getMinutes() / SLOT_MINUTES) + 1) * SLOT_MINUTES, 0, 0);
  return d;
}
function dayNumber(key) { return Math.round(Date.parse(key + "T00:00:00Z") / 864e5); }

// ---------- decks ----------
function validDeck(d) {
  return !!d && Array.isArray(d.slots) && d.slots.length === DECK_SLOTS &&
    d.slots.every(x => x && x.item && typeof x.phase === "string");
}
function store() {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.libraryDirectory(), "fact-widget");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const file = n => fm.joinPath(dir, n + ".json");
  return {
    read(n) { try { return JSON.parse(fm.readString(file(n))); } catch (e) { return null; } },
    write(n, v) { try { fm.writeString(file(n), JSON.stringify(v)); } catch (e) {} },
    dates() { return fm.listContents(dir).map(n => n.replace(/\.json$/, "")).filter(n => /^\d{4}-\d\d-\d\d$/.test(n)).sort(); },
    remove(n) { try { fm.remove(file(n)); } catch (e) {} },
  };
}
async function getJSON(url) {
  const r = new Request(url);
  r.timeoutInterval = 6;
  const data = await r.loadJSON();
  if (r.response && r.response.statusCode && r.response.statusCode !== 200) throw new Error("HTTP " + r.response.statusCode);
  return data;
}
/** Download today's and tomorrow's decks when they are missing. Never throws. */
async function syncDecks(db, now, s) {
  if (!s.url) return;
  const want = [dateKey(now), dateKey(shiftDay(now, 1))].filter(d => !validDeck(db.read(d)));
  if (!want.length) return;
  try {
    const latest = await getJSON(`${s.url}/deck/latest.json`);
    for (const d of want) {
      if (!latest.decks.includes(d)) continue;
      const deck = await getJSON(`${s.url}/deck/${d}.json`);
      if (validDeck(deck) && deck.date === d) db.write(d, deck);
    }
    for (const d of db.dates().slice(0, -KEEP_DECKS)) db.remove(d);
  } catch (e) { /* offline: the cache or the built-in facts take over */ }
}
/** Right deck → another cached deck → built-in facts. Always returns something. */
function pickEntry(db, at) {
  const exact = db.read(at.date);
  if (validDeck(exact)) return exact.slots[at.slot % DECK_SLOTS];
  const cached = db.dates().map(d => db.read(d)).filter(validDeck);
  if (cached.length) return cached[dayNumber(at.date) % cached.length].slots[at.slot % DECK_SLOTS];
  return { phase: "fact", item: SEEDS[(dayNumber(at.date) * DECK_SLOTS + at.slot) % SEEDS.length] };
}

// ---------- words on screen ----------
function describe(entry) {
  const i = entry.item;
  switch (entry.phase) {
    case "claim": return { title: "FACT OR FALSE?", category: i.category, short: i.claim, full: i.claim, quip: "Commit to an answer. Verdict in 15 minutes." };
    case "verdict": return { title: "VERDICT.", category: i.category, short: `${i.answer ? "TRUE" : "FALSE"}: ${i.claim}`, full: `${i.answer ? "TRUE" : "FALSE"}. ${i.explanation}`, quip: i.quip };
    case "question": return { title: "RECALL DRILL.", category: i.category, short: i.question, full: i.question, quip: "You have been told this. Answer in 15 minutes." };
    case "answer": return { title: "RECALL DRILL.", category: i.category, short: `${i.recall_answer} (${i.question})`, full: `${i.recall_answer}. ${i.full}`.replace(/\.\. /, ". "), quip: i.quip };
    default: return { title: "FACT.", category: i.category, short: i.short, full: i.full, quip: i.quip };
  }
}
function resumeLine(s) { return `Facts resume at ${String(s.wake).padStart(2, "0")}00.`; }

// ---------- drawing ----------
function addLine(stack, text, font, lines, scale) {
  const t = stack.addText(text);
  t.font = font;
  t.lineLimit = lines;
  t.minimumScaleFactor = scale;
  return t;
}
function buildLockScreen(w, v, asleep, s) {
  w.setPadding(0, 0, 0, 0);
  addLine(w, asleep ? resumeLine(s) : `${v.title} · ${v.category}`, Font.boldSystemFont(11), 1, 0.7);
  w.addSpacer(1);
  addLine(w, v.short, Font.mediumSystemFont(13), 3, 0.65);
}
function buildHomeScreen(w, v, asleep, s, family) {
  const small = family === "small", large = family === "large" || family === "extraLarge";
  const ink = Color.dynamic(new Color("#2b1a20"), new Color("#f6ecef"));
  const beet = Color.dynamic(new Color("#8a1538"), new Color("#ef7f9f"));
  w.backgroundColor = Color.dynamic(new Color("#fbf5f2"), new Color("#23141a"));
  w.setPadding(14, 14, 14, 14);
  addLine(w, `${v.title} · ${v.category}`, Font.heavySystemFont(small ? 11 : 13), 1, 0.6).textColor = beet;
  w.addSpacer(small ? 4 : 6);
  addLine(w, small ? v.short : v.full, Font.semiboldSystemFont(large ? 22 : small ? 14 : 15), large ? 9 : small ? 6 : 5, 0.6).textColor = ink;
  w.addSpacer();
  const footer = asleep ? resumeLine(s) : v.quip;
  if (footer && (!small || asleep)) {
    const t = addLine(w, footer, Font.italicSystemFont(large ? 16 : small ? 10 : 12), large ? 4 : 2, 0.7);
    t.textColor = ink;
    t.textOpacity = 0.75;
  }
}
function buildWidget(entry, at, now, s, family) {
  const w = new ListWidget();
  const v = describe(entry);
  if (family === "accessoryRectangular") buildLockScreen(w, v, at.asleep, s);
  else buildHomeScreen(w, v, at.asleep, s, family);
  w.refreshAfterDate = nextRefresh(now, s);
  return w;
}

// ---------- main ----------
async function main(now) {
  const s = parseSettings(args.widgetParameter);
  const db = store();
  await syncDecks(db, now, s);
  const at = slotFor(now, s);
  const entry = pickEntry(db, at);
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(buildWidget(entry, at, now, s, config.widgetFamily));
  } else {
    // Opened in the app (or by tapping the widget): show everything, with the source.
    const v = describe(entry), a = new Alert();
    a.title = `${v.title} · ${v.category}`;
    a.message = [v.full, v.quip].filter(Boolean).join("\n\n");
    const url = entry.item.source_url;
    // The source would give away the answer to a claim or question.
    const showSource = url && entry.phase !== "claim" && entry.phase !== "question";
    if (showSource) a.addAction("Source: " + entry.item.source_title);
    a.addCancelAction("Dismissed.");
    if (await a.presentAlert() === 0 && showSource) await Safari.openInApp(url);
  }
  Script.complete();
}
if (typeof FACT_TEST === "undefined") await main(new Date());
