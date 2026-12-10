/* ===== In-app Bible reader (public domain): WEB (World English Bible) for EN, Ang Dating Biblia 1905 for TL =====
 * Bundled as one small JSON per book in bible/<lang>/<CODE>.json, loaded only when opened (max 3 books kept in memory). */
Object.assign(S.en,{ readIt:"Read it", saveV:"Save to My Verses", savedV:"Saved to My Verses ❤️ It joins your memory games.", unsavedV:"Removed from My Verses", vOfVideo:"Verse of the video", bibleT:"Bible", prevCh:"‹ Prev", nextCh:"Next ›", trEN:"WEB (World English Bible), public domain", trTL:"Ang Dating Biblia (1905), public domain", noRef:"Couldn't open that passage." });
Object.assign(S.tl,{ readIt:"Basahin", saveV:"I-save sa Mga Verse Ko", savedV:"Na-save sa Mga Verse Ko ❤️ Kasama na ito sa memory games.", unsavedV:"Inalis sa Mga Verse Ko", vOfVideo:"Verse ng video", bibleT:"Bibliya", prevCh:"‹ Nauna", nextCh:"Susunod ›", trEN:"WEB (World English Bible), public domain", trTL:"Ang Dating Biblia (1905), public domain", noRef:"Hindi mabuksan ang talata." });
var BOOKS = [["GEN","Genesis","Genesis"],["EXO","Exodus","Exodo"],["LEV","Leviticus","Levitico"],["NUM","Numbers","Mga Bilang"],["DEU","Deuteronomy","Deuteronomio"],["JOS","Joshua","Josue"],["JDG","Judges","Mga Hukom"],["RUT","Ruth","Ruth"],["1SA","1 Samuel","1 Samuel"],["2SA","2 Samuel","2 Samuel"],["1KI","1 Kings","1 Mga Hari"],["2KI","2 Kings","2 Mga Hari"],["1CH","1 Chronicles","1 Mga Cronica"],["2CH","2 Chronicles","2 Mga Cronica"],["EZR","Ezra","Ezra"],["NEH","Nehemiah","Nehemias"],["EST","Esther","Esther"],["JOB","Job","Job"],["PSA","Psalms","Mga Awit"],["PRO","Proverbs","Mga Kawikaan"],["ECC","Ecclesiastes","Eclesiastes"],["SNG","Song of Solomon","Awit ni Solomon"],["ISA","Isaiah","Isaias"],["JER","Jeremiah","Jeremias"],["LAM","Lamentations","Mga Panaghoy"],["EZK","Ezekiel","Ezekiel"],["DAN","Daniel","Daniel"],["HOS","Hosea","Oseas"],["JOL","Joel","Joel"],["AMO","Amos","Amos"],["OBA","Obadiah","Abdias"],["JON","Jonah","Jonas"],["MIC","Micah","Mikas"],["NAM","Nahum","Nahum"],["HAB","Habakkuk","Habacuc"],["ZEP","Zephaniah","Sofonias"],["HAG","Haggai","Hagai"],["ZEC","Zechariah","Zacarias"],["MAL","Malachi","Malakias"],["MAT","Matthew","Mateo"],["MRK","Mark","Marcos"],["LUK","Luke","Lucas"],["JHN","John","Juan"],["ACT","Acts","Mga Gawa"],["ROM","Romans","Mga Taga-Roma"],["1CO","1 Corinthians","1 Mga Taga-Corinto"],["2CO","2 Corinthians","2 Mga Taga-Corinto"],["GAL","Galatians","Mga Taga-Galacia"],["EPH","Ephesians","Mga Taga-Efeso"],["PHP","Philippians","Mga Taga-Filipos"],["COL","Colossians","Mga Taga-Colosas"],["1TH","1 Thessalonians","1 Mga Taga-Tesalonica"],["2TH","2 Thessalonians","2 Mga Taga-Tesalonica"],["1TI","1 Timothy","1 Timoteo"],["2TI","2 Timothy","2 Timoteo"],["TIT","Titus","Tito"],["PHM","Philemon","Filemon"],["HEB","Hebrews","Mga Hebreo"],["JAS","James","Santiago"],["1PE","1 Peter","1 Pedro"],["2PE","2 Peter","2 Pedro"],["1JN","1 John","1 Juan"],["2JN","2 John","2 Juan"],["3JN","3 John","3 Juan"],["JUD","Jude","Judas"],["REV","Revelation","Apocalipsis"]];
var Bible = { cache:{}, order:[], lang:null };
Bible.key = function(s){ return String(s||"").toLowerCase().replace(/^(ang|mga)\s+/,"").replace(/\b(mga|ang|ni|kay|sa)\b/g,"").replace(/[^a-z0-9]/g,""); };
Bible.names = (function(){ var m={}; BOOKS.forEach(function(b){ m[Bible.key(b[1])]=b[0]; m[Bible.key(b[2])]=b[0]; m[b[0].toLowerCase()]=b[0]; });
  var al={psalm:"PSA",awit:"PSA",awitawit:"PSA",kawikaan:"PRO",songofsongs:"SNG",song:"SNG",awitsolomon:"SNG",revelations:"REV",pahayag:"REV",apocalypse:"REV",juan:"JHN",gawa:"ACT",acts:"ACT",ecclesiastes:"ECC",mangangaral:"ECC",hukom:"JDG",bilang:"NUM",panaghoy:"LAM",hebreo:"HEB",tagaroma:"ROM",santiago:"JAS",josue:"JOS",exodo:"EXO",levitico:"LEV",deuteronomio:"DEU",isaias:"ISA",jeremias:"JER",jonas:"JON",mateo:"MAT",marcos:"MRK",lucas:"LUK",tito:"TIT",filemon:"PHM",judas:"JUD",jude:"JUD"};
  Object.keys(al).forEach(function(k){ m[k]=al[k]; }); return m; })();
Bible.parse = function(ref){
  var s=String(ref||"").replace(/\(.*?\)/g,"").replace(/[–—]/g,"-").trim();
  var m=s.match(/^((?:[1-3]\s*)?[A-Za-zÀ-ÿ.\- ]+?)\s+(\d{1,3})(?::(\d{1,3})(?:\s*-\s*(\d{1,3}))?(?:\s*,\s*(\d{1,3}))?)?\s*$/); if(!m) return null;
  var name=Bible.key(m[1]); var code=Bible.names[name]; if(!code){ var n2=name.replace(/s$/,""); code=Bible.names[n2]||Bible.names[name+"s"]; } if(!code) return null;
  var v1=m[3]?+m[3]:0, v2=m[4]?+m[4]:(m[5]?+m[5]:v1);
  return { b:code, c:+m[2], v1:v1, v2:Math.max(v1,v2) };
};
Bible.trLang = function(){ return Bible.lang||(lang==="en"?"en":"tl"); };
Bible.load = function(l, b){
  var k=l+"/"+b; if(Bible.cache[k]) return Promise.resolve(Bible.cache[k]);
  return fetch("bible/"+k+".json").then(function(r){ if(!r.ok) throw new Error("nf"); return r.json(); }).then(function(d){ Bible.cache[k]=d; Bible.order.push(k); while(Bible.order.length>3){ delete Bible.cache[Bible.order.shift()]; } return d; });
};
Bible.passage = function(ref, l){ var p=typeof ref==="string"?Bible.parse(ref):ref; if(!p||!p.v1) return Promise.resolve(null);
  return Bible.load(l||Bible.trLang(), p.b).then(function(d){ var ch=d.c[p.c-1]; if(!ch) return null; return ch.slice(p.v1-1,p.v2).join(" ").trim()||null; }).catch(function(){ return null; }); };
Bible.bookName = function(code, l){ var b=BOOKS.filter(function(x){ return x[0]===code; })[0]; return b?(l==="en"?b[1]:b[2]):code; };
/* My Verses: id "v:<CODE>.<c>.<v1>-<v2>" in P.myv; P.mem schedules it with the same Leitner boxes as lesson verses. */
Bible.vid = function(ref){ var p=Bible.parse(ref); return p&&p.v1 ? "v:"+p.b+"."+p.c+"."+p.v1+"-"+p.v2 : "v:"+String(ref).toLowerCase().replace(/[^a-z0-9]+/g,"").slice(0,40); };
Bible.isSaved = function(ref){ return !!(P.myv&&P.myv[Bible.vid(ref)]); };
Bible.toggleSave = function(ref, text){
  P.myv=P.myv||{}; var id=Bible.vid(ref);
  if(P.myv[id]){ delete P.myv[id]; delete P.mem[id]; saveP(); toast(t("unsavedV")); return Promise.resolve(false); }
  var tx={en:(text&&text.en)||"",tl:(text&&text.tl)||""};
  return Promise.all([Bible.passage(ref,"en"),Bible.passage(ref,"tl")]).then(function(a){ if(a[0]&&(!tx.en||tx.en.length>200)) tx.en=a[0].slice(0,300); if(a[1]&&(!tx.tl||tx.tl.length>200)) tx.tl=a[1].slice(0,300); if(!tx.en) tx.en=tx.tl; if(!tx.tl) tx.tl=tx.en;
    P.myv[id]={ref:ref,text:tx,ts:Date.now()}; P.mem[id]=P.mem[id]||{box:0,due:phDayNum()}; saveP(); checkBadges(); buddyReact(); toast(t("savedV")); return true; });
};
Bible.heartBtn = function(ref, text, cls){ var b=el("button",(cls||"btn")+" heart"+(Bible.isSaved(ref)?" on":""),Bible.isSaved(ref)?"❤️":"🤍"); b.setAttribute("aria-label",t("saveV"));
  b.addEventListener("click",function(e){ e.stopPropagation(); Bible.toggleSave(ref,text).then(function(on){ b.textContent=on?"❤️":"🤍"; b.classList.toggle("on",on); }); }); return b; };
Bible.readBtn = function(ref, cls){ var b=el("button",cls||"btn","📖 "+t("readIt")); b.addEventListener("click",function(e){ e.stopPropagation(); Bible.open(ref); }); return b; };
Bible.open = function(ref){
  var p=Bible.parse(ref); if(!p){ toast(t("noRef")); return; }
  var o=document.getElementById("bibleR"); if(!o){ o=el("div","bibleR"); o.id="bibleR"; document.body.appendChild(o); }
  o.hidden=false; if(window.Watch&&curTab==="watch") Watch.leave();
  var draw=function(){ var l=Bible.trLang(); o.innerHTML="";
    var top=el("div","bhd"); var x=el("button","btn","✕"); x.addEventListener("click",function(){ o.hidden=true; o.innerHTML=""; }); top.appendChild(x);
    top.appendChild(el("b","",Bible.bookName(p.b,l)+" "+p.c)); top.appendChild(el("span","sp"));
    var tg=el("div","seg"); [["en","EN"],["tl","TL"]].forEach(function(z){ var b=el("button",l===z[0]?"on":"",z[1]); b.addEventListener("click",function(){ Bible.lang=z[0]; draw(); }); tg.appendChild(b); }); top.appendChild(tg); o.appendChild(top);
    var body=el("div","bbody"); body.textContent="…"; o.appendChild(body);
    var foot=el("div","bft"); var pv=el("button","btn",t("prevCh")), nx=el("button","btn",t("nextCh")); foot.appendChild(pv); foot.appendChild(el("span","mut",l==="en"?t("trEN"):t("trTL"))); foot.appendChild(nx); o.appendChild(foot);
    Bible.load(l,p.b).then(function(d){ body.innerHTML=""; var ch=d.c[p.c-1]||[]; var first=null;
      ch.forEach(function(tx,i){ var n=i+1; var row=el("p","bv"+(p.v1&&n>=p.v1&&n<=p.v2?" hl":"")); row.appendChild(el("sup","",String(n))); row.appendChild(document.createTextNode(" "+tx)); if(!first&&row.classList.contains("hl")) first=row; body.appendChild(row); });
      if(p.v1){ var rr=Bible.bookName(p.b,"en")+" "+p.c+":"+p.v1+(p.v2>p.v1?"-"+p.v2:""); var act=el("div","bact"); act.appendChild(Bible.heartBtn(rr,null,"btn")); act.appendChild(el("span","mut",t("saveV"))); body.insertBefore(act, body.firstChild); }
      if(first) setTimeout(function(){ first.scrollIntoView({block:"center"}); },30);
      pv.disabled=p.c<=1; nx.disabled=p.c>=d.c.length;
      pv.onclick=function(){ p={b:p.b,c:p.c-1,v1:0,v2:0}; draw(); }; nx.onclick=function(){ p={b:p.b,c:p.c+1,v1:0,v2:0}; draw(); };
    }).catch(function(){ body.textContent=t("noRef"); });
  };
  draw();
};
