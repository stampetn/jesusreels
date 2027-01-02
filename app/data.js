/* JesusReels shared Bible data + Buddy reply logic. Used by the app (classic script, globals) AND the Worker (scripts/gen-core.mjs wraps it as an ES module). Bible-100%. */

/* 6 meter bands, 20 levels each */
var BANDS = [
 {em:"❄️", lab:["Chill lang","Chill lang"], v:"mt1128"},
 {em:"🌥️", lab:["Medyo tampo","Medyo tampo"], v:"mt1128"},
 {em:"🌤️", lab:["Tampo na","Tampo na"], v:"mt1128"},
 {em:"🔥", lab:["Super tampo","Super tampo"], v:"mt1128"},
 {em:"🔥🔥", lab:["Galit na","Galit na"], v:"mt1128"},
 {em:"🌋", lab:["Need Jesus now","Need Jesus now"], v:"mt1128"}
];
var GENTLE = ["Let's go gently: take one slow breath, say a short prayer, and take one small forgiveness step. 🤍","Dahan-dahan lang: huminga nang dahan-dahan, magdasal nang maikli, at gumawa ng isang maliit na hakbang ng pagpapatawad. 🤍"];
/* verse: ref, en, tl (TL is short; check against a Tagalog Bible before publishing) */
var V = {
 ps139:["Psalm 139:1-3","O LORD, you have searched me, and you know me. You know my sitting down and my rising up.","Panginoon, sinaliksik mo ako at kilalang-kilala mo ako; alam mo ang aking pag-upo at pagtayo."],
 heb135:["Hebrews 13:5","I will never leave you, nor will I forsake you.","Hindi kita iiwan ni pababayaan man."],
 co134:["1 Corinthians 13:4","Love is patient, love is kind, love doesn't envy.","Ang pag-ibig ay matiyaga at magandang-loob; hindi ito nananaghili."],
 mt523:["Matthew 5:23-24","First be reconciled to your brother, and then come and offer your gift.","Makipagkasundo ka muna sa iyong kapatid, saka ka bumalik at maghandog."],
 col313:["Colossians 3:13","Bear with one another, and forgive each other, as the Lord forgave you.","Magpasensiyahan kayo at magpatawaran, kung paanong pinatawad kayo ng Panginoon."],
 eph426:["Ephesians 4:26","Be angry, and don't sin. Don't let the sun go down on your wrath.","Magalit man kayo, huwag kayong magkasala; huwag ninyong hayaang lumubog ang araw na galit pa kayo."],
 pr151:["Proverbs 15:1","A gentle answer turns away wrath, but a harsh word stirs up anger.","Ang mahinahong sagot ay pumapawi ng galit, ngunit ang masakit na salita ay nagpapaalab nito."],
 mt1128:["Matthew 11:28","Come to me, all you who labor and are heavily burdened, and I will give you rest.","Lumapit kayo sa akin, kayong lahat na nahihirapan at nabibigatan, at bibigyan ko kayo ng kapahingahan."],
 isa4031:["Isaiah 40:31","Those who wait for the LORD will renew their strength.","Ang mga umaasa kay Yahweh ay magkakaroon ng panibagong lakas."],
 eph612:["Ephesians 6:12","Our wrestling is not against flesh and blood, but against the spiritual forces of evil.","Ang ating pakikipaglaban ay hindi laban sa tao, kundi laban sa masasamang espiritu."],
 co1045:["2 Corinthians 10:4-5","The weapons of our warfare are mighty before God to the throwing down of strongholds.","Ang aming mga sandata ay may kapangyarihan ng Diyos upang gibain ang mga kuta."],
 jas47:["James 4:7","Be subject therefore to God. Resist the devil, and he will flee from you.","Pasakop kayo sa Diyos. Labanan ninyo ang diyablo at lalayuan niya kayo."],
 rom1221:["Romans 12:21","Don't be overcome by evil, but overcome evil with good.","Huwag kang padaig sa masama, kundi daigin mo ng mabuti ang masama."],
 ps305:["Psalm 30:5","Weeping may stay for the night, but joy comes in the morning.","Maaaring may luha sa magdamag, ngunit pagsapit ng umaga ay may kagalakan."],
 jer313:["Jeremiah 31:3","Yes, I have loved you with an everlasting love.","Inibig kita ng walang hanggang pag-ibig."],
 ecc31:["Ecclesiastes 3:1","For everything there is a season, and a time for every purpose under heaven.","May kanya-kanyang panahon ang lahat ng bagay sa ilalim ng langit."],
 ps11824:["Psalm 118:24","This is the day that the LORD has made. We will rejoice and be glad in it!","Ito ang araw na ginawa ni Yahweh; tayo'y magalak at magdiwang!"],
 eph431:["Ephesians 4:32","Be kind to one another, tender hearted, forgiving each other, just as God in Christ forgave you.","Maging mabait kayo at maawain sa isa't isa, at magpatawaran, gaya ng pagpapatawad sa inyo ng Diyos kay Cristo."],
 pe48:["1 Peter 4:8","Above all, love one another deeply, for love covers a multitude of sins.","Higit sa lahat, mag-ibigan kayo nang taos, sapagkat tinatakpan ng pag-ibig ang maraming kasalanan."],
 php48:["Philippians 4:8","Whatever is true, honorable, just, pure, lovely: think about these things.","Anumang totoo, marangal, matuwid, malinis at kaibig-ibig: ito ang inyong isipin."],
 ps3418:["Psalm 34:18","The LORD is near to the brokenhearted, and saves those who are crushed in spirit.","Malapit si Yahweh sa mga sugatan ang puso, inililigtas niya ang mga nanlulupaypay."],
 isa4110:["Isaiah 41:10","Don't be afraid, for I am with you. I will strengthen you.","Huwag kang matakot, sapagkat kasama mo ako; palalakasin kita."],
 php44:["Philippians 4:4","Rejoice in the Lord always! Again I will say, Rejoice!","Magalak kayong lagi sa Panginoon! Inuulit ko, magalak kayo!"],
 jn1335:["John 13:35","By this everyone will know that you are my disciples, if you have love for one another.","Kung kayo'y nagmamahalan, makikilala ng lahat na kayo'y mga alagad ko."],
 eph43:["Ephesians 4:3","Be eager to keep the unity of the Spirit in the bond of peace.","Pagsikapan ninyong mapanatili ang pagkakaisang mula sa Espiritu sa pamamagitan ng kapayapaan."],
 jn316:["John 3:16","For God so loved the world, that he gave his one and only Son.","Gayon na lamang ang pag-ibig ng Diyos sa sanlibutan kaya ibinigay niya ang kanyang kaisa-isang Anak."],
 jn812:["John 8:12","Jesus said: I am the light of the world. Whoever follows me will have the light of life.","Sinabi ni Jesus: Ako ang ilaw ng sanlibutan; ang sumusunod sa akin ay magkakaroon ng ilaw ng buhay."],
 mt2820:["Matthew 28:20","I am with you always, even to the end of the age.","Ako'y laging kasama ninyo hanggang sa katapusan ng panahon."],
 mt69:["Matthew 6:9-13","Our Father in heaven, may your name be kept holy. Your Kingdom come...","Ama namin na nasa langit, sambahin nawa ang pangalan mo. Dumating nawa ang kaharian mo..."],
 lk128:["Luke 1:28","Rejoice, you highly favored one! The Lord is with you.","Magalak ka, pinagpala! Ang Panginoon ay sumasaiyo."],
 lk142:["Luke 1:42","Blessed are you among women, and blessed is the fruit of your womb!","Pinagpala ka sa babaing lahat, at pinagpala ang bunga ng iyong sinapupunan!"],
 lk138:["Luke 1:38","Behold, the servant of the Lord; let it be done to me according to your word.","Ako'y alipin ng Panginoon; mangyari nawa sa akin ang ayon sa sinabi mo."],
 isa714:["Isaiah 7:14","The virgin will conceive and bear a son, and shall call his name Immanuel.","Maglilihi ang isang dalaga at manganganak ng lalaki, at tatawagin siyang Emmanuel."],
 mt123:["Matthew 1:23","They shall call his name Immanuel, which means: God with us.","Tatawagin siyang Emmanuel, na ang kahulugan ay: Kasama natin ang Diyos."],
 isa96:["Isaiah 9:6","For to us a child is born... Wonderful Counselor, Mighty God, Prince of Peace.","Isinilang para sa atin ang isang sanggol... Kahanga-hangang Tagapayo, Makapangyarihang Diyos, Prinsipe ng Kapayapaan."],
 lk21011:["Luke 2:10-11","I bring you good news of great joy... a Savior is born to you, who is Christ the Lord.","Dala ko ang mabuting balita na magdudulot ng malaking kagalakan... isinilang sa inyo ang Tagapagligtas, si Cristo ang Panginoon."],
 mic52:["Micah 5:2","But you, Bethlehem... out of you one will come to rule my people.","Ngunit ikaw, Bethlehem... sa iyo magmumula ang mamumuno sa aking bayan."],
 lk14647:["Luke 1:46-47","My soul magnifies the Lord. My spirit rejoices in God my Savior.","Dinadakila ng aking kaluluwa ang Panginoon; nagagalak ang aking espiritu sa Diyos na aking Tagapagligtas."],
 jn114:["John 1:14","The Word became flesh, and lived among us.","Naging tao ang Salita at nanirahan sa piling natin."],
 isa403:["Isaiah 40:3","Prepare the way of the LORD!","Ihanda ninyo ang daraanan ni Yahweh!"],
 rom58:["Romans 5:8","God shows his love for us in that while we were still sinners, Christ died for us.","Ipinakita ng Diyos ang pag-ibig niya sa atin: namatay si Cristo para sa atin habang tayo'y makasalanan pa."],
 isa535:["Isaiah 53:5","He was pierced for our transgressions... by his wounds we are healed.","Siya'y sinugatan dahil sa ating mga kasalanan... dahil sa kanyang mga sugat, tayo'y gumaling."],
 mt286:["Matthew 28:6","He is not here, for he has risen, just like he said.","Wala na siya rito; siya'y muling nabuhay, gaya ng sinabi niya."],
 jn1125:["John 11:25","Jesus said: I am the resurrection and the life.","Sinabi ni Jesus: Ako ang muling pagkabuhay at ang buhay."],
 pr35:["Proverbs 3:5","Trust in the LORD with all your heart, and don't lean on your own understanding.","Magtiwala ka kay Yahweh nang buong puso, at huwag kang manalig sa sarili mong karunungan."],
 ps231:["Psalm 23:1","The LORD is my shepherd: I shall lack nothing.","Si Yahweh ang aking pastol, hindi ako magkukulang."],
 th518:["1 Thessalonians 5:18","In everything give thanks, for this is the will of God in Christ Jesus for you.","Magpasalamat kayo sa lahat ng pagkakataon, sapagkat ito ang kalooban ng Diyos para sa inyo kay Cristo Jesus."],
 jas516:["James 5:16","Pray for one another, that you may be healed.","Ipanalangin ninyo ang isa't isa upang kayo'y gumaling."],
 gal62:["Galatians 6:2","Bear one another's burdens, and so fulfill the law of Christ.","Magtulungan kayo sa pagdadala ng pasanin ng isa't isa, at sa ganitong paraan ay matutupad ninyo ang utos ni Cristo."]
};
var CHEER = ["ps305","jer313","ecc31"];

var VOTD = ["ps11824","mt1128","heb135","co134","pr151","ps305","jer313","isa4031","col313","ecc31","eph426","ps139"];
/* topic: id, label [en,tl] EXACT from spec, keywords, verses, comfort, step, question (each [en,tl]) */
var TOPICS = [
 {id:"ignored",lab:["Feeling ignored","Pakiramdam na hindi pinansin"],kw:["ignor","pinansin","pansin","overlook","left out","forgotten","nakalimutan","invisible"],v:["heb135","ps139"],
  comfort:["Even when no one seems to notice, God sees you fully.","Kahit tila walang nakakapansin, nakikita ka nang buo ng Diyos."],
  step:["Tell God how it feels, just as it is.","Sabihin mo sa Diyos kung ano ang pakiramdam, kung ano talaga ito."],
  q:["What would help you feel seen today?","Ano ang makakatulong para maramdaman mong nakikita ka ngayon?"]},
 {id:"jealous",lab:["Jealousy","Selos"],kw:["jealous","jealousy","envy","selos","naninibugho","nagseselos"],v:["co134"],
  comfort:["Love that is patient and kind has room for everyone, including you.","Ang pag-ibig na mapagpahinuhod at mabait ay may puwang para sa lahat, kasama ka."],
  step:["Pause and name one good thing God has already given you.","Huminto at banggitin ang isang mabuting bagay na ibinigay na sa iyo ng Diyos."],
  q:["What is one good thing you can thank God for today?","Ano ang isang mabuting bagay na maipapasalamat mo sa Diyos ngayon?"]},
 {id:"makeup",lab:["Making up","Gusto mag-ayos"],kw:["mak","ayos","reconcil","sorry","apolog","forgiv","patawad","bati"],v:["mt523","col313"],
  comfort:["Jesus puts peace first and invites us to take the first step toward each other.","Inuuna ni Jesus ang kapayapaan at inaanyayahan tayong gumawa ng unang hakbang patungo sa isa't isa."],
  step:["A kind word or a simple \"kumusta\" to start.","Isang mabait na salita o simpleng \"kumusta\" para magsimula."],
  q:["What small step toward peace feels possible today?","Anong maliit na hakbang patungo sa kapayapaan ang kaya mo ngayon?"]},
 {id:"anger",lab:["Anger","Galit"],kw:["angry","anger","mad ","rage","galit","inis","bwisit","suklam"],v:["eph426","pr151"],
  comfort:["Anger is real, and God gives a way to hold it without letting it rule.","Totoo ang galit, at nagbibigay ang Diyos ng paraan para hawakan ito nang hindi ito ang namamahala."],
  step:["Before the day ends, bring the anger to God and choose a gentle answer.","Bago matapos ang araw, dalhin ang galit sa Diyos at pumili ng malumanay na sagot."],
  q:["What would a gentle answer look like right now?","Ano ang magiging malumanay na sagot ngayon?"]},
 {id:"tired",lab:["Tired","Pagod"],kw:["tired","exhaust","burn","drain","pagod","hapo","pahinga","rest","puyat"],v:["mt1128","isa4031"],
  comfort:["Jesus invites the weary to come to him and find rest.","Inaanyayahan ni Jesus ang mga pagod na lumapit sa kanya at makahanap ng pahinga."],
  step:["Set down one thing for a moment and rest in him.","Ibaba muna ang isang bagay sandali at magpahinga sa kanya."],
  q:["What is one thing you can set down today?","Ano ang isang bagay na puwede mong ibaba muna ngayon?"]}
];
var TOPIC_BY_ID = {}; TOPICS.forEach(function(t){TOPIC_BY_ID[t.id]=t;});
var STARTERS = ["ignored","jealous","makeup"];
var CHIP_TOPICS = ["ignored","jealous","makeup","anger","tired"];

var PRAYER = {
 morning:{en:"Lord, thank You for this new day. Hold my heart steady. Give me peace for what I can't control, wisdom for what I can, and kindness for everyone I meet. Amen.",tl:"Panginoon, salamat sa bagong araw. Patatagin Mo ang puso ko. Bigyan Mo ako ng kapayapaan sa hindi ko kontrolado, karunungan sa kaya kong gawin, at kabutihan sa lahat ng makakasalubong ko. Amen."},
 level:{en:"Lord, thank You for knowing exactly how this heart feels today. Be near, calm what is loud inside, and show one small next step. Amen.",tl:"Panginoon, salamat at alam Mo kung ano ang nararamdaman ng pusong ito ngayon. Lumapit Ka, patahimikin Mo ang maingay sa loob, at ipakita Mo ang isang maliit na susunod na hakbang. Amen."},
 pray:{en:"Pray: \"Father, this is a spiritual battle, not a battle against a person. Cover me with Your peace. Amen.\"",tl:"Manalangin: \"Ama, espirituwal na laban ito, hindi laban sa isang tao. Balutin Mo ako ng Iyong kapayapaan. Amen.\""},
 declare:{en:"Declare: \"God's power is stronger than anything that weighs on me. I stand in the Lord.\"",tl:"Ipahayag: \"Mas malakas ang kapangyarihan ng Diyos kaysa anumang bumibigat sa akin. Nakatayo ako sa Panginoon.\""},
 forgive:{en:"Forgive: \"Lord, help me overcome evil with good, and let go of what hurts.\"",tl:"Magpatawad: \"Panginoon, tulungan Mo akong daigin ng mabuti ang masama, at bumitaw sa masasakit.\""}
};

var T = {
 en:{sub:"You're not alone.",mq:"What's your level today?",today:"Today",todaySub:"Verse of the Day • Morning Prayer • 30 sec",chat:"Chat",share:"Share Result",send:"Send",ph:"Tell me what's on your heart…",trust:"Your chats stay on your phone",statusSleep:"Sleeping",statusOn:"Online - Ready",aiSoon:"AI - Coming Soon",aiOn:"AI - Online",
  welcomeT:"Kamusta? Anong level ka ngayon?",welcomeS:"Move the Mood Meter above, or choose a topic.",cheer:"Cheer Me Up",warf:"Spiritual Warfare",
  bTalk:"Talk About This Level",bPray:"Prayer",bVerse:"Verse for This Level",mShare:"Share Result",mPrayer:"Prayer",mVerse:"Verse",
  morning:"Morning Prayer • 30 sec",morningT:"Morning Prayer",amen:"Amen",close:"Close",copy:"Copy text",copied:"Copied!",nat:"Share…",
  streak:"Day {n} - Check your mood level today",footer:"JesusTV.app - 100% Based on the Bible",shareCopy:"I'm {n}/120 Today - {ref} - JesusTV.app",
  talkMsg:"Talk About This Level",prayMsg:"Prayer",verseMsg:"Verse for This Level",
  scan:"Mood level {n}/120 — {l}. Whatever this level feels like, you are not alone. What would you like to do?",
  scanCheer:"You're doing great, keep smiling! 🌈",
  pray:"Pray",declare:"Declare",forgive:"Forgive",warfNote:"⚔️ Spiritual Warfare: tampo can be a spiritual battle, not against a person. Choose: Pray • Declare • Forgive",cheerIntro:"Here's some joy for you! 🌈",
  verseWord:"Verse",stepWord:"One small step",talkComfort:"God meets you right at this level, wherever it is."},
 tl:{sub:"Hindi ka nag-iisa.",mq:"Anong level ka ngayon?",today:"Ngayon",todaySub:"Verse Ngayong Araw • Panalangin sa Umaga • 30 seg",chat:"Chat",share:"I-share ang Resulta",send:"Ipadala",ph:"Sabihin mo kung ano ang nasa puso mo…",trust:"Nasa phone mo lang ang chats mo",statusSleep:"Sleeping",statusOn:"Online - Ready",aiSoon:"AI - Coming Soon",aiOn:"AI - Online",
  welcomeT:"Kamusta? Anong level ka ngayon?",welcomeS:"Galawin ang Mood Meter sa itaas, o pumili ng paksa.",cheer:"Pasayahin Ako",warf:"Spiritual Warfare",
  bTalk:"Pag-usapan ang Level na Ito",bPray:"Panalangin",bVerse:"Verse para sa Level na Ito",mShare:"I-share ang Resulta",mPrayer:"Panalangin",mVerse:"Verse",
  morning:"Panalangin sa Umaga • 30 seg",morningT:"Panalangin sa Umaga",amen:"Amen",close:"Isara",copy:"Kopyahin",copied:"Nakopya!",nat:"I-share…",
  streak:"Araw {n} - I-check ang mood level mo ngayon",footer:"JesusTV.app - 100% Based on the Bible",shareCopy:"Ako ay {n}/120 Ngayon - {ref} - JesusTV.app",
  talkMsg:"Pag-usapan ang Level na Ito",prayMsg:"Panalangin",verseMsg:"Verse para sa Level na Ito",
  scan:"Mood level {n}/120 — {l}. Anuman ang pakiramdam ng level na ito, hindi ka nag-iisa. Ano ang gusto mong gawin?",
  scanCheer:"Ang galing mo, smile lang! 🌈",
  pray:"Manalangin",declare:"Ipahayag",forgive:"Magpatawad",warfNote:"⚔️ Spiritual Warfare: puwedeng espirituwal na laban ang tampo, hindi laban sa isang tao. Pumili: Manalangin • Ipahayag • Magpatawad",cheerIntro:"Heto ang kaunting saya para sa iyo! 🌈",
  verseWord:"Verse",stepWord:"Isang maliit na hakbang",talkComfort:"Sasalubungin ka ng Diyos sa level na ito, nasaan ka man."}
};


/* ===== Healing Room content (Jesus-centered, Scripture-first, ecumenical, Catholic-friendly) ===== */
var LOVE_V = ["col313","eph431","pe48","rom1221"];
var NUDGE_V = ["php48","ps3418","isa4110"];
var PRAISE_V = ["ps11824","ps305","php44","jer313","th518"];
var MOMENT_V = ["mt1128","isa4031","heb135","ps3418","isa4110","mt2820","jas516","ps231"];
var UNITY_V = ["jn1335","eph43"];
var ENCOURAGE_V = ["isa4110","heb135","mt2820","ps231","jer313","gal62","pr35","jn812"];
var FAV_VERSES = ["jn316","mt1128","ps231","jer313","isa4110","php44","pr35","jn812","mt2820","rom58","co134","ps3418"];
var QOTD = [
 ["What is one way Jesus showed you His love this week? (1 John 4:19)","Ano ang isang paraan na ipinakita sa iyo ni Jesus ang pag-ibig Niya ngayong linggo? (1 Juan 4:19)"],
 ["Which verse has carried you through a hard day? Share it to bless someone.","Anong verse ang tumulong sa iyo sa isang mahirap na araw? I-share para makapagpala."],
 ["Who can you bless with a kind word today? (Ephesians 4:32)","Sino ang mapagpapala mo ng mabait na salita ngayon? (Efeso 4:32)"],
 ["What are you thanking God for today? (1 Thessalonians 5:18)","Ano ang ipinagpapasalamat mo sa Diyos ngayon? (1 Tesalonica 5:18)"],
 ["Where did you see God's goodness today, even in a small thing?","Saan mo nakita ang kabutihan ng Diyos ngayon, kahit sa maliit na bagay?"],
 ["What does \"Come to me, all who are weary\" (Matthew 11:28) mean for you today?","Ano ang ibig sabihin para sa iyo ng \"Lumapit kayo sa akin\" (Mateo 11:28) ngayon?"],
 ["Share one answered prayer, big or small. Thank God!","Mag-share ng isang sinagot na panalangin, malaki man o maliit. Salamat sa Diyos!"]
];
var STARTER_Q = [
 ["🤍 Let's pray for one another today (James 5:16). Who would like prayer?","🤍 Magdasal tayo para sa isa't isa ngayon (Santiago 5:16). Sino ang gustong ipagdasal?"],
 ["🌅 Share one blessing from today, however small.","🌅 Mag-share ng isang biyaya ngayong araw, gaano man kaliit."],
 ["📖 What verse is in your heart right now?","📖 Anong verse ang nasa puso mo ngayon?"],
 ["💛 Encourage someone in the room with a verse or a kind word.","💛 Palakasin ang loob ng isang tao rito sa pamamagitan ng verse o mabait na salita."]
];
/* Prayer moments, Asia/Manila. Angelus at 12:00 and 18:00 */
var MOMENTS = [[6,0,"moment"],[12,0,"angelus"],[18,0,"angelus"],[21,0,"moment"]];
var PRAYERS2 = {
 ourfather:{en:"Our Father in heaven, holy be your name. Your Kingdom come, your will be done, on earth as in heaven. Give us today our daily bread. Forgive us our sins, as we forgive those who sin against us. Lead us not into temptation, but deliver us from evil. Amen. (Matthew 6:9-13)",tl:"Ama namin, sumasalangit ka, sambahin ang ngalan mo. Mapasaamin ang kaharian mo. Sundin ang loob mo, dito sa lupa para nang sa langit. Bigyan mo kami ngayon ng aming kakanin sa araw-araw. At patawarin mo kami sa aming mga sala, para nang pagpapatawad namin sa nagkakasala sa amin. At huwag mo kaming ipahintulot sa tukso, at iadya mo kami sa lahat ng masama. Amen. (Mateo 6:9-13)"},
 greeting:{en:"\"Rejoice, highly favored one! The Lord is with you.\" (Luke 1:28) \"Blessed are you among women, and blessed is the fruit of your womb!\" (Luke 1:42) Jesus, Son of God, thank You for coming to be with us. Amen.",tl:"\"Magalak ka, pinagpala! Ang Panginoon ay sumasaiyo.\" (Lucas 1:28) \"Pinagpala ka sa babaing lahat, at pinagpala ang bunga ng iyong sinapupunan!\" (Lucas 1:42) Jesus, Anak ng Diyos, salamat sa pagparito Mo upang makasama kami. Amen."},
 angelus:{en:"The Angelus: \"The Word became flesh and lived among us\" (John 1:14). Let's pause and pray: Lord Jesus, be with us at this hour. Amen.",tl:"Ang Angelus: \"Naging tao ang Salita at nanirahan sa piling natin\" (Juan 1:14). Huminto tayo at manalangin: Panginoong Jesus, samahan Mo kami sa oras na ito. Amen."}
};
/* Simbang Gabi Dec 16-24 (9 dawn Masses). One verse per day */
var SG_V = ["isa403","isa714","mic52","lk128","lk138","lk142","lk14647","mt123","lk21011"];
function phParts(ms){ var d=new Date((ms===undefined?Date.now():ms)+8*36e5); return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate(),h:d.getUTCHours(),mi:d.getUTCMinutes(),dow:d.getUTCDay()}; }
function phDayNum(ms){ return Math.floor(((ms===undefined?Date.now():ms)+8*36e5)/864e5); }
function easterUTC(y){ var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1; return Date.UTC(y,mo-1,da); }
function dayUTC(y,m,d){ return Date.UTC(y,m-1,d); }
/* Liturgical season for a PH date: advent | christmas | lent | holyweek | easter | ordinary */
function liturgical(ms){
  var p=phParts(ms), t=dayUTC(p.y,p.m,p.d), E=easterUTC(p.y), D=864e5;
  var xmas=dayUTC(p.y,12,25), xdow=new Date(xmas).getUTCDay(), adv1=xmas-((xdow===0?7:xdow)+21)*D;
  var ash=E-46*D, palm=E-7*D, pent=E+49*D;
  /* Christmas season to the Baptism of the Lord (Sunday after Jan 6, simplified) */
  var jan6=dayUTC(p.y,1,6), j6d=new Date(jan6).getUTCDay(), bapt=jan6+((7-j6d)%7||7)*D;
  if(t<=bapt) return "christmas";
  if(t>=xmas) return "christmas";
  if(t>=adv1) return "advent";
  if(t>=ash&&t<palm) return "lent";
  if(t>=palm&&t<E) return "holyweek";
  if(t>=E&&t<=pent) return "easter";
  return "ordinary";
}
var SEASONS = {
 advent:{lab:["Advent","Adbiyento"],em:"🕯️",v:["isa403","isa714","isa96","lk138"],skin:"advent"},
 christmas:{lab:["Christmas","Pasko"],em:"⭐",v:["lk21011","jn114","isa96","mt123"],skin:"christmas"},
 lent:{lab:["Lent","Kuwaresma"],em:"✝️",v:["rom58","isa535","jn316","mt1128"],skin:""},
 holyweek:{lab:["Holy Week","Semana Santa"],em:"✝️",v:["isa535","rom58","jn316"],skin:""},
 easter:{lab:["Easter","Pasko ng Pagkabuhay"],em:"🌅",v:["mt286","jn1125","ps11824"],skin:""},
 ordinary:{lab:["Ordinary Time","Karaniwang Panahon"],em:"🕊️",v:["jn812","ps231","mt2820"],skin:""}
};
/* Simbang Gabi: returns {night:1..9} on Dec 16-24, or {inDays:n} before Dec 16 in December */
function simbangGabi(ms){ var p=phParts(ms); if(p.m!==12) return null; if(p.d>=16&&p.d<=24) return {night:p.d-15}; if(p.d<16) return {inDays:16-p.d}; return null; }
/* Daily verse: Simbang Gabi verse on Dec 16-24, else a season verse, else the VOTD rotation */
function dailyVerseId(ms){ var sg=simbangGabi(ms); if(sg&&sg.night) return SG_V[sg.night-1]; var s=SEASONS[liturgical(ms)], n=phDayNum(ms); if(s&&liturgical(ms)!=="ordinary") return s.v[n%s.v.length]; return VOTD[n%VOTD.length]; }


function clamp(n){ n=Math.round(+n)||1; return Math.max(1,Math.min(120,n)); }
function band(n){ return BANDS[Math.min(5,Math.floor((clamp(n)-1)/20))]; }
function fmt(s,o){ return s.replace(/\{(\w+)\}/g,function(_,k){return o[k];}); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function bandLabel(n,l){ var b=band(n); return b.lab[l==="en"?0:1]; }

function detectTopic(text){
  var s=(text||"").toLowerCase().trim(), i, k, best=null, bestN=0;
  for(i=0;i<TOPICS.length;i++){ if(s===TOPICS[i].lab[0].toLowerCase()||s===TOPICS[i].lab[1].toLowerCase()) return TOPICS[i]; }
  s=" "+s+" ";
  for(i=0;i<TOPICS.length;i++){ var n=0; for(k=0;k<TOPICS[i].kw.length;k++){ if(s.indexOf(TOPICS[i].kw[k])>-1) n++; } if(n>bestN){best=TOPICS[i];bestN=n;} }
  return best;
}
function vline(id,lg){ var v=V[id]; return T[lg].verseWord+": "+v[0]+" - "+v[lg==="en"?1:2]; }
function getReply(text, lv, lg, opts){
  lg = lg==="en"?"en":"tl"; lv = clamp(lv); var j=lg==="en"?0:1; opts=opts||{};
  var tp = opts.topic ? TOPIC_BY_ID[opts.topic] : detectTopic(text);
  var vid, comfort, step, q;
  if(tp){ vid=tp.v[0]; comfort=tp.comfort[j]; step=tp.step[j]; q=tp.q[j]; }
  else { vid=band(lv).v; comfort=T[lg].talkComfort; step=(lg==="en"?"Come to Jesus just as you are and let him give you rest.":"Lumapit kay Jesus kung ano ka, at hayaan siyang magbigay ng pahinga."); q=(lg==="en"?"What is on your heart right now?":"Ano ang nasa puso mo ngayon?"); }
  var vl = vline(vid,lg)+(tp && tp.v.length>1 ? "\n"+vline(tp.v[1],lg) : "");
  var out = comfort+"\n\n"+vl+"\n\n"+T[lg].stepWord+": "+step;
  if(lv>=80) out += "\n\n"+GENTLE[j];
  out += "\n\n🙏 "+q;
  return out;
}
