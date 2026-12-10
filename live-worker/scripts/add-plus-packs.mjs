// Adds the two JesusReels+ lesson packs (Armor of God, Heroes of Faith) to app/lessons.json. Idempotent. TL text is flagged for native review.
import fs from "node:fs";
const F = new URL("../../app/lessons.json", import.meta.url);
const d = JSON.parse(fs.readFileSync(F, "utf8"));
const T = (en, tl) => ({ en, tl });
const L = (path, n, title, ref, quote, explain, reflect, action, mem, qs) => ({ id: path.slice(0, 5) === "armor" ? "armor" + String(n).padStart(2, "0") : "hero" + String(n).padStart(2, "0"), path, n, title, ref, quote, explain, reflect, action, mem,
  quiz: qs.map((q) => ({ q: q[0], a: q[1], c: q[2] })) });
const armor = [
  L("armor", 1, T("The belt of truth", "Ang pamigkis ng katotohanan"), "Ephesians 6:14",
    T("Stand therefore, having the belt of truth buckled around your waist.", "Kaya't tumayo kayong matatag, na nakabigkis ang katotohanan sa inyong baywang."),
    T("A soldier's belt held everything together. Jesus is the Truth (John 14:6). When we know what God says about us and about Him, lies lose their grip. Truth is not a weapon to hurt people, it is what holds us steady.", "Hawak ng pamigkis ng sundalo ang lahat ng kasuotan. Si Jesus ang Katotohanan (Juan 14:6). Kapag alam natin ang sinasabi ng Diyos tungkol sa Kanya at sa atin, humihina ang kapangyarihan ng mga kasinungalingan. Hindi panakit ang katotohanan; ito ang nagpapatatag sa atin."),
    T("What lie do you sometimes believe about yourself? What does God say instead?", "Anong kasinungalingan ang minsan mong pinaniniwalaan tungkol sa sarili mo? Ano ang sinasabi ng Diyos?"),
    T("Write one true thing God says about you and say it out loud.", "Isulat ang isang totoong sinasabi ng Diyos tungkol sa iyo at sabihin ito nang malakas."),
    T("Stand therefore, having the belt of truth buckled around your waist.", "Kaya't tumayo kayong matatag, na nakabigkis ang katotohanan sa inyong baywang."),
    [[T("What does the belt of truth hold together?", "Ano ang pinagsasama-sama ng pamigkis ng katotohanan?"), [T("Everything else we wear", "Lahat ng iba pang kasuotan"), T("Only our shoes", "Mga sapatos lang"), T("Nothing", "Wala")], 0],
     [T("Who is the Truth?", "Sino ang Katotohanan?"), [T("Jesus", "Si Jesus"), T("The crowd", "Ang karamihan"), T("Our feelings", "Ang damdamin natin")], 0],
     [T("Which passage was today's lesson from?", "Saang talata galing ang lesson ngayon?"), [T("Ephesians 6:14", "Ephesians 6:14"), T("Psalm 23:1", "Psalm 23:1"), T("John 3:16", "John 3:16")], 0]]),
  L("armor", 2, T("Righteousness and peace", "Katuwiran at kapayapaan"), "Ephesians 6:14-15",
    T("Having put on the breastplate of righteousness, and having fitted your feet with the preparation of the Good News of peace.", "Suot ang baluti ng katuwiran, at ang mga paa ay nakasapatos ng kahandaan mula sa Magandang Balita ng kapayapaan."),
    T("The breastplate guards the heart. Our right standing with God comes from Jesus, not from being perfect. The shoes of peace make us ready to go and share Good News, and to be peacemakers at home, at school and online.", "Pinoprotektahan ng baluti ang puso. Ang pagiging matuwid natin sa Diyos ay mula kay Jesus, hindi sa pagiging perpekto. Ang sapatos ng kapayapaan ay naghahanda sa atin na magbahagi ng Magandang Balita at maging tagapamayapa sa bahay, paaralan at online."),
    T("Where could you be a peacemaker this week?", "Saan ka puwedeng maging tagapamayapa ngayong linggo?"),
    T("Do one kind thing to bring peace to someone you've argued with.", "Gumawa ng isang mabait na bagay para magkaroon ng kapayapaan sa nakaalitan mo."),
    T("Having put on the breastplate of righteousness.", "Suot ang baluti ng katuwiran."),
    [[T("What does the breastplate protect?", "Ano ang pinoprotektahan ng baluti?"), [T("The heart", "Ang puso"), T("The hands", "Ang mga kamay"), T("The eyes", "Ang mga mata")], 0],
     [T("Where does our right standing with God come from?", "Saan galing ang pagiging matuwid natin sa Diyos?"), [T("Jesus", "Kay Jesus"), T("Being perfect", "Sa pagiging perpekto"), T("Being popular", "Sa pagiging sikat")], 0],
     [T("What are the shoes of peace for?", "Para saan ang sapatos ng kapayapaan?"), [T("Sharing Good News and making peace", "Pagbabahagi ng Magandang Balita at paggawa ng kapayapaan"), T("Running away", "Pagtakbo palayo"), T("Winning arguments", "Pagpanalo sa away")], 0]]),
  L("armor", 3, T("Shield of faith, helmet of salvation", "Kalasag ng pananampalataya, turbante ng kaligtasan"), "Ephesians 6:16-17",
    T("Above all, taking up the shield of faith, and take the helmet of salvation.", "Higit sa lahat, kunin ang kalasag ng pananampalataya, at ang turbante ng kaligtasan."),
    T("Faith is trusting God when doubts and worries fly at us like arrows. We lift the shield by remembering His promises. The helmet of salvation guards our mind: we belong to Jesus, and nothing can take that away.", "Ang pananampalataya ay pagtitiwala sa Diyos kapag dumarating ang pagdududa at pag-aalala na parang mga palaso. Itinataas natin ang kalasag sa pag-alala sa Kanyang mga pangako. Binabantayan ng turbante ng kaligtasan ang isip natin: kay Jesus tayo, at walang makakaagaw nito."),
    T("What worry do you need to hand to God today?", "Anong alalahanin ang kailangan mong ibigay sa Diyos ngayon?"),
    T("When a worry comes today, stop and pray one sentence: \"Jesus, I trust You.\"", "Kapag may dumating na alalahanin ngayon, huminto at ipanalangin: \"Jesus, nagtitiwala ako sa Iyo.\""),
    T("Above all, taking up the shield of faith.", "Higit sa lahat, kunin ang kalasag ng pananampalataya."),
    [[T("What can the shield of faith stop?", "Ano ang kayang pigilan ng kalasag ng pananampalataya?"), [T("The fiery darts of the evil one", "Ang mga nag-aapoy na palaso ng masama"), T("The rain", "Ang ulan"), T("Homework", "Ang takdang-aralin")], 0],
     [T("What does the helmet of salvation remind us?", "Ano ang ipinaaalala ng turbante ng kaligtasan?"), [T("We belong to Jesus", "Kay Jesus tayo"), T("We must earn it", "Kailangan natin itong pagsikapan"), T("It can be lost easily", "Madali itong mawala")], 0],
     [T("What does faith do when worries come?", "Ano ang ginagawa ng pananampalataya kapag may alalahanin?"), [T("Trusts God", "Nagtitiwala sa Diyos"), T("Hides", "Nagtatago"), T("Panics", "Nagpa-panic")], 0]]),
  L("armor", 4, T("The sword of the Spirit and prayer", "Ang tabak ng Espiritu at panalangin"), "Ephesians 6:17-18",
    T("The sword of the Spirit, which is the word of God; with all prayer and requests, praying at all times in the Spirit.", "Ang tabak ng Espiritu, na siyang salita ng Diyos; na may buong panalangin at pagsusumamo, laging nananalangin sa Espiritu."),
    T("The sword is the only piece we use to answer back. Jesus answered temptation with Scripture (Matthew 4). Memorized verses become our sword. And all the armor works best when we pray, staying close to the Captain.", "Ang tabak lang ang kagamitang ginagamit nating pansagot. Sinagot ni Jesus ang tukso gamit ang Kasulatan (Mateo 4). Ang mga kabisadong talata ang nagiging tabak natin. At pinakamahusay gumana ang buong kasuotan kapag nananalangin tayo at nananatiling malapit sa Kapitan."),
    T("Which verse could be your sword when you feel afraid?", "Anong talata ang puwedeng maging tabak mo kapag natatakot ka?"),
    T("Save one verse to My Verses and review it today.", "I-save ang isang talata sa Mga Verse Ko at balikan ito ngayon."),
    T("The sword of the Spirit, which is the word of God.", "Ang tabak ng Espiritu, na siyang salita ng Diyos."),
    [[T("What is the sword of the Spirit?", "Ano ang tabak ng Espiritu?"), [T("The word of God", "Ang salita ng Diyos"), T("A strong voice", "Isang malakas na boses"), T("A loud argument", "Isang matinding pagtatalo")], 0],
     [T("How did Jesus answer temptation?", "Paano sinagot ni Jesus ang tukso?"), [T("With Scripture", "Sa pamamagitan ng Kasulatan"), T("By ignoring it", "Sa hindi pagpansin"), T("By arguing", "Sa pakikipagtalo")], 0],
     [T("What helps all the armor work best?", "Ano ang nagpapagana nang pinakamahusay sa buong kasuotan?"), [T("Prayer", "Panalangin"), T("Silence only", "Katahimikan lang"), T("Hurrying", "Pagmamadali")], 0]])
];
const hero = [
  L("hero", 1, T("David and the giant", "Si David at ang higante"), "1 Samuel 17:45-47",
    T("The battle is Yahweh's.", "Sa Panginoon ang pakikipaglaban."),
    T("Everyone saw a giant; David saw a God who is bigger. He didn't win with Saul's armor but with trust. Our giants may be fear, a hard exam or an unkind group. Courage isn't feeling strong, it is remembering who fights for us.", "Higante ang nakita ng lahat; ang nakita ni David ay Diyos na mas dakila. Hindi siya nanalo dahil sa baluti ni Saul kundi sa pagtitiwala. Ang higante natin ay maaaring takot, mahirap na pagsusulit o hindi mabait na barkada. Ang tapang ay hindi pakiramdam ng lakas, kundi pag-alala kung sino ang lumalaban para sa atin."),
    T("What is the giant you're facing right now?", "Ano ang higanteng hinaharap mo ngayon?"),
    T("Pray about your giant and take one small brave step today.", "Ipanalangin ang higante mo at gumawa ng isang maliit na matapang na hakbang ngayon."),
    T("The battle is Yahweh's.", "Sa Panginoon ang pakikipaglaban."),
    [[T("Who did David trust?", "Kanino nagtiwala si David?"), [T("God", "Sa Diyos"), T("His own strength only", "Sa sariling lakas lang"), T("King Saul's armor", "Sa baluti ni Haring Saul")], 0],
     [T("What did David say about the battle?", "Ano ang sinabi ni David tungkol sa labanan?"), [T("It is the Lord's", "Sa Panginoon ito"), T("It's too hard", "Napakahirap nito"), T("It is mine alone", "Akin lang ito")], 0],
     [T("Courage means:", "Ang tapang ay:"), [T("Remembering who fights for us", "Pag-alala kung sino ang lumalaban para sa atin"), T("Never feeling afraid", "Hindi kailanman natatakot"), T("Being the strongest", "Pagiging pinakamalakas")], 0]]),
  L("hero", 2, T("Daniel in the lions' den", "Si Daniel sa yungib ng mga leon"), "Daniel 6:22",
    T("My God has sent his angel, and has shut the lions' mouths.", "Ipinadala ng aking Diyos ang Kanyang anghel at tinikom ang mga bibig ng mga leon."),
    T("Daniel prayed to God three times a day, even when it became against the law. He chose to be faithful when it was costly, and God was with him in the den. Faithfulness in small daily habits prepares us for big moments.", "Nanalangin si Daniel sa Diyos tatlong beses sa isang araw, kahit ipinagbawal na ito. Pinili niyang maging tapat kahit may kapalit, at kasama niya ang Diyos sa yungib. Ang katapatan sa maliliit na pang-araw-araw na gawi ang naghahanda sa atin para sa malalaking sandali."),
    T("What daily habit helps you stay close to God?", "Anong pang-araw-araw na gawi ang tumutulong sa iyong manatiling malapit sa Diyos?"),
    T("Pick a regular time to pray each day this week.", "Pumili ng regular na oras para magdasal araw-araw ngayong linggo."),
    T("My God has sent his angel, and has shut the lions' mouths.", "Ipinadala ng aking Diyos ang Kanyang anghel at tinikom ang mga bibig ng mga leon."),
    [[T("How often did Daniel pray?", "Gaano kadalas nanalangin si Daniel?"), [T("Three times a day", "Tatlong beses sa isang araw"), T("Once a year", "Isang beses sa isang taon"), T("Never", "Hindi kailanman")], 0],
     [T("Who shut the lions' mouths?", "Sino ang tumikom sa bibig ng mga leon?"), [T("God, by his angel", "Ang Diyos, sa pamamagitan ng anghel")  , T("The king's guards", "Ang mga bantay ng hari"), T("Daniel's friends", "Ang mga kaibigan ni Daniel")], 0],
     [T("What prepares us for big moments?", "Ano ang naghahanda sa atin para sa malalaking sandali?"), [T("Small daily faithfulness", "Maliit na pang-araw-araw na katapatan"), T("Luck", "Swerte"), T("Being loud", "Pagiging maingay")], 0]]),
  L("hero", 3, T("Esther: for such a time as this", "Si Esther: para sa panahong ito"), "Esther 4:14",
    T("Who knows if you haven't come to the kingdom for such a time as this?", "Sino ang nakakaalam kung hindi ka dumating sa kaharian para sa panahong ito?"),
    T("Esther was an orphan who became queen. When her people were in danger, she risked speaking up. God places each of us somewhere on purpose: a home, a class, a team. Courage and kindness there can change a lot.", "Si Esther ay ulilang naging reyna. Nang manganib ang kanyang bayan, isinapalaran niyang magsalita. Inilalagay tayo ng Diyos sa isang lugar nang may layunin: tahanan, klase, grupo. Malaki ang nababago ng tapang at kabaitan doon."),
    T("Where has God placed you, and who could you help there?", "Saan ka inilagay ng Diyos, at sino ang matutulungan mo roon?"),
    T("Speak up kindly for someone today, or encourage them.", "Ipagtanggol nang mabait ang isang tao ngayon, o palakasin ang loob niya."),
    T("Who knows if you have come for such a time as this?", "Sino ang nakakaalam kung dumating ka para sa panahong ito?"),
    [[T("Who was Esther?", "Sino si Esther?"), [T("A queen who helped her people", "Reynang tumulong sa kanyang bayan"), T("A soldier", "Isang sundalo"), T("A shepherd", "Isang pastol")], 0],
     [T("What did she risk?", "Ano ang isinapalaran niya?"), [T("Speaking up to the king", "Ang pagsasalita sa hari"), T("Her shoes", "Ang kanyang sapatos"), T("Nothing", "Wala")], 0],
     [T("God places us where we are:", "Inilalagay tayo ng Diyos kung nasaan tayo:"), [T("On purpose", "Nang may layunin"), T("By accident", "Nang hindi sinasadya"), T("To be ignored", "Para hindi mapansin")], 0]]),
  L("hero", 4, T("Joseph: God meant it for good", "Si Jose: ginawa itong mabuti ng Diyos"), "Genesis 50:20",
    T("You meant evil against me, but God meant it for good.", "Masama ang binalak ninyo laban sa akin, ngunit ginawa itong mabuti ng Diyos."),
    T("Joseph's brothers sold him, yet God used the hard years to save many families. Joseph chose forgiveness instead of revenge. God can bring good out of what hurt us, and forgiving frees our own heart.", "Ipinagbili si Jose ng mga kapatid niya, ngunit ginamit ng Diyos ang mahihirap na taon para iligtas ang maraming pamilya. Pinili ni Jose ang pagpapatawad kaysa paghihiganti. Kaya ng Diyos na gumawa ng mabuti mula sa sakit, at napalalaya ng pagpapatawad ang sarili nating puso."),
    T("Is there someone you need to forgive, or a hurt you can give to God?", "May kailangan ka bang patawarin, o sakit na maibibigay mo sa Diyos?"),
    T("Pray for the person who hurt you, even one short sentence.", "Ipanalangin ang taong nanakit sa iyo, kahit isang maikling pangungusap."),
    T("You meant evil, but God meant it for good.", "Masama ang binalak ninyo, ngunit ginawa itong mabuti ng Diyos."),
    [[T("What did Joseph choose?", "Ano ang pinili ni Jose?"), [T("Forgiveness", "Pagpapatawad"), T("Revenge", "Paghihiganti"), T("To forget his family", "Kalimutan ang pamilya")], 0],
     [T("What can God do with what hurt us?", "Ano ang kayang gawin ng Diyos sa sakit natin?"), [T("Bring good out of it", "Gumawa ng mabuti mula rito"), T("Nothing", "Wala"), T("Make it worse", "Palalain ito")], 0],
     [T("Forgiving frees:", "Ang pagpapatawad ay nagpapalaya sa:"), [T("Our own heart", "Sarili nating puso"), T("Only the other person", "Ibang tao lang"), T("Nobody", "Walang sinuman")], 0]])
];
const packs = [
  { id: "armor", icon: "🛡️", free: false, plus: true, title: T("Armor of God", "Kasuotang Pandigma ng Diyos"), desc: T("4 lessons from Ephesians 6: stand firm with truth, faith and prayer. (JesusReels+)", "4 lesson mula sa Efeso 6: tumayo nang matatag sa katotohanan, pananampalataya at panalangin. (JesusReels+)"), lessons: armor.map((l) => l.id) },
  { id: "heroes", icon: "🦁", free: false, plus: true, title: T("Heroes of Faith", "Mga Bayani ng Pananampalataya"), desc: T("4 lessons: David, Daniel, Esther and Joseph. (JesusReels+)", "4 lesson: si David, Daniel, Esther at Jose. (JesusReels+)"), lessons: hero.map((l) => l.id) }
];
d.paths = d.paths.filter((p) => !p.plus).concat(packs);
d.lessons = d.lessons.filter((l) => !/^(armor|hero)\d\d$/.test(l.id)).concat(armor.map((l) => Object.assign(l, { path: "armor" })), hero.map((l) => Object.assign(l, { path: "heroes" })));
fs.writeFileSync(F, JSON.stringify(d));
console.log("paths", d.paths.map((p) => p.id + ":" + p.lessons.length).join(" "), "lessons", d.lessons.length);
