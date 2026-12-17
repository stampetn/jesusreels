/* JesusReels mock-v2 - Bible Adventure Map (TA-26).
 * 8 illustrated biomes on one continuous trail (Genesis -> Revelation), 24 story stops covering all 66 books.
 * Two skins on one engine: bright storybook world for Kids profiles, dark-gold lantern atlas for adults.
 * Progress (stars, treasures, campfire) is stored per profile in localStorage (jrm_bible_<profileId>). */
(function () {
  "use strict";
  var BIOMES = [
    { id: "eden", name: "Genesis & Eden", n: "Cosmos & Eden", books: ["Genesis"] },
    { id: "egypt", name: "Sinai & Egypt", n: "Sinai & Pyramids", books: ["Exodus", "Leviticus", "Numbers", "Deuteronomy"] },
    { id: "kingdoms", name: "Kingdoms", n: "Kingdoms & Walls", books: ["Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther"] },
    { id: "wisdom", name: "Wisdom", n: "Wisdom Gardens", books: ["Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Songs"] },
    { id: "prophets", name: "Prophets", n: "Watchtowers", books: ["Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi"] },
    { id: "gospels", name: "Gospels", n: "Sea of Galilee", books: ["Matthew", "Mark", "Luke", "John"] },
    { id: "voyages", name: "Voyages", n: "Paul's Voyages", books: ["Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude"] },
    { id: "nj", name: "New Jerusalem", n: "New Jerusalem", books: ["Revelation"] }
  ];
  /* b = biome index; kw = keywords that match real JesusReels videos; tr = treasure */
  var STOPS = [
    { id: "creation", b: 0, t: "Creation", ref: "Genesis 1–2", books: ["Genesis"], kw: "creation|creat|in the beginning|genesis 1|six days|let there be light", tr: ["🌍", "Star of Creation"],
      kid: "In the beginning there was nothing — then God spoke! Light, sky, oceans, stars, animals and finally people. Everything God made was very good, and He made YOU on purpose.",
      adult: "Genesis opens not with a battle of gods but with one God who speaks order into chaos. Light, land, life and humanity in His image — creation is a gift, and rest is built into its rhythm.",
      v: ["Genesis 1:1, 3", "In the beginning, God created the heavens and the earth… God said, “Let there be light,” and there was light."] },
    { id: "eden", b: 0, t: "Garden of Eden", ref: "Genesis 2–3", books: ["Genesis"], kw: "eden|adam|eve|garden|serpent|forbidden fruit|the fall", tr: ["🌿", "Tree of Life Leaf"],
      kid: "God planted a beautiful garden for Adam and Eve, with a river and the Tree of Life. When they disobeyed, God still loved them and promised a Rescuer.",
      adult: "Eden pictures life with God as it was meant to be — and the fracture of trust that followed. Even in judgment, Genesis 3:15 whispers the first promise of a Redeemer.",
      v: ["Genesis 2:15", "The LORD God took the man, and put him into the garden of Eden to cultivate and keep it."] },
    { id: "noah", b: 0, t: "Noah's Ark", ref: "Genesis 6–9", books: ["Genesis"], kw: "noah|ark|flood|rainbow", tr: ["🚢", "Noah's Ark"],
      kid: "Noah trusted God and built a giant boat. Animals came two by two, rain fell for 40 days, and God kept everyone safe. Then He painted a rainbow as a promise!",
      adult: "Noah walked with God in a violent world. The ark is grace in the middle of judgment, and the rainbow is God's covenant to preserve the earth — a promise He still keeps.",
      v: ["Genesis 9:13", "I set my rainbow in the cloud, and it will be a sign of a covenant between me and the earth."] },
    { id: "abraham", b: 0, t: "Abraham's Stars", ref: "Genesis 12–15", books: ["Genesis"], kw: "abraham|abram|isaac|sarah|count the stars|faith of abraham", tr: ["⭐", "Abraham's Star"],
      kid: "God told Abraham to look up and count the stars. “Your family will be even bigger than that!” Abraham believed God, even when it seemed impossible.",
      adult: "Abram leaves everything on a promise. Under a desert sky he believes God, and it is counted to him as righteousness — the pattern of faith Paul later points back to.",
      v: ["Genesis 15:5", "“Look now toward the sky, and count the stars, if you are able to count them… So will your offspring be.”"] },
    { id: "joseph", b: 0, t: "Joseph's Coat", ref: "Genesis 37–45", books: ["Genesis"], kw: "joseph|coat of many colou?rs|pharaoh.?s dream|famine", tr: ["🧥", "Joseph's Coat"],
      kid: "Joseph's brothers were jealous of his colorful coat and sold him far away. But God was with Joseph, and one day he saved his whole family from hunger!",
      adult: "Betrayed, enslaved and forgotten, Joseph never stops being faithful. Years later he forgives his brothers and sees God's providence woven through every painful thread.",
      v: ["Genesis 50:20", "As for you, you meant evil against me, but God meant it for good."] },
    { id: "egypt", b: 1, t: "Egypt & Pyramids", ref: "Exodus 1–2", books: ["Exodus"], kw: "baby moses|moses|egypt|pharaoh|nile|basket", tr: ["🧺", "Baby Moses' Basket"],
      kid: "God's people were slaves in Egypt. A brave mom hid baby Moses in a basket on the Nile River — and the princess of Egypt found him and kept him safe.",
      adult: "Israel groans under Pharaoh, yet God is already at work through midwives, a mother and a basket on the Nile. He hears, remembers and prepares a deliverer.",
      v: ["Exodus 2:24", "God heard their groaning, and God remembered his covenant with Abraham, with Isaac, and with Jacob."] },
    { id: "bush", b: 1, t: "Burning Bush", ref: "Exodus 3", books: ["Exodus"], kw: "burning bush|i am who i am|mount horeb|moses", tr: ["🔥", "Burning Bush Flame"],
      kid: "Moses saw a bush on fire that didn't burn up! God spoke from the flames: “I AM WHO I AM. Go and set My people free.”",
      adult: "On holy ground God reveals His name — I AM. The One who exists in Himself draws near to a reluctant shepherd and sends him back to the place he fled.",
      v: ["Exodus 3:14", "God said to Moses, “I AM WHO I AM.”"] },
    { id: "redsea", b: 1, t: "Red Sea Crossing", ref: "Exodus 14", books: ["Exodus"], kw: "red sea|parted|exodus|passover|moses", tr: ["🪄", "Moses' Staff"],
      kid: "Trapped by the sea with an army behind them! Moses lifted his staff, God split the water into two tall walls, and everyone walked across on dry ground!",
      adult: "With no way forward and no way back, Israel is told to be still. God opens a path through the deep — the defining picture of salvation in the Old Testament.",
      v: ["Exodus 14:14", "The LORD will fight for you, and you shall be still."] },
    { id: "tablets", b: 1, t: "Ten Commandments", ref: "Exodus 20 · Deuteronomy 6", books: ["Exodus", "Leviticus", "Numbers", "Deuteronomy"], kw: "ten commandments|commandment|sinai|tablets|the law|shema", tr: ["📜", "Stone Tablets"],
      kid: "On a smoky mountain God gave Moses ten rules written on stone — to love God first and to love people well. God's rules are good, like a fence that keeps us safe.",
      adult: "At Sinai a rescued people receive a covenant way of life. The law flows from grace already given — love the LORD with all your heart, and your neighbor as yourself.",
      v: ["Deuteronomy 6:5", "You shall love the LORD your God with all your heart, with all your soul, and with all your might."] },
    { id: "jericho", b: 2, t: "Walls of Jericho", ref: "Joshua 6", books: ["Joshua", "Judges", "Ruth"], kw: "jericho|joshua|walls|be strong and courageous|ruth|gideon|samson", tr: ["🎺", "Jericho Trumpet"],
      kid: "Joshua's army didn't fight — they marched around Jericho for seven days, blew trumpets, and shouted. And the huge walls came tumbling down!",
      adult: "Joshua inherits Moses' mission with one command: be strong and courageous. Jericho falls not by strategy but by obedience — the battle belongs to the LORD.",
      v: ["Joshua 1:9", "Be strong and courageous. Don't be afraid… for the LORD your God is with you wherever you go."] },
    { id: "goliath", b: 2, t: "David & Goliath", ref: "1 Samuel 17", books: ["1 Samuel", "2 Samuel", "1 Chronicles"], kw: "david|goliath|sling|giant|shepherd boy|saul|samuel", tr: ["🪨", "David's Sling"],
      kid: "A giant named Goliath scared everyone — except a shepherd boy named David. With a sling, one small stone and BIG faith in God, David won!",
      adult: "Israel sees a giant; David sees the living God. The shepherd who will be king fights in the name of the LORD, foreshadowing the greater Son of David.",
      v: ["1 Samuel 17:45", "You come to me with a sword… but I come to you in the name of the LORD of Armies."] },
    { id: "temple", b: 2, t: "Solomon's Temple", ref: "1 Kings 8 · 2 Chronicles 7", books: ["1 Kings", "2 Kings", "2 Chronicles", "Ezra", "Nehemiah", "Esther"], kw: "solomon|temple|elijah|esther|nehemiah|kings", tr: ["🪔", "Temple Lamp"],
      kid: "King Solomon asked God for wisdom and built a beautiful golden temple where people came to pray. God's glory filled it like a bright cloud!",
      adult: "The temple is the high point of the kingdom — and the rest of Kings and Chronicles traces its loss and the long road home through Ezra, Nehemiah and Esther.",
      v: ["2 Chronicles 7:14", "If my people… will humble themselves, pray, seek my face, and turn from their wicked ways; then I will hear from heaven, will forgive their sin, and will heal their land."] },
    { id: "harp", b: 3, t: "Psalms Harp", ref: "Psalm 23", books: ["Psalms", "Job"], kw: "psalm|psalms|shepherd|harp|worship|job", tr: ["🎵", "King David's Harp"],
      kid: "David played his harp and sang songs to God — happy songs, sad songs, thank-you songs. Psalm 23 says God is our Shepherd who takes care of us.",
      adult: "The Psalms give language to every season of the soul, from lament to praise. Psalm 23 is the trust of a sheep who knows its Shepherd, even in the darkest valley.",
      v: ["Psalm 23:1", "The LORD is my shepherd; I shall lack nothing."] },
    { id: "proverbs", b: 3, t: "Proverbs Wisdom", ref: "Proverbs 3", books: ["Proverbs", "Ecclesiastes", "Song of Songs"], kw: "proverbs|wisdom|wise|trust in the lord|ecclesiastes", tr: ["📖", "Scroll of Wisdom"],
      kid: "Proverbs is full of wise sayings for everyday life: be kind, tell the truth, work hard, and trust God with all your heart.",
      adult: "Wisdom literature is faith worn in daily life. The fear of the LORD is the beginning of wisdom, and trusting Him straightens the paths we could never map ourselves.",
      v: ["Proverbs 3:5–6", "Trust in the LORD with all your heart, and don't lean on your own understanding. In all your ways acknowledge him, and he will make your paths straight."] },
    { id: "daniel", b: 4, t: "Daniel & the Lions", ref: "Daniel 6", books: ["Daniel", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel"], kw: "daniel|lion|isaiah|jeremiah|prophet|fiery furnace|shadrach", tr: ["🦁", "Lion's Den Crown"],
      kid: "Daniel kept praying to God even when it was against the king's law. He was thrown into a den of hungry lions — but God shut their mouths!",
      adult: "In exile Daniel stays faithful without compromise. The prophets call God's people back to Him and look ahead to a kingdom that will never be destroyed.",
      v: ["Daniel 6:22", "My God has sent his angel, and has shut the lions' mouths, and they have not hurt me."] },
    { id: "jonah", b: 4, t: "Jonah & the Whale", ref: "Jonah 1–3", books: ["Jonah", "Hosea", "Joel", "Amos", "Obadiah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi"], kw: "jonah|whale|big fish|nineveh|micah|hosea", tr: ["🐋", "Jonah's Shell"],
      kid: "Jonah ran away from God — on a ship! A storm came, and a giant fish swallowed him. After three days Jonah said sorry, and God gave him a second chance.",
      adult: "Jonah resents God's mercy toward his enemies. The Twelve prophets press the same truth: God is gracious and slow to anger, and He pursues even the runaway.",
      v: ["Jonah 2:9", "Salvation belongs to the LORD."] },
    { id: "bethlehem", b: 5, t: "Birth of Jesus", ref: "Luke 2 · Matthew 1–2", books: ["Matthew", "Luke"], kw: "bethlehem|nativity|christmas|manger|birth of jesus|shepherds|wise men|mary", tr: ["🌟", "Bethlehem Star"],
      kid: "On a starry night in Bethlehem, baby Jesus was born and laid in a manger. Angels sang, shepherds ran to see Him, and a bright star led wise men to Him!",
      adult: "The promised King arrives in poverty, announced to shepherds. Emmanuel — God with us — fulfills centuries of prophecy in a feeding trough in David's town.",
      v: ["Luke 2:11", "For there is born to you today, in David's city, a Savior, who is Christ the Lord."] },
    { id: "storm", b: 5, t: "Calming the Storm", ref: "Mark 4", books: ["Mark"], kw: "storm|calm|walk(s|ed)? on water|galilee|peace be still|fishermen", tr: ["🎣", "Fisher's Net"],
      kid: "The disciples' boat was rocking in a scary storm, but Jesus stood up and said, “Peace! Be still!” — and the wind and waves obeyed Him!",
      adult: "The One who sleeps in the storm rules the sea. Mark's fast-paced gospel keeps asking: who is this? And faith grows by bringing our fear to Him.",
      v: ["Mark 4:39", "He awoke, and rebuked the wind, and said to the sea, “Peace! Be still!” The wind ceased, and there was a great calm."] },
    { id: "sermon", b: 5, t: "Sermon on the Mount", ref: "Matthew 5–7", books: ["Matthew"], kw: "sermon on the mount|beatitudes|blessed are|light of the world|lord.?s prayer|our father", tr: ["🕯️", "Lamp on a Stand"],
      kid: "On a hill Jesus taught people how to live God's way: be kind, forgive, pray “Our Father,” and shine your light so everyone can see God's love!",
      adult: "The King describes life in His kingdom — blessed are the poor in spirit. Not a ladder to climb, but the shape of a heart transformed by grace.",
      v: ["Matthew 5:14, 16", "You are the light of the world… Let your light shine before men, that they may see your good works, and glorify your Father who is in heaven."] },
    { id: "cross", b: 5, t: "The Cross & Empty Tomb", ref: "John 19–20", books: ["John"], kw: "cross|crucifi|resurrection|easter|empty tomb|he is risen|john 3:16|calvary|passion", tr: ["✝️", "Empty Tomb"],
      kid: "Jesus loved us so much that He died on the cross for our sins. But three days later — the tomb was EMPTY! Jesus is alive!",
      adult: "At the cross love and justice meet; at the empty tomb death is defeated. John writes so that we may believe and have life in His name.",
      v: ["John 3:16", "For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life."] },
    { id: "pentecost", b: 6, t: "Pentecost", ref: "Acts 2", books: ["Acts"], kw: "pentecost|holy spirit|tongues of fire|acts 2|early church", tr: ["🕊️", "Dove of the Spirit"],
      kid: "Jesus' friends were praying together when a sound like wind filled the room and little flames appeared above them. The Holy Spirit came to help them tell the world about Jesus!",
      adult: "The risen Christ pours out His Spirit, and a frightened group becomes a Spirit-filled church — Babel reversed, as the gospel is heard in every language.",
      v: ["Acts 2:4", "They were all filled with the Holy Spirit, and began to speak with other languages, as the Spirit gave them the ability to speak."] },
    { id: "shipwreck", b: 6, t: "Paul's Shipwreck", ref: "Acts 27 · Romans 8", books: ["Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon"], kw: "paul|shipwreck|apostle|romans|corinthians|galatians|philippians|timothy", tr: ["⚓", "Paul's Anchor"],
      kid: "Paul sailed across the sea to tell people about Jesus. His ship crashed in a storm, but God kept all 276 people safe on an island!",
      adult: "Paul's voyages carry the gospel to the nations, and his letters shape the church. Even shipwreck and chains cannot stop the word — all things work together for good.",
      v: ["Romans 8:28", "We know that all things work together for good for those who love God, for those who are called according to his purpose."] },
    { id: "armor", b: 6, t: "Armor of God", ref: "Ephesians 6", books: ["Ephesians", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude"], kw: "armor of god|armour of god|ephesians|spiritual warfare|shield of faith|hebrews|james", tr: ["🛡️", "Armor of God"],
      kid: "God gives us invisible armor: the belt of truth, the shield of faith, the helmet of salvation and the sword of the Spirit — God's Word!",
      adult: "Our struggle is not against flesh and blood. Ephesians and the general letters call believers to stand firm in Christ, clothed in truth, faith and the Word.",
      v: ["Ephesians 6:11", "Put on the whole armor of God, that you may be able to stand against the wiles of the devil."] },
    { id: "newjerusalem", b: 7, t: "New Jerusalem", ref: "Revelation 21–22", books: ["Revelation"], kw: "revelation|heaven|new jerusalem|second coming|new heaven|eternal life", tr: ["👑", "Crown of Life"],
      kid: "One day Jesus will make everything new! A shining golden city with no more tears, no more hurting — and we will be with God forever.",
      adult: "Scripture ends where it began, with a garden — now a city. God dwells with His people, the tree of life returns, and every tear is wiped away.",
      v: ["Revelation 21:4", "He will wipe away every tear from their eyes. Death will be no more; neither will there be mourning, nor crying, nor pain, any more."] }
  ];

  /* ---------- shared SVG gradients ---------- */
  var DEFS = "<svg width='0' height='0' style='position:absolute' aria-hidden='true'><defs>" +
    "<linearGradient id='bmNight' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0b0a2e'/><stop offset='1' stop-color='#3a2a8c'/></linearGradient>" +
    "<linearGradient id='bmDay' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#5cc8ff'/><stop offset='1' stop-color='#d9f5ff'/></linearGradient>" +
    "<linearGradient id='bmSunset' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ff7e5f'/><stop offset='1' stop-color='#ffd27a'/></linearGradient>" +
    "<linearGradient id='bmSea' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#36c6ea'/><stop offset='1' stop-color='#0c5aa6'/></linearGradient>" +
    "<linearGradient id='bmGold' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff3a8'/><stop offset='1' stop-color='#f0a92a'/></linearGradient>" +
    "<linearGradient id='bmSand' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffe09a'/><stop offset='1' stop-color='#e0a04a'/></linearGradient>" +
    "<linearGradient id='bmGrass' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#86dc6e'/><stop offset='1' stop-color='#3c9446'/></linearGradient>" +
    "<linearGradient id='bmFire' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='#d9381e'/><stop offset='.55' stop-color='#ff8a1a'/><stop offset='1' stop-color='#fff36a'/></linearGradient>" +
    "<linearGradient id='bmStone' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#f1ebd9'/><stop offset='1' stop-color='#a99f86'/></linearGradient>" +
    "<radialGradient id='bmGlow'><stop offset='0' stop-color='#fffbe0'/><stop offset='.5' stop-color='#ffe48a' stop-opacity='.6'/><stop offset='1' stop-color='#ffd04a' stop-opacity='0'/></radialGradient>" +
    "</defs></svg>";
  function dots(n, seed, col, ymax) { var s = "", r = seed; for (var i = 0; i < n; i++) { r = (r * 9301 + 49297) % 233280; var x = r / 233280 * 100; r = (r * 9301 + 49297) % 233280; var y = r / 233280 * (ymax || 100); s += "<circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='" + (i % 3 ? 0.9 : 1.6) + "' fill='" + (col || "#fff") + "'/>"; } return s; }
  var ART = {
    creation: "<rect width='100' height='100' fill='url(#bmNight)'/>" + dots(26, 7) + "<circle cx='50' cy='52' r='40' fill='url(#bmGlow)' opacity='.45'/><path d='M12 70 Q40 18 88 38' stroke='#c9b6ff' stroke-width='3' fill='none' opacity='.55'/><path d='M14 30 Q55 78 90 60' stroke='#8fd3ff' stroke-width='2' fill='none' opacity='.45'/><circle cx='50' cy='56' r='19' fill='#2f8fe0'/><path d='M37 50q6-9 15-3q5 6-3 11q-9 3-12-8zM55 63q6-3 9 2q-3 6-9 4z' fill='#5fd06e'/><circle cx='44' cy='49' r='6' fill='#fff' opacity='.25'/>",
    eden: "<rect width='100' height='100' fill='url(#bmDay)'/><path d='M0 70Q30 58 60 68T100 64V100H0z' fill='url(#bmGrass)'/><path d='M0 88Q30 78 50 86T100 82' stroke='#4fc3f7' stroke-width='6' fill='none'/><rect x='46' y='46' width='8' height='30' rx='3' fill='#8a5a2b'/><circle cx='50' cy='38' r='22' fill='#3fae4a'/><circle cx='36' cy='44' r='12' fill='#55c25d'/><circle cx='64' cy='44' r='12' fill='#55c25d'/><circle cx='42' cy='32' r='3.5' fill='#ff5a5a'/><circle cx='58' cy='40' r='3.5' fill='#ff5a5a'/><circle cx='50' cy='48' r='3.5' fill='#ffb020'/>",
    noah: "<rect width='100' height='100' fill='url(#bmDay)'/><g fill='none' stroke-width='5'><path d='M10 70A40 40 0 0 1 90 70' stroke='#ff5a5a'/><path d='M16 70A34 34 0 0 1 84 70' stroke='#ffb020'/><path d='M22 70A28 28 0 0 1 78 70' stroke='#ffe14a'/><path d='M28 70A22 22 0 0 1 72 70' stroke='#5fd06e'/><path d='M34 70A16 16 0 0 1 66 70' stroke='#4c9bff'/></g><path d='M0 78Q12 72 25 78T50 78T75 78T100 78V100H0z' fill='url(#bmSea)'/><path d='M22 66h56l-8 14H30z' fill='#9b5e2c'/><rect x='34' y='54' width='32' height='13' rx='2' fill='#c98a4b'/><path d='M31 55L50 44L69 55z' fill='#7a4520'/><rect x='46' y='58' width='8' height='6' fill='#5a3216'/>",
    abraham: "<rect width='100' height='100' fill='url(#bmNight)'/>" + dots(40, 3, "#fff", 70) + "<path d='M72 18a10 10 0 1 0 6 18a8 8 0 1 1-6-18z' fill='#ffe9a0'/><path d='M0 78Q35 64 100 76V100H0z' fill='url(#bmSand)'/><path d='M22 84L36 62L50 84z' fill='#f4efe0'/><path d='M36 62L50 84H40z' fill='#d6ccb0'/><path d='M52 86L66 66L80 86z' fill='#e9dcc0'/>",
    joseph: "<rect width='100' height='100' fill='url(#bmSunset)'/><path d='M30 26l12-6h16l12 6l10 16l-10 6l-6-8v46H36V40l-6 8l-10-6z' fill='#fff'/><g clip-path='none'><path d='M36 34h28v8H36z' fill='#ff5a5a'/><path d='M36 42h28v8H36z' fill='#ffb020'/><path d='M36 50h28v8H36z' fill='#ffe14a'/><path d='M36 58h28v8H36z' fill='#5fd06e'/><path d='M36 66h28v8H36z' fill='#4c9bff'/><path d='M36 74h28v12H36z' fill='#9b6bff'/></g><path d='M14 92V62M14 66l-5-5M14 72l5-5M14 78l-5-5M86 92V62M86 66l5-5M86 72l-5-5M86 78l5-5' stroke='#c98a2e' stroke-width='2.5' fill='none'/>",
    egypt: "<rect width='100' height='100' fill='url(#bmSunset)'/><circle cx='72' cy='30' r='12' fill='#fff3a8'/><path d='M0 74H100V100H0z' fill='url(#bmSand)'/><path d='M18 74L40 38L62 74z' fill='#f2c25a'/><path d='M40 38L62 74H48z' fill='#c98a2e'/><path d='M56 74L72 50L88 74z' fill='#eab04c'/><path d='M72 50L88 74H78z' fill='#b87a26'/><path d='M0 86Q25 80 50 86T100 84V92Q75 96 50 92T0 94z' fill='#3ab4e0'/>",
    bush: "<rect width='100' height='100' fill='#3a1a3a'/><circle cx='50' cy='56' r='40' fill='url(#bmGlow)' opacity='.5'/><path d='M0 100L30 52L52 70L74 40L100 78V100z' fill='#6b3f2a'/><path d='M50 30C38 46 34 58 42 70H58C66 58 62 46 50 30z' fill='url(#bmFire)'/><path d='M40 40C32 54 32 62 38 70H46C42 60 44 50 40 40zM60 42C66 54 66 62 62 70H54C58 60 56 50 60 42z' fill='url(#bmFire)' opacity='.9'/><path d='M34 70Q50 64 66 70L62 78H38z' fill='#3d7a32'/>",
    redsea: "<rect width='100' height='100' fill='url(#bmDay)'/><path d='M0 30Q14 26 24 34L34 100H0z' fill='url(#bmSea)'/><path d='M100 30Q86 26 76 34L66 100H100z' fill='url(#bmSea)'/><path d='M34 100L40 40H60L66 100z' fill='url(#bmSand)'/><path d='M6 46q6-4 12 0M4 62q8-4 16 0M82 46q6-4 12 0M80 62q8-4 16 0' stroke='#fff' stroke-width='2' fill='none' opacity='.7'/><circle cx='47' cy='70' r='3' fill='#7a4520'/><circle cx='53' cy='78' r='3' fill='#7a4520'/><circle cx='48' cy='88' r='3' fill='#7a4520'/><path d='M52 56v18' stroke='#5a3216' stroke-width='2.5'/>",
    tablets: "<rect width='100' height='100' fill='#5a4a7a'/><path d='M0 100L50 40L100 100z' fill='#4a3a5a'/><path d='M20 34Q24 22 40 26Q52 18 64 26Q80 24 82 36Z' fill='#cfc6e8' opacity='.8'/><path d='M50 30L46 40h6l-4 10' stroke='#ffe14a' stroke-width='2.5' fill='none'/><path d='M24 92V58a12 12 0 0 1 24 0v34z' fill='url(#bmStone)'/><path d='M52 92V58a12 12 0 0 1 24 0v34z' fill='url(#bmStone)'/><path d='M29 62h14M29 70h14M29 78h14M29 86h14M57 62h14M57 70h14M57 78h14M57 86h14' stroke='#7a6f55' stroke-width='2'/>",
    jericho: "<rect width='100' height='100' fill='url(#bmDay)'/><path d='M0 82H100V100H0z' fill='url(#bmGrass)'/><path d='M10 82V50h12v-6h6v6h10v32z' fill='#d9b98a'/><path d='M56 82l4-28l10-2l2-6l6 2l-2 6l12 4l-4 24z' fill='#c9a473' transform='rotate(8 70 70)'/><path d='M16 56h4v4h-4zM28 60h4v4h-4z' fill='#8a6a3a'/><path d='M30 40l20-14v10l14 0v6l-14 0v8z' fill='url(#bmGold)'/>",
    goliath: "<rect width='100' height='100' fill='url(#bmDay)'/><path d='M0 74Q50 62 100 74V100H0z' fill='url(#bmGrass)'/><path d='M66 74V30h14v44z' fill='#7a6f8a' opacity='.55'/><circle cx='73' cy='24' r='8' fill='#7a6f8a' opacity='.55'/><path d='M24 26C30 44 36 52 44 56' stroke='#8a5a2b' stroke-width='3' fill='none'/><path d='M60 26C54 44 50 52 44 56' stroke='#8a5a2b' stroke-width='3' fill='none'/><ellipse cx='44' cy='58' rx='7' ry='5' fill='#a0703a'/><circle cx='44' cy='57' r='4' fill='#9aa0ae'/><circle cx='22' cy='86' r='4' fill='#b0b4c0'/><circle cx='32' cy='88' r='4' fill='#9aa0ae'/><circle cx='42' cy='86' r='4' fill='#c0c4cc'/>",
    temple: "<rect width='100' height='100' fill='url(#bmSunset)'/><circle cx='50' cy='44' r='40' fill='url(#bmGlow)' opacity='.55'/><path d='M14 44L50 22L86 44z' fill='url(#bmGold)'/><rect x='18' y='44' width='64' height='6' fill='#e6b84a'/><g fill='#fff1c8'><rect x='22' y='50' width='6' height='30'/><rect x='36' y='50' width='6' height='30'/><rect x='58' y='50' width='6' height='30'/><rect x='72' y='50' width='6' height='30'/></g><rect x='45' y='56' width='10' height='24' rx='5' fill='#7a4520'/><rect x='12' y='80' width='76' height='8' fill='#e6b84a'/>",
    harp: "<rect width='100' height='100' fill='url(#bmGrass)'/><circle cx='50' cy='50' r='38' fill='url(#bmGlow)' opacity='.6'/><path d='M30 84V20Q60 18 72 40Q78 60 70 84z' fill='none' stroke='url(#bmGold)' stroke-width='7' stroke-linejoin='round'/><path d='M38 26V84M46 26V84M54 30V84M62 36V84' stroke='#fff6cc' stroke-width='1.6'/><path d='M80 22v14a4 4 0 1 1-2-3V22zM16 44v12a4 4 0 1 1-2-3V44z' fill='#fff'/>",
    proverbs: "<rect width='100' height='100' fill='#c7f0a0'/><circle cx='50' cy='50' r='36' fill='url(#bmGlow)' opacity='.6'/><rect x='22' y='30' width='56' height='44' rx='3' fill='#fff3d6'/><rect x='14' y='26' width='12' height='52' rx='6' fill='#c98a4b'/><rect x='74' y='26' width='12' height='52' rx='6' fill='#c98a4b'/><path d='M32 40h36M32 48h30M32 56h36M32 64h24' stroke='#8a6a3a' stroke-width='2.5'/>",
    daniel: "<rect width='100' height='100' fill='#5a3a7a'/>" + dots(14, 11, "#ffe9a0", 40) + "<circle cx='50' cy='58' r='30' fill='#e08a2a'/><g fill='#c46a1a'><circle cx='26' cy='48' r='9'/><circle cx='74' cy='48' r='9'/><circle cx='30' cy='72' r='9'/><circle cx='70' cy='72' r='9'/><circle cx='50' cy='32' r='9'/><circle cx='50' cy='84' r='9'/></g><circle cx='50' cy='58' r='19' fill='#ffc76a'/><circle cx='43' cy='54' r='2.5' fill='#3a2a1a'/><circle cx='57' cy='54' r='2.5' fill='#3a2a1a'/><path d='M46 62h8l-4 4z' fill='#7a4520'/><path d='M44 68q6 4 12 0' stroke='#7a4520' stroke-width='2' fill='none'/>",
    jonah: "<rect width='100' height='100' fill='url(#bmSea)'/><path d='M0 30Q25 22 50 30T100 30V0H0z' fill='#9be3ff'/><path d='M14 62Q20 40 50 40Q76 40 82 56L94 46L92 70L80 64Q70 80 44 78Q18 76 14 62z' fill='#3d6fd1'/><path d='M18 64Q40 74 74 66' stroke='#a8c8ff' stroke-width='3' fill='none'/><circle cx='34' cy='54' r='3' fill='#0b1b3a'/><path d='M46 38q-4-10 0-14M46 38q4-10 10-12' stroke='#fff' stroke-width='2.5' fill='none'/>",
    bethlehem: "<rect width='100' height='100' fill='url(#bmNight)'/>" + dots(20, 5, "#fff", 50) + "<circle cx='62' cy='26' r='16' fill='url(#bmGlow)'/><path d='M62 12l3 11l11 3l-11 3l-3 11l-3-11l-11-3l11-3z' fill='#fff8d0'/><path d='M62 40L40 80' stroke='#ffe48a' stroke-width='2' opacity='.6'/><path d='M0 84Q50 70 100 84V100H0z' fill='#2a2050'/><path d='M22 86V64L40 52L58 64V86z' fill='#8a5a2b'/><path d='M18 66L40 48L62 66' stroke='#c98a4b' stroke-width='4' fill='none'/><path d='M30 78h20l-3 6H33z' fill='#e6b84a'/><circle cx='40' cy='76' r='3' fill='#ffe1c0'/>",
    storm: "<rect width='100' height='100' fill='#2a3550'/><path d='M0 0H100V40Q50 30 0 40z' fill='#4a5a7a'/><path d='M60 8L50 26h8L48 44' stroke='#ffe14a' stroke-width='3' fill='none'/><path d='M0 68Q12 58 25 68T50 66T75 68T100 64V100H0z' fill='#1f6fa8'/><path d='M28 64h44l-6 10H34z' fill='#9b5e2c'/><path d='M50 64V36' stroke='#5a3216' stroke-width='2.5'/><path d='M50 38L68 58H50z' fill='#f4efe0'/><circle cx='50' cy='50' r='26' fill='url(#bmGlow)' opacity='.35'/>",
    sermon: "<rect width='100' height='100' fill='url(#bmDay)'/><circle cx='78' cy='22' r='10' fill='#fff3a8'/><path d='M0 70Q50 34 100 70V100H0z' fill='url(#bmGrass)'/><circle cx='50' cy='44' r='16' fill='url(#bmGlow)'/><path d='M46 60V48a4 4 0 0 1 8 0v12z' fill='#fff'/><circle cx='50' cy='42' r='4' fill='#ffe1c0'/>" + "<g fill='#8a5a2b'><circle cx='20' cy='80' r='3'/><circle cx='30' cy='76' r='3'/><circle cx='40' cy='82' r='3'/><circle cx='60' cy='82' r='3'/><circle cx='70' cy='76' r='3'/><circle cx='80' cy='80' r='3'/><circle cx='26' cy='90' r='3'/><circle cx='50' cy='90' r='3'/><circle cx='74' cy='90' r='3'/></g>",
    cross: "<rect width='100' height='100' fill='url(#bmSunset)'/><circle cx='50' cy='70' r='34' fill='url(#bmGlow)'/><path d='M0 80Q50 56 100 80V100H0z' fill='#6b8a3a'/><rect x='30' y='26' width='7' height='48' fill='#5a3216'/><rect x='20' y='36' width='27' height='7' fill='#5a3216'/><path d='M58 84a16 16 0 0 1 32 0z' fill='#8a7a6a'/><path d='M62 84a12 12 0 0 1 24 0z' fill='#1a1410'/><circle cx='90' cy='80' r='9' fill='#b0a08a'/>",
    pentecost: "<rect width='100' height='100' fill='url(#bmSunset)'/><circle cx='50' cy='46' r='34' fill='url(#bmGlow)'/><path d='M50 58C40 50 28 50 18 54C28 44 40 42 48 48C46 38 50 30 56 26C56 34 58 42 54 48C64 42 76 44 84 52C74 50 62 52 50 58z' fill='#fff'/><path d='M28 80c-4-6 0-12 2-16c2 4 6 10 2 16zM50 84c-4-6 0-12 2-16c2 4 6 10 2 16zM72 80c-4-6 0-12 2-16c2 4 6 10 2 16z' fill='url(#bmFire)'/>",
    shipwreck: "<rect width='100' height='100' fill='#3a5a7a'/><path d='M0 70Q12 60 25 70T50 68T75 70T100 66V100H0z' fill='url(#bmSea)'/><path d='M74 70Q84 58 100 62V72z' fill='#c9a473'/><g transform='rotate(-14 44 60)'><path d='M20 62h48l-8 12H28z' fill='#7a4520'/><path d='M44 62V26' stroke='#5a3216' stroke-width='3'/><path d='M44 28L64 54H44z' fill='#f4efe0'/><path d='M44 34L28 54H44z' fill='#e6dcc0'/></g><path d='M16 22v20M10 28h12M8 38q8 10 16 0' stroke='#ffe48a' stroke-width='3' fill='none'/>",
    armor: "<rect width='100' height='100' fill='#3a2a6a'/><circle cx='50' cy='50' r='38' fill='url(#bmGlow)' opacity='.4'/><path d='M50 18L78 28V52Q78 74 50 86Q22 74 22 52V28z' fill='url(#bmGold)' stroke='#fff3c8' stroke-width='2'/><rect x='46' y='32' width='8' height='40' rx='2' fill='#b23a3a'/><rect x='34' y='44' width='32' height='8' rx='2' fill='#b23a3a'/><path d='M84 14L64 64' stroke='#dfe6f0' stroke-width='4'/><path d='M60 58l10 4' stroke='#c98a2e' stroke-width='4'/>",
    newjerusalem: "<rect width='100' height='100' fill='#fff3c4'/><circle cx='50' cy='50' r='46' fill='url(#bmGlow)'/><path d='M10 82V52l10-8l10 8V40l10-10l10 10V30l10 10v12l10-8l10 8v30z' fill='url(#bmGold)' stroke='#d99a1a' stroke-width='1.5'/><path d='M44 82V66a6 6 0 0 1 12 0v16z' fill='#fff8e0'/><rect x='22' y='60' width='6' height='8' rx='3' fill='#fff8e0'/><rect x='72' y='60' width='6' height='8' rx='3' fill='#fff8e0'/><path d='M0 88Q20 80 40 88T80 86T100 86V100H0z' fill='#fff'/>"
  };
  function art(id, cls) { return "<svg class='" + (cls || "bm-art") + "' viewBox='0 0 100 100' aria-hidden='true'>" + (ART[id] || "") + "</svg>"; }

  /* ---------- the big illustrated world (390 px wide, one SVG) ---------- */
  var W = 390, HEAD = 92, STEP = 152, XS = [118, 276, 150, 268, 104, 236];
  var PAL = {
    kids: [
      { sky: ["#140f45", "#3b2c95", "#5bbf6a"], a: "#4cae58", b: "#2f8a44", c: "#ffe9a0" },
      { sky: ["#ffcf7a", "#ffd98a", "#f0b357"], a: "#eab04c", b: "#c98a2e", c: "#3ab4e0" },
      { sky: ["#a9e3ff", "#9fdc7a", "#5fb85a"], a: "#d9b98a", b: "#b89566", c: "#4caf50" },
      { sky: ["#c9f3a8", "#a6e38a", "#7dcf6a"], a: "#3fa14f", b: "#ff7fb0", c: "#ffe14a" },
      { sky: ["#ffb48a", "#b48ad9", "#6a4f9c"], a: "#7a5fb0", b: "#4f3a80", c: "#ffe9a0" },
      { sky: ["#bff3ff", "#5fd6e6", "#16a9bd"], a: "#7ccf6a", b: "#0f8fa3", c: "#fff" },
      { sky: ["#8fdcff", "#3aa6ec", "#1667c4"], a: "#e8d29a", b: "#0f4fa0", c: "#fff" },
      { sky: ["#fffbe6", "#ffe9a8", "#ffd36a"], a: "#ffd65a", b: "#f0a92a", c: "#fff" }
    ],
    adult: [
      { sky: ["#05060f", "#0d1330", "#111a2c"], a: "#141d33", b: "#0e1526", c: "#f5c542" },
      { sky: ["#111a2c", "#1a1810", "#191407"], a: "#2a2210", b: "#1d180b", c: "#f5c542" },
      { sky: ["#191407", "#121a22", "#0f1620"], a: "#1c2430", b: "#141b26", c: "#f5c542" },
      { sky: ["#0f1620", "#0f1a16", "#0c1612"], a: "#15261d", b: "#0f1d16", c: "#f5c542" },
      { sky: ["#0c1612", "#16112a", "#120d22"], a: "#211a3a", b: "#18132c", c: "#f5c542" },
      { sky: ["#120d22", "#0a1c26", "#08202b"], a: "#0f2a36", b: "#0a2230", c: "#f5c542" },
      { sky: ["#08202b", "#0a1730", "#0a1430"], a: "#0f2048", b: "#0b183a", c: "#f5c542" },
      { sky: ["#0a1430", "#1f1a0a", "#2a200a"], a: "#3a2c0c", b: "#2a200a", c: "#ffd36a" }
    ]
  };
  function rnd(seed) { var r = seed; return function () { r = (r * 9301 + 49297) % 233280; return r / 233280; }; }
  function hills(y, amp, fill, stroke, seed, yEnd) {
    var R = rnd(seed), d = "M0 " + y, x = 0; while (x < W) { var nx = x + 70 + R() * 50; d += " Q" + (x + (nx - x) / 2).toFixed(0) + " " + (y - amp * (0.4 + R())).toFixed(0) + " " + nx.toFixed(0) + " " + (y + (R() - 0.5) * amp * 0.5).toFixed(0); x = nx; }
    return "<path d='" + d + " L" + W + " " + yEnd + " L0 " + yEnd + "Z' fill='" + fill + "'" + (stroke ? " stroke='" + stroke + "' stroke-width='1.2'" : "") + "/>";
  }
  function starsAt(n, y0, h, seed, col, sparkle) { var R = rnd(seed), s = ""; for (var i = 0; i < n; i++) { var x = R() * W, y = y0 + R() * h, r = R() < 0.15 ? 2 : 1; s += "<circle cx='" + x.toFixed(0) + "' cy='" + y.toFixed(0) + "' r='" + r + "' fill='" + col + "'" + (sparkle && i % 4 === 0 ? " class='bm-twk' style='animation-delay:" + (R() * 3).toFixed(2) + "s'" : "") + "/>"; } return s; }
  function pyramid(x, y, s, c1, c2, st) { return "<path d='M" + (x - s) + " " + y + "L" + x + " " + (y - s * 0.9) + "L" + (x + s) + " " + y + "z' fill='" + c1 + "'" + st + "/><path d='M" + x + " " + (y - s * 0.9) + "L" + (x + s) + " " + y + "H" + (x + s * 0.3) + "z' fill='" + c2 + "'/>"; }
  function tree(x, y, s, trunk, leaf, st) { return "<rect x='" + (x - s * 0.12) + "' y='" + (y - s) + "' width='" + s * 0.24 + "' height='" + s + "' fill='" + trunk + "'/><circle cx='" + x + "' cy='" + (y - s) + "' r='" + s * 0.55 + "' fill='" + leaf + "'" + st + "/>"; }
  function palm(x, y, s, trunk, leaf) { return "<path d='M" + x + " " + y + "Q" + (x + s * 0.2) + " " + (y - s * 0.6) + " " + x + " " + (y - s) + "' stroke='" + trunk + "' stroke-width='" + s * 0.1 + "' fill='none'/>" + [[-1, -0.2], [1, -0.2], [-0.8, 0.25], [0.8, 0.25]].map(function (d) { return "<path d='M" + x + " " + (y - s) + "q" + (d[0] * s * 0.3) + " " + (d[1] * s - s * 0.25) + " " + (d[0] * s * 0.6) + " " + (d[1] * s * 0.6 + s * 0.1) + "' stroke='" + leaf + "' stroke-width='" + s * 0.12 + "' fill='none' stroke-linecap='round'/>"; }).join(""); }
  function tower(x, y, s, c, st) { return "<path d='M" + (x - s * 0.3) + " " + y + "V" + (y - s) + "h" + s * 0.6 + "V" + y + "z' fill='" + c + "'" + st + "/><path d='M" + (x - s * 0.4) + " " + (y - s) + "L" + x + " " + (y - s * 1.35) + "L" + (x + s * 0.4) + " " + (y - s) + "z' fill='" + c + "'" + st + "/><rect x='" + (x - s * 0.08) + "' y='" + (y - s * 0.8) + "' width='" + s * 0.16 + "' height='" + s * 0.2 + "' fill='#ffd86a' opacity='.8'/>"; }
  function waves(y0, y1, col, seed) { var s = "", R = rnd(seed); for (var y = y0; y < y1; y += 26) { var off = R() * 40; s += "<path class='bm-wave' d='M" + (-40 + off) + " " + y + " q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0' stroke='" + col + "' stroke-width='2' fill='none' opacity='.45'/>"; } return s; }
  function ship(x, y, s, hull, sail) { return "<path d='M" + (x - s) + " " + y + "h" + 2 * s + "l-" + s * 0.3 + " " + s * 0.4 + "h-" + s * 1.4 + "z' fill='" + hull + "'/><path d='M" + x + " " + y + "V" + (y - s * 1.3) + "' stroke='" + hull + "' stroke-width='2'/><path d='M" + x + " " + (y - s * 1.25) + "L" + (x + s * 0.8) + " " + (y - s * 0.15) + "H" + x + "z' fill='" + sail + "'/>"; }
  function cloud(x, y, s, c) { return "<g fill='" + c + "'><circle cx='" + x + "' cy='" + y + "' r='" + s + "'/><circle cx='" + (x + s) + "' cy='" + (y - s * 0.4) + "' r='" + s * 1.2 + "'/><circle cx='" + (x + s * 2.1) + "' cy='" + y + "' r='" + s * 0.9 + "'/><rect x='" + x + "' y='" + y + "' width='" + s * 2.1 + "' height='" + s * 0.9 + "'/></g>"; }
  function city(x, y, w, c, st) { var s = "", cols = [0.5, 0.75, 0.6, 1, 0.65, 0.8, 0.55]; for (var i = 0; i < cols.length; i++) { var bw = w / cols.length, bx = x + i * bw, bh = 90 * cols[i]; s += "<rect x='" + bx.toFixed(0) + "' y='" + (y - bh).toFixed(0) + "' width='" + (bw - 3).toFixed(0) + "' height='" + bh.toFixed(0) + "' rx='3' fill='" + c + "'" + st + "/><path d='M" + bx.toFixed(0) + " " + (y - bh).toFixed(0) + "l" + ((bw - 3) / 2).toFixed(0) + " -14l" + ((bw - 3) / 2).toFixed(0) + " 14z' fill='" + c + "'" + st + "/><rect x='" + (bx + bw / 2 - 5).toFixed(0) + "' y='" + (y - 22) + "' width='7' height='22' rx='3.5' fill='#fff8e0' opacity='.85'/>"; } return s; }
  function biomeSVG(i, y0, y1, P, adult) {
    var h = y1 - y0, st = adult ? " stroke='rgba(245,197,66,.35)' stroke-width='1.2'" : "", gid = "bmBg" + i + (adult ? "a" : "k"), s = "";
    s += "<defs><linearGradient id='" + gid + "' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='" + P.sky[0] + "'/><stop offset='.5' stop-color='" + P.sky[1] + "'/><stop offset='1' stop-color='" + P.sky[2] + "'/></linearGradient></defs>";
    s += "<rect x='0' y='" + y0 + "' width='" + W + "' height='" + h + "' fill='url(#" + gid + ")'/>";
    var m = y0 + h * 0.5;
    if (i === 0) { s += starsAt(adult ? 70 : 90, y0, h * 0.5, 3, adult ? "#f5d98a" : "#fff", true) + "<ellipse cx='260' cy='" + (y0 + 150) + "' rx='120' ry='34' fill='" + (adult ? "rgba(245,197,66,.07)" : "rgba(201,182,255,.25)") + "' transform='rotate(-18 260 " + (y0 + 150) + ")'/><circle cx='80' cy='" + (y0 + 110) + "' r='26' fill='" + (adult ? "#141d33" : "#2f8fe0") + "'" + st + "/><path d='M66 " + (y0 + 104) + "q8-10 18-3q5 7-4 12q-10 3-14-9z' fill='" + (adult ? "#1f2a44" : "#5fd06e") + "'/>" + hills(m + 40, 40, P.a, adult ? "rgba(245,197,66,.3)" : "", 5, y1) + hills(m + 120, 30, P.b, adult ? "rgba(245,197,66,.22)" : "", 9, y1) + tree(330, m + 150, 40, adult ? "#2a2210" : "#8a5a2b", adult ? "#16301f" : "#3fae4a", st) + tree(48, m + 230, 34, adult ? "#2a2210" : "#8a5a2b", adult ? "#16301f" : "#55c25d", st) + tree(352, m + 300, 30, adult ? "#2a2210" : "#8a5a2b", adult ? "#16301f" : "#3fae4a", st); }
    if (i === 1) { s += "<circle cx='320' cy='" + (y0 + 70) + "' r='30' fill='" + (adult ? "rgba(245,197,66,.25)" : "#fff3a8") + "'/>" + hills(y0 + 150, 26, P.a, adult ? "rgba(245,197,66,.3)" : "", 13, y1) + pyramid(70, y0 + 250, 60, adult ? "#2a2210" : "#f2c25a", adult ? "#1d180b" : "#c98a2e", st) + pyramid(330, y0 + 320, 46, adult ? "#2a2210" : "#eab04c", adult ? "#1d180b" : "#b87a26", st) + pyramid(150, y0 + 300, 34, adult ? "#2a2210" : "#f2c25a", adult ? "#1d180b" : "#c98a2e", st) + "<path d='M0 " + (y0 + 360) + " Q120 " + (y0 + 330) + " 200 " + (y0 + 380) + " T390 " + (y0 + 370) + "' stroke='" + (adult ? "rgba(245,197,66,.35)" : "#3ab4e0") + "' stroke-width='" + (adult ? 2 : 16) + "' fill='none' opacity='.9'/>" + "<path d='M240 " + (y0 + 520) + " L320 " + (y0 + 420) + " L390 " + (y0 + 500) + " V" + (y0 + 540) + " H240z' fill='" + (adult ? "#1d180b" : "#b07a4a") + "'" + st + "/>" + palm(30, y0 + 420, 50, adult ? "#3a2c0c" : "#8a5a2b", adult ? "#2a3a1a" : "#3fae4a") + "<path d='M0 " + (y1 - 60) + " Q60 " + (y1 - 90) + " 120 " + (y1 - 60) + " L120 " + y1 + " H0z' fill='" + (adult ? "#0e1a2e" : "#2f8fe0") + "' opacity='.85'/>"; }
    if (i === 2) { s += cloud(40, y0 + 60, 16, adult ? "rgba(245,197,66,.08)" : "#fff") + cloud(280, y0 + 100, 12, adult ? "rgba(245,197,66,.06)" : "#fff") + hills(y0 + 170, 36, P.c === "#f5c542" ? "#1a2330" : "#7cd06a", st ? "rgba(245,197,66,.28)" : "", 17, y1) + tower(40, y0 + 300, 60, P.a, st) + tower(80, y0 + 300, 44, P.b, st) + "<rect x='20' y='" + (y0 + 270) + "' width='90' height='30' fill='" + P.a + "'" + st + "/>" + tower(340, y0 + 460, 70, P.a, st) + "<rect x='300' y='" + (y0 + 420) + "' width='80' height='40' fill='" + P.b + "'" + st + "/>" + hills(y0 + 380, 26, P.c === "#f5c542" ? "#141b26" : "#5fb85a", st ? "rgba(245,197,66,.2)" : "", 19, y1); }
    if (i === 3) { s += hills(y0 + 120, 30, P.a, st ? "rgba(245,197,66,.25)" : "", 23, y1); for (var k = 0; k < 9; k++) s += tree(25 + k * 45 + (k % 2) * 10, y0 + 180 + (k % 3) * 90, 22 + (k % 3) * 6, adult ? "#2a2210" : "#8a5a2b", adult ? "#173322" : ["#2f9a45", "#48b85a", "#3fae4a"][k % 3], st); var R = rnd(31); for (k = 0; k < 40; k++) s += "<circle cx='" + (R() * W).toFixed(0) + "' cy='" + (y0 + 140 + R() * (h - 160)).toFixed(0) + "' r='3' fill='" + (adult ? "rgba(245,197,66,.35)" : ["#ff7fb0", "#ffe14a", "#fff", "#b48aff"][k % 4]) + "'/>"; }
    if (i === 4) { s += starsAt(30, y0, 120, 41, adult ? "#f5d98a" : "#fff", true) + "<path d='M0 " + (y0 + 260) + " L70 " + (y0 + 150) + " L140 " + (y0 + 230) + " L220 " + (y0 + 120) + " L300 " + (y0 + 220) + " L390 " + (y0 + 140) + " V" + y1 + " H0z' fill='" + P.a + "'" + st + "/>" + tower(220, y0 + 128, 36, P.b, st) + tower(70, y0 + 158, 28, P.b, st) + tower(390 - 20, y0 + 150, 30, P.b, st) + "<path d='M0 " + (y0 + 360) + " L90 " + (y0 + 290) + " L190 " + (y0 + 370) + " L290 " + (y0 + 300) + " L390 " + (y0 + 380) + " V" + y1 + " H0z' fill='" + P.b + "'" + st + "/>"; }
    if (i === 5) { s += hills(y0 + 110, 30, adult ? "#10202a" : "#7ccf6a", st ? "rgba(245,197,66,.25)" : "", 51, y1) + "<path d='M0 " + (y0 + 200) + " Q195 " + (y0 + 160) + " 390 " + (y0 + 200) + " V" + (y1 - 120) + " Q195 " + (y1 - 80) + " 0 " + (y1 - 120) + "z' fill='" + (adult ? "#0a2a38" : "#1fb5c9") + "'" + st + "/>" + waves(y0 + 220, y1 - 130, adult ? "rgba(245,197,66,.5)" : "#fff", 53) + ship(210, y0 + 330, 22, adult ? "#3a2c0c" : "#9b5e2c", adult ? "rgba(245,197,66,.4)" : "#f4efe0") + palm(28, y0 + 210, 46, adult ? "#3a2c0c" : "#8a5a2b", adult ? "#173322" : "#2f9a45") + palm(362, y1 - 110, 50, adult ? "#3a2c0c" : "#8a5a2b", adult ? "#173322" : "#2f9a45") + hills(y1 - 90, 24, adult ? "#10202a" : "#6cbf5c", st ? "rgba(245,197,66,.2)" : "", 57, y1); }
    if (i === 6) { s += cloud(300, y0 + 50, 14, adult ? "rgba(245,197,66,.06)" : "#fff") + "<rect x='0' y='" + (y0 + 90) + "' width='" + W + "' height='" + (h - 90) + "' fill='" + P.b + "' opacity='.55'/>" + waves(y0 + 110, y1 - 10, adult ? "rgba(245,197,66,.45)" : "#d8f4ff", 61) + "<ellipse cx='60' cy='" + (y0 + 260) + "' rx='50' ry='16' fill='" + P.a + "'" + st + "/>" + palm(60, y0 + 255, 34, adult ? "#3a2c0c" : "#8a5a2b", adult ? "#173322" : "#2f9a45") + "<ellipse cx='340' cy='" + (y0 + 430) + "' rx='60' ry='18' fill='" + P.a + "'" + st + "/>" + ship(300, y0 + 190, 30, adult ? "#3a2c0c" : "#7a4520", adult ? "rgba(245,197,66,.45)" : "#fff") + ship(110, y0 + 520, 22, adult ? "#3a2c0c" : "#7a4520", adult ? "rgba(245,197,66,.35)" : "#f4efe0"); }
    if (i === 7) { s += "<circle cx='195' cy='" + (y0 + h * 0.55) + "' r='230' fill='" + (adult ? "rgba(255,211,106,.14)" : "url(#bmGlow)") + "'/>"; for (var q = 0; q < 12; q++) s += "<path class='bm-ray' d='M195 " + (y0 + h * 0.55) + " L" + (195 + Math.cos(q / 12 * 6.283) * 400).toFixed(0) + " " + (y0 + h * 0.55 + Math.sin(q / 12 * 6.283) * 400).toFixed(0) + "' stroke='" + (adult ? "rgba(255,211,106,.12)" : "rgba(255,255,255,.55)") + "' stroke-width='14'/>"; s += cloud(20, y0 + 80, 18, adult ? "rgba(255,211,106,.08)" : "#fff") + cloud(300, y0 + 140, 16, adult ? "rgba(255,211,106,.08)" : "#fff") + city(60, y1 - 50, 270, adult ? "#3a2c0c" : "url(#bmGold)", adult ? " stroke='#ffd36a' stroke-width='1.4'" : " stroke='#e09a1a' stroke-width='1'") + "<path d='M0 " + (y1 - 50) + " Q100 " + (y1 - 70) + " 195 " + (y1 - 50) + " T390 " + (y1 - 52) + " V" + y1 + " H0z' fill='" + (adult ? "#2a200a" : "#fff") + "'/>"; }
    if (adult) { var R2 = rnd(70 + i); for (var c = 0; c < 4; c++) { var yy = y0 + 40 + R2() * (h - 80); s += "<path d='M0 " + yy.toFixed(0) + " C100 " + (yy - 30).toFixed(0) + " 290 " + (yy + 30).toFixed(0) + " 390 " + (yy - 10).toFixed(0) + "' stroke='rgba(245,197,66,.10)' stroke-width='1' fill='none'/>"; }
      if (i === 0 || i === 4) { var R3 = rnd(90 + i), pts = []; for (c = 0; c < 6; c++) pts.push([(30 + R3() * 330).toFixed(0), (y0 + 20 + R3() * 120).toFixed(0)]); s += "<path d='M" + pts.map(function (p) { return p.join(" "); }).join(" L") + "' stroke='rgba(245,197,66,.28)' stroke-width='.8' fill='none'/>" + pts.map(function (p) { return "<circle cx='" + p[0] + "' cy='" + p[1] + "' r='2' fill='#f5d98a'/>"; }).join(""); } }
    return s;
  }

  /* ---------- layout (computed once) ---------- */
  var H = 0;
  (function () { var y = 0, gi = 0; BIOMES.forEach(function (b, bi) { b.y0 = y; y += HEAD; STOPS.forEach(function (s) { if (s.b !== bi) return; s.i = gi; s.x = XS[gi % XS.length]; s.y = y + 76; y += STEP; gi++; }); y += 26; b.y1 = y; }); H = y; })();
  var BYID = {}; STOPS.forEach(function (s) { BYID[s.id] = s; });
  var A = null, root = null, preview = false, visible = false, cur = null, M = null, speaking = false;
  function api() { return A || (A = window.JRM && window.JRM.api); }
  function esc(s) { return api().esc(s); }
  function prog(id) { var g = api().LS.get("jrm_bible_" + id, {}) || {}; return { s: g.s || {}, camp: g.camp || {}, vids: g.vids | 0 }; }
  function saveProg(id, g) { api().LS.set("jrm_bible_" + id, g); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function campStop() { return STOPS[hashStr("camp:" + today()) % STOPS.length]; }
  function totals(g) { var st = 0, tr = 0, books = {}, done = 0; STOPS.forEach(function (s) { var n = g.s[s.id] | 0; st += n; if (n >= 3) { tr++; done++; } if (n > 0) s.books.forEach(function (b) { books[b] = 1; }); }); st += Object.keys(g.camp).length; return { stars: st, treasures: tr, books: Object.keys(books).length, done: done, level: 1 + Math.floor(st / 9) }; }
  function furthest(g) { var f = 0; STOPS.forEach(function (s) { if ((g.s[s.id] | 0) > 0) f = Math.max(f, s.i); }); return f; }
  var PIN_COL = { dad: "#3a6df0", mom: "#f0628c", kids: "#2fbf6a" };

  /* ---------- real JesusReels videos for a stop ---------- */
  function txt(v) { return ((v.t || v.title || "") + " " + (v.a || v.channel || "") + " " + (v.theme || "") + " " + (v.series || "") + " " + (v.tags || []).join(" ")).toLowerCase(); }
  function matches(stop) {
    var a = api(), D = a.D, P = a.profile(), kids = !!(P && P.kids);
    var ok = function (v) { return !a.blocked(v) && (!kids || a.kidSafe(v)); };
    var find = function (rx) {
      var ser = (kids ? D.kidsSeries : D.series.concat(D.kidsSeries)).filter(function (s) { return rx.test(txt(s)); });
      var seen = {}; ser = ser.filter(function (s) { if (seen[s.id]) return false; seen[s.id] = 1; return true; }).slice(0, 3);
      var vids = D.reels.concat(D.clips).filter(function (v) { return ok(v) && rx.test(txt(v)); });
      var sv = {}; vids = vids.filter(function (v) { if (sv[v.v]) return false; sv[v.v] = 1; return true; }).slice(0, 8);
      return { series: ser, vids: vids };
    };
    var m = find(new RegExp(stop.kw, "i"));
    if (m.series.length + m.vids.length < 2) { var m2 = find(new RegExp(stop.books.map(function (b) { return b.replace(/[.*+?^()|[\]\\]/g, ""); }).join("|"), "i")); m.series = m.series.concat(m2.series).slice(0, 3); m.vids = m.vids.concat(m2.vids).slice(0, 8); }
    if (m.series.length + m.vids.length < 2) { var m3 = find(/bible stor|jesus/i); m.vids = m.vids.concat(m3.vids).slice(0, 6); }
    m.kids = kids; return m;
  }

  /* ---------- map ---------- */
  function hud(P, g, kids) {
    var t = totals(g);
    if (kids) return "<div class='bm-hud'><span class='bm-chip'>🏆 Lv " + t.level + "</span><span class='bm-chip'>⭐ <b data-k='stars'>" + t.stars + "</b></span><span class='bm-chip'>💎 " + t.treasures + "/" + STOPS.length + "</span><button class='bm-pouch' data-pouch type='button'>🎒 Treasures</button>" + (P.kids ? "" : "<button class='bm-skin' data-skin type='button'>🕯️ Atlas</button>") + "</div>";
    return "<div class='bm-hud'><span class='bm-chip'>📚 <b>" + t.books + "</b>/66 books</span><span class='bm-chip'>✓ <b data-k='stops'>" + t.done + "</b>/" + STOPS.length + " stops</span><span class='bm-chip'>★ <b data-k='stars'>" + t.stars + "</b></span><button class='bm-skin' data-skin type='button'>✨ Kids look</button></div>";
  }
  function campHTML(P, g, kids) {
    var s = campStop(), D = api().D, m = D.ready ? matches(s) : { vids: [] }, v = m.vids[0], done = !!g.camp[today()];
    return "<div class='bm-camp'><div class='bm-camp-l'><small>🔥 Daily Campfire Stop · same for the whole family today</small><b>" + esc(s.t) + " <span>" + esc(s.ref) + "</span></b><q>" + esc(s.v[1]) + "</q><em>— " + esc(s.v[0]) + "</em>" +
      "<div class='bm-camp-b'><button class='bm-btn hot' data-camp type='button'" + (v ? "" : " disabled") + ">" + (done ? "✓ Campfire star earned · watch again" : "🔥 Watch Together (+★)") + "</button><button class='bm-btn' data-stop='" + s.id + "' type='button'>Open stop</button></div></div>" +
      (v ? "<button class='bm-camp-v' data-camp type='button' style=\"background-image:url('" + api().thumbOf(v.v) + "')\"><span>▶</span></button>" : "") + "</div>";
  }
  function trailD() { var d = "M" + STOPS[0].x + " " + (STOPS[0].y - 60); STOPS.forEach(function (s, i) { var p = i ? STOPS[i - 1] : { x: s.x, y: s.y - 60 }; d += " C" + p.x + " " + (p.y + 76) + " " + s.x + " " + (s.y - 76) + " " + s.x + " " + s.y; }); return d; }
  function mapHTML(P, g, kids) {
    var pal = kids ? PAL.kids : PAL.adult, svg = "", nodes = "", heads = "", pins = "";
    BIOMES.forEach(function (b, i) { svg += biomeSVG(i, b.y0, b.y1, pal[i], !kids);
      heads += "<div class='bm-bhead' id='bmB" + i + "' style='top:" + (b.y0 + 12) + "px'><i>" + (i + 1) + "</i><div><b>" + esc(b.name) + "</b><small>" + esc(b.books.length === 1 ? b.books[0] : b.books[0] + " – " + b.books[b.books.length - 1]) + " · " + b.books.length + " book" + (b.books.length > 1 ? "s" : "") + "</small></div></div>"; });
    var td = trailD();
    svg += "<path d='" + td + "' stroke='" + (kids ? "rgba(255,255,255,.6)" : "rgba(245,197,66,.13)") + "' stroke-width='" + (kids ? 18 : 12) + "' fill='none' stroke-linecap='round'/><path class='bm-trail' d='" + td + "' stroke='" + (kids ? "#ffb020" : "#f5c542") + "' stroke-width='5' fill='none' stroke-linecap='round'/>";
    var next = null; STOPS.forEach(function (s) { if (!next && (g.s[s.id] | 0) < 3) next = s; });
    STOPS.forEach(function (s) { var n = g.s[s.id] | 0;
      nodes += "<button class='bm-node" + (n >= 3 ? " done" : "") + (next === s ? " next" : "") + "' data-stop='" + s.id + "' type='button' style='left:" + (s.x - 42) + "px;top:" + (s.y - 42) + "px' aria-label='" + esc(s.t) + "'>" + art(s.id) + "<span class='bm-lbl'>" + esc(s.t) + "</span><span class='bm-stars'>" + [1, 2, 3].map(function (k) { return "<i class='" + (n >= k ? "on" : "") + "'>★</i>"; }).join("") + "</span></button>"; });
    var at = {}; api().profiles().forEach(function (pr) { var s = STOPS[furthest(prog(pr.id))], k = at[s.id] = (at[s.id] || 0) + 1;
      pins += "<span class='bm-pin" + (pr.id === P.id ? " me" : "") + "' title='" + esc(pr.name) + "' style='left:" + (s.x + 30 + (k - 1) * 18) + "px;top:" + (s.y - 62) + "px;background:" + (PIN_COL[pr.color] || "#9b6bff") + "'>" + esc(pr.icon) + "</span>"; });
    return "<div class='bm-map' style='height:" + H + "px'><svg class='bm-world' viewBox='0 0 " + W + " " + H + "' width='" + W + "' height='" + H + "'>" + svg + "</svg>" + heads + nodes + pins + "</div>";
  }
  function render() {
    if (!api() || !root) return;
    var P = A.profile(); if (!P) return; var kids = !!P.kids || preview, g = prog(P.id), keep = render.pid === P.id ? root.scrollTop : 0; render.pid = P.id;
    root.innerHTML = "<div class='bm " + (kids ? "kids" : "adult") + "' data-skin='" + (kids ? "kids" : "adult") + "'>" + DEFS +
      "<div class='bm-top'>" + hud(P, g, kids) + "<div class='bm-pills'>" + BIOMES.map(function (b, i) { return "<button data-jump='" + i + "' type='button'" + (i ? "" : " class='on'") + ">" + esc(b.name) + "</button>"; }).join("") + "</div></div>" +
      "<div class='bm-title'><h2>" + (kids ? "Bible Adventure Map" : "The Story of Scripture") + "</h2><p>" + (kids ? "Tap a stop to hear the story, watch, and earn stars! ⭐" : "Genesis → Revelation · 8 regions · all 66 books · tap a lantern to read & watch") + "</p></div>" +
      campHTML(P, g, kids) + mapHTML(P, g, kids) +
      "<div class='bm-end'>“I am the Alpha and the Omega, the First and the Last.” <b>Revelation 22:13</b></div></div>";
    root.scrollTop = keep;
  }

  /* ---------- stop sheet ---------- */
  var wrap = null;
  function sheetEl() { if (!wrap) { wrap = document.createElement("div"); wrap.className = "bm-wrap hidden"; wrap.innerHTML = "<div class='bm-sheet' role='dialog' aria-modal='true'></div>"; document.getElementById("main").appendChild(wrap); wrap.addEventListener("click", onSheet); } return wrap; }
  function setStars(id, n) { var P = api().profile(), g = prog(P.id), was = g.s[id] | 0; if (n <= was) return false; g.s[id] = n; saveProg(P.id, g); if (n >= 3 && was < 3) { var s = BYID[id]; A.toast((P.kids || preview ? "💎 Treasure unlocked: " : "✓ Stop complete · ") + s.tr[0] + " " + s.tr[1], 2400); } return true; }
  function open(id) {
    var s = BYID[id]; if (!s || !api()) return; cur = s; setStars(id, 1); stopTTS();
    var P = A.profile(), kids = !!P.kids || preview, n = prog(P.id).s[id] | 0, b = BIOMES[s.b];
    M = A.D.ready ? matches(s) : { series: [], vids: [], kids: !!P.kids };
    var vids = M.series.map(function (x) { return "<button class='bm-v ser' data-si='" + esc(x.id) + "' type='button'><span class='th' style=\"background-image:url('" + esc(x.poster || x.thumb || "") + "')\"><b>" + (x.count || "") + " parts</b></span><span class='t'>" + esc(x.title) + "</span><span class='c'>Series · " + esc(x.channel || "") + "</span></button>"; }).join("") +
      M.vids.map(function (v, i) { return "<button class='bm-v' data-vi='" + i + "' type='button'><span class='th' style=\"background-image:url('" + A.thumbOf(v.v) + "')\"><b>▶</b></span><span class='t'>" + esc(v.t) + "</span><span class='c'>" + esc(v.a || "") + "</span></button>"; }).join("");
    var el = sheetEl(), sh = el.firstChild; el.className = "bm-wrap " + (kids ? "kids" : "adult");
    sh.innerHTML = "<button class='bm-x' data-close type='button' aria-label='Close'>✕</button><div class='bm-grab'></div>" +
      "<div class='bm-sh-head'>" + art(s.id, "bm-sh-art") + "<div><small>" + esc(b.name) + " · " + esc(s.ref) + "</small><h3>" + esc(s.t) + "</h3><div class='bm-stars big'>" + [1, 2, 3].map(function (k) { return "<i class='" + (n >= k ? "on" : "") + "'>★</i>"; }).join("") + "</div></div></div>" +
      "<p class='bm-sum'>" + esc(kids ? s.kid : s.adult) + "</p>" +
      "<blockquote class='bm-verse'>“" + esc(s.v[1]) + "”<b>— " + esc(s.v[0]) + "</b></blockquote>" +
      "<div class='bm-row'><button class='bm-btn' data-tts type='button'>🔊 Read to Me</button><span class='bm-books'>" + esc(s.books.join(" · ")) + "</span></div>" +
      "<h4>▶ Watch on JesusReels</h4><div class='bm-vrow'>" + (vids || "<div class='bm-empty'>Loading videos…</div>") + "</div>" +
      (n >= 3 ? "<div class='bm-done'>★★★ Completed" + (kids ? " · treasure " + s.tr[0] + " " + esc(s.tr[1]) : "") + "</div>" : "<button class='bm-complete' data-complete type='button'>✓ Complete Stop / Mark Read (+★)</button>") +
      "<p class='bm-hint'>1★ opened · 2★ watched a video · 3★ completed</p>";
    el.classList.remove("hidden"); sh.scrollTop = 0; render();
    if (!A.D.ready) A.dataP.then(function () { if (cur === s && !el.classList.contains("hidden")) open(id); });
  }
  function closeSheet() { stopTTS(); if (wrap) wrap.classList.add("hidden"); cur = null; }
  function burst(btn) { var r = btn.getBoundingClientRect(); for (var i = 0; i < 9; i++) { var e = document.createElement("span"); e.className = "bm-burst"; e.textContent = i % 3 ? "★" : "✦"; e.style.left = (r.left + r.width / 2) + "px"; e.style.top = (r.top + 10) + "px"; e.style.setProperty("--dx", (Math.cos(i / 9 * 6.28) * 90).toFixed(0) + "px"); e.style.setProperty("--dy", (Math.sin(i / 9 * 6.28) * 70 - 60).toFixed(0) + "px"); document.body.appendChild(e); setTimeout(function (x) { return function () { x.remove(); }; }(e), 900); } }
  function watch(list, idx, title, stopId, isCamp) {
    var P = A.profile(); if (stopId) setStars(stopId, 2);
    if (isCamp) { var g = prog(P.id); g.camp[today()] = 1; g.vids++; saveProg(P.id, g); A.toast("🔥 Campfire star earned · watching together"); }
    else { var g2 = prog(P.id); g2.vids++; saveProg(P.id, g2); }
    closeSheet(); A.openList(list, idx, title);
  }
  function onSheet(e) {
    if (e.target === wrap) return closeSheet();
    var b = e.target.closest("button"); if (!b || !cur) return; var s = cur;
    if (b.hasAttribute("data-close")) closeSheet();
    else if (b.hasAttribute("data-tts")) toggleTTS(b, s);
    else if (b.hasAttribute("data-complete")) { burst(b); setStars(s.id, 3); setTimeout(function () { open(s.id); }, 250); }
    else if (b.dataset.vi != null) watch(M.vids, +b.dataset.vi, s.t, s.id);
    else if (b.dataset.si) { setStars(s.id, 2); closeSheet(); A.openSeries(b.dataset.si, 0, M.kids || A.D.kidsSeries.some(function (x) { return x.id === b.dataset.si; })); }
    else if (b.hasAttribute("data-treasure")) {}
  }
  function pouch() {
    var P = A.profile(), g = prog(P.id), el = sheetEl(), sh = el.firstChild; cur = { id: "_pouch" }; el.className = "bm-wrap kids";
    sh.innerHTML = "<button class='bm-x' data-close type='button' aria-label='Close'>✕</button><div class='bm-grab'></div><h3 class='bm-ph'>🎒 " + esc(P.name) + "'s Treasures</h3><p class='bm-sum'>Complete a stop (3★) to unlock its treasure!</p><div class='bm-tgrid'>" +
      STOPS.map(function (s) { var on = (g.s[s.id] | 0) >= 3; return "<div class='bm-t" + (on ? " on" : "") + "'><i>" + (on ? s.tr[0] : "🔒") + "</i><span>" + (on ? esc(s.tr[1]) : esc(s.t)) + "</span></div>"; }).join("") + "</div>";
    el.classList.remove("hidden");
  }
  /* ---------- Read to Me (speechSynthesis) ---------- */
  function stopTTS() { speaking = false; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} var b = wrap && wrap.querySelector("[data-tts]"); if (b) b.textContent = "🔊 Read to Me"; }
  function toggleTTS(b, s) {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") { A.toast("Read-aloud isn't available on this device"); return; }
    if (speaking) { stopTTS(); return; }
    var kids = !!A.profile().kids || preview, u = new SpeechSynthesisUtterance(s.t + ". " + (kids ? s.kid : s.adult) + " " + s.v[0].replace(/–/g, " to ") + ". " + s.v[1]);
    u.lang = "en-US"; u.rate = kids ? 0.92 : 0.98; u.pitch = kids ? 1.08 : 1;
    u.onend = u.onerror = function () { speaking = false; if (b.isConnected) b.textContent = "🔊 Read to Me"; };
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); speaking = true; b.textContent = "⏹ Stop reading"; } catch (e) { A.toast("Read-aloud isn't available on this device"); }
  }
  /* ---------- map events ---------- */
  function onMap(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.stop) open(b.dataset.stop);
    else if (b.dataset.jump != null) { var bi = BIOMES[+b.dataset.jump], map = root.querySelector(".bm-map"), top = root.querySelector(".bm-top"); root.scrollTo({ top: map.offsetTop + bi.y0 - top.offsetHeight + 2, behavior: "smooth" }); }
    else if (b.hasAttribute("data-pouch")) pouch();
    else if (b.hasAttribute("data-skin")) { preview = !preview && !A.profile().kids; render(); }
    else if (b.hasAttribute("data-camp")) { var s = campStop(), m = matches(s); if (m.vids.length) watch(m.vids, 0, "🔥 Daily Campfire · " + s.t, s.id, true); }
  }
  function onScroll() { clearTimeout(onScroll.t); onScroll.t = setTimeout(function () { var map = root.querySelector(".bm-map"), top = root.querySelector(".bm-top"); if (!map) return; var y = root.scrollTop - map.offsetTop + top.offsetHeight + 40, k = 0; BIOMES.forEach(function (b, i) { if (y >= b.y0) k = i; }); root.querySelectorAll(".bm-pills button").forEach(function (x) { var on = +x.dataset.jump === k; if (on !== x.classList.contains("on")) { x.classList.toggle("on", on); if (on) x.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } }); }, 80); }
  function show() { if (!api()) return; root = document.getElementById("bibleView"); if (!root.dataset.b) { root.dataset.b = "1"; root.addEventListener("click", onMap); root.addEventListener("scroll", onScroll, { passive: true }); } visible = true; if (A.profile() && A.profile().kids) preview = false; render(); if (!A.D.ready) A.dataP.then(function () { if (visible) render(); }); }
  function hide() { visible = false; closeSheet(); }
  function bookOf(ref) { var m = String(ref || "").match(/^((?:[1-3]\s)?[A-Za-z][A-Za-z ]*?)\s+\d/); if (!m) return ""; var b = m[1].trim(); if (/^psalm$/i.test(b)) b = "Psalms"; if (/^song of solomon$/i.test(b)) b = "Song of Songs"; return b.toLowerCase(); }
  function stopForRef(ref) { var bk = bookOf(ref); if (!bk) return null; var best = null; STOPS.forEach(function (s) { if (best && best.ref.toLowerCase().indexOf(bk) === 0) return; if (s.books.some(function (x) { return x.toLowerCase() === bk; })) { if (!best || s.ref.toLowerCase().indexOf(bk) === 0) best = s; } }); return best; }
  window.JRBible = {
    show: show, hide: hide,
    verseFor: function (v) { var t = txt(v); for (var i = 0; i < STOPS.length; i++) if (new RegExp(STOPS[i].kw, "i").test(t)) return { ref: STOPS[i].v[0], text: STOPS[i].v[1] }; var s = STOPS[hashStr(String(v.sid || v.id || v.v)) % STOPS.length]; return { ref: s.v[0], text: s.v[1] }; },
    openRef: function (ref) { var s = stopForRef(ref) || STOPS[0]; api().switchTab("bible"); setTimeout(function () { open(s.id); }, 60); },
    state: function () { var P = api().profile(), g = P ? prog(P.id) : { s: {}, camp: {} }, t = totals(g); return { skin: root && root.querySelector(".bm") ? root.querySelector(".bm").dataset.skin : null, biomes: root ? root.querySelectorAll(".bm-bhead").length : 0, stops: root ? root.querySelectorAll(".bm-node").length : 0, pins: root ? root.querySelectorAll(".bm-pin").length : 0, camp: !!(root && root.querySelector(".bm-camp")), stars: t.stars, treasures: t.treasures, sheet: !!(wrap && !wrap.classList.contains("hidden")), books: (function () { var o = {}; STOPS.forEach(function (s) { s.books.forEach(function (b) { o[b] = 1; }); }); return Object.keys(o).length; })() }; },
    STOPS: STOPS, BIOMES: BIOMES
  };
})();
