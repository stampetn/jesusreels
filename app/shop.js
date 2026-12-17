/* ===== Buddy Shop, JesusReels+ and tips (no ads; lessons, verses and comfort are always free) ===== */
Object.assign(S.en,{ shopT:"Buddy Shop", shopFree:"Lessons, verses, Buddy and comfort are free forever. No ads. Purchases are optional and support the ministry.", tSkins:"Buddy skins", tStickers:"Stickers", tColors:"Name colors", tPlus:"JesusReels+", tTips:"Tips",
  equip:"Use", equipped:"In use ✓", buy:"Get", owned:"Owned", lockedLv:"Reach level {n}", seasonal:"Free during Simbang Gabi (Dec 16-24)", plusOnly:"Included with JesusReels+", restore:"Restore purchases",
  plusDesc:"JesusReels+ (monthly): supporter badge ✨, the Advent Buddy skin, Buddy replies powered by AI when available, and new learning paths as they come. Cancel anytime in Google Play.", plusActive:"JesusReels+ is active ✨", subscribe:"Subscribe",
  tipsDesc:"Say thanks with a tip. You'll light a candle 🕯️ in the Healing Room and get a 💝 heart badge for a day.", thanks:"Thank you for supporting JesusReels! 🙏", notAvail:"Purchases work in the Android app from Google Play.", buyFail:"Purchase didn't go through.",
  p_skin_christmas:"Christmas Buddy", p_skin_fire:"Holy Spirit fire Buddy", p_skin_ice:"Peace ice Buddy", p_skin_golden:"Golden Buddy", p_stickers_hope:"Hope stickers", p_stickers_love:"Love stickers", p_namecolor_pack1:"Name colors pack", p_tampo_plus_monthly:"JesusReels+ monthly", p_tip_25:"Small tip", p_tip_50:"Medium tip", p_tip_100:"Big tip" });
Object.assign(S.tl,{ shopT:"Buddy Shop", shopFree:"Libre habambuhay ang lessons, verses, Buddy at pampalakas-loob. Walang ads. Opsyonal ang pagbili at sumusuporta sa ministeryo.", tSkins:"Buddy skins", tStickers:"Stickers", tColors:"Kulay ng pangalan", tPlus:"JesusReels+", tTips:"Tips",
  equip:"Gamitin", equipped:"Gamit ✓", buy:"Kunin", owned:"Nasa iyo na", lockedLv:"Abutin ang level {n}", seasonal:"Libre tuwing Simbang Gabi (Dis 16-24)", plusOnly:"Kasama sa JesusReels+", restore:"I-restore ang mga binili",
  plusDesc:"JesusReels+ (buwanan): supporter badge ✨, Advent Buddy skin, mga sagot ni Buddy na pinapagana ng AI kapag available, at mga bagong learning path. Puwedeng i-cancel anumang oras sa Google Play.", plusActive:"Aktibo ang JesusReels+ ✨", subscribe:"Mag-subscribe",
  tipsDesc:"Magpasalamat sa pamamagitan ng tip. Magsisindi ka ng kandila 🕯️ sa Healing Room at may 💝 heart badge ka nang isang araw.", thanks:"Salamat sa pagsuporta sa JesusReels! 🙏", notAvail:"Gumagana ang pagbili sa Android app mula sa Google Play.", buyFail:"Hindi natuloy ang pagbili.",
  p_skin_christmas:"Pasko Buddy", p_skin_fire:"Apoy ng Espiritu Buddy", p_skin_ice:"Yelo ng kapayapaan Buddy", p_skin_golden:"Gintong Buddy", p_stickers_hope:"Hope stickers", p_stickers_love:"Love stickers", p_namecolor_pack1:"Pack ng kulay ng pangalan", p_tampo_plus_monthly:"JesusReels+ buwanan", p_tip_25:"Maliit na tip", p_tip_50:"Katamtamang tip", p_tip_100:"Malaking tip" });

var PRODUCTS = { inapp:["skin_christmas","skin_fire","skin_ice","skin_golden","stickers_hope","stickers_love","namecolor_pack1"], subs:["tampo_plus_monthly"], tips:["tip_25","tip_50","tip_100"] };
var FALLBACK_PRICE = { skin_christmas:"₱49", skin_fire:"₱49", skin_ice:"₱49", skin_golden:"₱79", stickers_hope:"₱39", stickers_love:"₱39", namecolor_pack1:"₱49", tampo_plus_monthly:"₱99/mo", tip_25:"₱25", tip_50:"₱50", tip_100:"₱100" };
var Billing = {
  plugin: function(){ var C=window.Capacitor; return C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.NativePurchases ? C.Plugins.NativePurchases : null; },
  mock: function(){ return window.__TAMPO_BILLING_MOCK ? { purchaseProduct:function(o){ return Promise.resolve({ transactionId:"mock", purchaseToken:"test-ok-"+o.productIdentifier+"-"+Date.now() }); }, getProducts:function(){ return Promise.resolve({products:[]}); }, getPurchases:function(){ return Promise.resolve({purchases:[]}); } } : null; },
  get: function(){ return Billing.plugin()||Billing.mock(); },
  prices: {},
  loadPrices: function(){ var B=Billing.plugin(); if(!B) return; ["inapp","subs"].forEach(function(type){ var ids=type==="subs"?PRODUCTS.subs:PRODUCTS.inapp.concat(PRODUCTS.tips); B.getProducts({productIdentifiers:ids,productType:type}).then(function(r){ (r.products||[]).forEach(function(p){ if(p.priceString) Billing.prices[p.identifier]=p.priceString; }); }).catch(function(){}); }); },
  buy: function(pid, type, consumable){ var B=Billing.get(); if(!B) return Promise.reject(new Error("na")); var o={productIdentifier:pid,productType:type==="subs"?"subs":"inapp"}; if(type==="subs") o.planIdentifier="monthly"; if(consumable) o.isConsumable=true; return B.purchaseProduct(o); }
};
function price(pid){ return Billing.prices[pid]||FALLBACK_PRICE[pid]||""; }

var Shop = { owned: lsGet("tampo_owned",{}), cos: lsGet("tampo_cos",{skin:"default",color:null}), plus: lsGet("tampo_plus",false), tab:"skins" };
Shop.owns = function(pid){ return !!Shop.owned[pid] || (pid==="advent"&&Shop.plus); };
Shop.title = function(pid){ return t("p_"+pid); };
Shop.pendingTokens = function(){ return Object.keys(Shop.owned).filter(function(k){ return Shop.owned[k]&&Shop.owned[k].token&&!Shop.owned[k].ok; }).map(function(k){ return {pid:k,token:Shop.owned[k].token}; }); };
Shop.mergeServer = function(e){ if(!e) return; if(e.verify===false) return; (e.items||[]).forEach(function(pid){ Shop.owned[pid]=Object.assign(Shop.owned[pid]||{},{ok:true}); }); if(e.plus!==undefined){ Shop.plus=!!e.plus; lsSet("tampo_plus",Shop.plus); } lsSet("tampo_owned",Shop.owned); };
Shop.skinAvail = function(id){ var s=SKINS[id]; if(id==="default") return true; if(s.level) return levelOf(P.xp)>=s.level; if(id==="simbang"){ var sg=simbangGabi(); return !!(sg&&sg.night); } if(id==="advent") return Shop.plus; return Shop.owns(id); };
Shop.equip = function(id){ Shop.cos.skin=id; lsSet("tampo_cos",Shop.cos); document.querySelectorAll("[data-mascot],#hdrAv,#buddyAv").forEach(function(n){ mascotInto(n); }); drawHeader(); if(curTab==="home") drawBuddy(); if(roomStarted&&Room.me.nick) Room.send({t:"cos",skin:id,color:Shop.cos.color}); Shop.draw(); };
Shop.setColor = function(c){ Shop.cos.color=c; lsSet("tampo_cos",Shop.cos); if(roomStarted&&Room.me.nick) Room.send({t:"cos",color:c,skin:Shop.cos.skin}); Shop.draw(); };
Shop.purchase = function(pid, type){
  var tip=/^tip_/.test(pid);
  Billing.buy(pid,type,tip).then(function(tx){
    var token=tx&&(tx.purchaseToken||tx.transactionId); if(!token) throw new Error("no token");
    if(tip){ if(roomStarted) Room.send({t:"tip",pid:pid,token:token}); toast(t("thanks")); if(window.Room&&Room.candle) Room.candle(); return; }
    Shop.owned[pid]={token:token,ok:false,ts:Date.now()}; if(type==="subs"){ Shop.plus=true; lsSet("tampo_plus",true); }
    lsSet("tampo_owned",Shop.owned); if(roomStarted) Room.send({t:"ent",items:[{pid:pid,token:token}]}); toast(t("thanks")); danceAll(); Shop.draw();
  }).catch(function(e){ toast(e&&e.message==="na"?t("notAvail"):t("buyFail")); });
};
Shop.restore = function(){ var B=Billing.plugin(); if(!B){ toast(t("notAvail")); return; } Promise.all(["inapp","subs"].map(function(type){ return B.getPurchases({productType:type}).catch(function(){ return {purchases:[]}; }); })).then(function(rs){ var items=[]; rs.forEach(function(r){ (r.purchases||[]).forEach(function(p){ var pid=p.productIdentifier; if(!pid||/^tip_/.test(pid)) return; Shop.owned[pid]=Object.assign(Shop.owned[pid]||{},{token:p.purchaseToken,ts:Date.now()}); if(pid==="tampo_plus_monthly"){ Shop.plus=true; lsSet("tampo_plus",true); } items.push({pid:pid,token:p.purchaseToken}); }); }); lsSet("tampo_owned",Shop.owned); if(items.length&&roomStarted) Room.send({t:"ent",items:items}); toast("✓"); Shop.draw(); }); };
Shop.open = function(tab){ Safe.unlock(function(){ if(tab) Shop.tab=tab==="stickers"?"stickers":tab; openSheet(function(b){ Shop.box=b; }); Shop.draw(); }); };
Shop.draw = function(){
  var b=Shop.box; if(!b||!document.getElementById("sheet").classList.contains("open")) return; b.innerHTML="";
  b.appendChild(el("h3","","🛍️ "+t("shopT"))); b.appendChild(el("div","note",t("shopFree")));
  var tabs=el("div","tabs2"); [["skins","tSkins"],["stickers","tStickers"],["colors","tColors"],["plus","tPlus"],["tips","tTips"]].forEach(function(x){ var bt=el("button",Shop.tab===x[0]?"on":"",t(x[1])); bt.addEventListener("click",function(){ Shop.tab=x[0]; Shop.draw(); }); tabs.appendChild(bt); }); b.appendChild(tabs);
  var g=el("div","grid");
  if(Shop.tab==="skins"){ Object.keys(SKINS).forEach(function(id){ var s=SKINS[id], it=el("div","item"); var pv=el("div","pv"); var a=el("div","av"); a.innerHTML=skinSvg(id); pv.appendChild(a); it.appendChild(pv); it.appendChild(el("b","",s.lab[li()]));
      var avail=Shop.skinAvail(id), btn;
      if(avail){ btn=el("button","btn"+(Shop.cos.skin===id?"":" fire"),Shop.cos.skin===id?t("equipped"):t("equip")); btn.addEventListener("click",function(){ Shop.equip(id); }); }
      else if(s.level){ it.appendChild(el("div","d",fmt(t("lockedLv"),{n:s.level}))); btn=el("button","btn","🔒"); btn.disabled=true; }
      else if(id==="simbang"){ it.appendChild(el("div","d",t("seasonal"))); btn=el("button","btn","🔒"); btn.disabled=true; }
      else if(id==="advent"){ it.appendChild(el("div","d",t("plusOnly"))); btn=el("button","btn ice",t("tPlus")); btn.addEventListener("click",function(){ Shop.tab="plus"; Shop.draw(); }); }
      else { btn=el("button","btn fire",t("buy")+" "+price(id)); btn.addEventListener("click",function(){ Shop.purchase(id,"inapp"); }); }
      it.appendChild(btn); g.appendChild(it); }); b.appendChild(g); }
  if(Shop.tab==="stickers"){ ["stickers_hope","stickers_love"].forEach(function(pk){ var it=el("div","item"); it.appendChild(el("div","pv",(STICKER_PACKS[pk]||[]).slice(0,3).map(function(s){ return STICKER_EMOJI[s]||""; }).join(""))); it.appendChild(el("b","",t("p_"+pk)));
      var btn=Shop.owns(pk)?el("button","btn",t("owned")):el("button","btn fire",t("buy")+" "+price(pk)); if(!Shop.owns(pk)) btn.addEventListener("click",function(){ Shop.purchase(pk,"inapp"); }); it.appendChild(btn); g.appendChild(it); }); b.appendChild(g); }
  if(Shop.tab==="colors"){ var has=Shop.owns("namecolor_pack1"); Object.keys(NAME_COLORS).forEach(function(c){ var it=el("div","item"); var nm=el("div","pv",lsGet("tampo_nick","Name")||"Name"); nm.style.color=NAME_COLORS[c]; nm.style.fontSize="18px"; nm.style.fontWeight="800"; it.appendChild(nm); it.appendChild(el("b","",c));
      var btn=has?el("button","btn"+(Shop.cos.color===c?"":" fire"),Shop.cos.color===c?t("equipped"):t("equip")):el("button","btn","🔒"); if(has) btn.addEventListener("click",function(){ Shop.setColor(Shop.cos.color===c?null:c); }); else btn.disabled=true; it.appendChild(btn); g.appendChild(it); });
    b.appendChild(g); if(!has){ var bp=el("button","btn fire big",t("buy")+" "+t("p_namecolor_pack1")+" "+price("namecolor_pack1")); bp.style.marginTop="8px"; bp.addEventListener("click",function(){ Shop.purchase("namecolor_pack1","inapp"); }); b.appendChild(bp); } }
  if(Shop.tab==="plus"){ b.appendChild(el("p","",t("plusDesc"))); if(Shop.plus) b.appendChild(el("div","note",t("plusActive"))); else { var sb=el("button","btn fire big",t("subscribe")+" · "+price("tampo_plus_monthly")); sb.addEventListener("click",function(){ Shop.purchase("tampo_plus_monthly","subs"); }); b.appendChild(sb); } }
  if(Shop.tab==="tips"){ b.appendChild(el("p","",t("tipsDesc"))); PRODUCTS.tips.forEach(function(pid){ var bt=el("button","btn fire big","💝 "+t("p_"+pid)+" · "+price(pid)); bt.style.marginBottom="8px"; bt.addEventListener("click",function(){ Shop.purchase(pid,"inapp"); }); b.appendChild(bt); }); }
  var rs=el("button","btn",t("restore")); rs.style.marginTop="10px"; rs.addEventListener("click",Shop.restore); b.appendChild(rs);
};
/* TA-22: while the Healing Room is hidden, tips text does not mention it. */
if(!APP.HEALING_ROOM){ S.en.tipsDesc="Say thanks with a tip and get a 💝 heart badge for a day."; S.tl.tipsDesc="Magpasalamat sa pamamagitan ng tip at may 💝 heart badge ka nang isang araw."; }
