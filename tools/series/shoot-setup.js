(function(){
  try{
    localStorage.setItem("tampo_base_override","http://127.0.0.1:8799");
    localStorage.setItem("jr_sound","off");
    if(!localStorage.getItem("jr_seeded_demo")){
      localStorage.setItem("jr_seeded_demo","1");
      var now=Date.now();
      localStorage.setItem("jr_series_last", JSON.stringify({
        "the-stranger":{i:1,v:"",t:812,d:1740,at:now-60000},
        "the-chosen-season-1":{i:0,v:"",t:1500,d:5400,at:now-3600000},
        "bp-torah":{i:3,v:"",t:120,d:330,at:now-7200000}
      }));
    }
  }catch(e){}
  /* mock feed: two real clips, the first is Episode 1 of "Yima's Faith" (a vertical Christian drama on Shorts) */
  var MOCK={videos:[
    {id:"yt:IZhIy0pRwHQ",provider:"youtube",vidId:"IZhIy0pRwHQ",url:"https://www.youtube.com/shorts/IZhIy0pRwHQ",title:"Yima's Faith Episode 1",author:"Edifying Animations TV",thumb:"https://i.ytimg.com/vi/IZhIy0pRwHQ/hqdefault.jpg",channel:"main",rx:{amen:0,pray:0,bless:0,heart:0},ts:Date.now()},
    {id:"yt:KOUV7mWDI34",provider:"youtube",vidId:"KOUV7mWDI34",url:"https://www.youtube.com/watch?v=KOUV7mWDI34",title:"The Main Message of the Book of Genesis",author:"BibleProject",thumb:"https://i.ytimg.com/vi/KOUV7mWDI34/hqdefault.jpg",channel:"main",rx:{amen:0,pray:0,bless:0,heart:0},ts:Date.now()}
  ]};
  var of=window.fetch;
  window.fetch=function(u,o){ var s=String(u&&u.url||u); if(/\/watch\/api\/feed/.test(s)) return Promise.resolve(new Response(JSON.stringify(MOCK),{headers:{"Content-Type":"application/json"}})); return of.apply(this,arguments); };
})();
