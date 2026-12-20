#!/usr/bin/env python3
"""JesusReels text-cutoff regression check (TA-80).
Usage: /workspace/pwenv/bin/python scripts/check-text-cutoff.py [base_url] [--shots DIR]
Checks Android (Chromium 390x844), iPhone (WebKit 390x844) and desktop (1280x800) on the
Brandon Lake series link, the ubbBWrMZu8I and p-EV9hxuT7o shared Reels, and Reels/Series/Music/Live tabs.
Flags visible text that is clipped inside its own box (ellipsis / line-clamp / overflow hidden),
caption text hidden below the visible caption area, the series lane covering the top of the video,
and JS errors. Horizontally scrollable rows (pills, shelves, episode strips) are ignored."""
import sys, json
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = args[0] if args else 'https://jesusreels.com/app/'
SHOTS = sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SEP = '&' if '?' in BASE else '?'
URLS = {'lion': BASE + SEP + 'series=mt-live-worship&part=3', 'v': BASE + SEP + 'v=ubbBWrMZu8I', 'p9': BASE + SEP + 'v=p-EV9hxuT7o', 'home': BASE}
JS = r'''() => {
 const W=innerWidth,H=innerHeight, out=[];
 const vis=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0&&e.getClientRects().length>0};
 const inScroller=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1)return true;if(p.classList.contains('cap')&&/(auto|scroll)/.test(s.overflowY))return true;}return false;};
 for (const e of document.querySelectorAll('body *')) {
  if(!vis(e)) continue;
  const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');
  if(!own) continue; const r=e.getBoundingClientRect(); if(r.bottom<0||r.top>H||r.right<0||r.left>W) continue;
  if(e.closest('.lanes,.sl-strip,.shelf-row,.pv-pills,.chips,.mt-chips,.vibe-row')||e.classList.contains('vseg')||e.classList.contains('who-go')) continue;
  const s=getComputedStyle(e);
  const clipX=e.scrollWidth>e.clientWidth+1 && s.overflowX!=='visible' && !/(auto|scroll)/.test(s.overflowX);
  const clipY=e.scrollHeight>e.clientHeight+1 && s.overflowY!=='visible' && !/(auto|scroll)/.test(s.overflowY);
  const shrunk = e.scrollHeight>e.clientHeight+1 && e.clientHeight>0 && getComputedStyle(e.parentElement).display.includes('flex');
  if((clipX||clipY||shrunk) && !inScroller(e)) out.push('clip '+e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+'.'+String(e.className).split(' ')[0]+' "'+own.slice(0,60)+'"');
 }
 // caption text hidden below the visible caption box (not reachable without scrolling counts only if caption is not scrollable)
 const sl=[...document.querySelectorAll('.slide')].find(s=>{const r=s.getBoundingClientRect(); return r.top>=-5 && r.top<H/2});
 if(sl){ const c=sl.querySelector('.cap'); if(c&&vis(c)){ const cr=c.getBoundingClientRect(); const scrollable=/(auto|scroll)/.test(getComputedStyle(c).overflowY);
   for(const k of c.querySelectorAll('.ttl,.part-pill')){ const kr=k.getBoundingClientRect(); if(kr.bottom>cr.bottom+1) out.push((scrollable?'cap-scroll-needed ':'cap-clipped ')+k.className+' "'+k.textContent.trim().slice(0,50)+'"'); }
   if(scrollable && c.scrollHeight>c.clientHeight+1) out.push('info caption scrollable '+c.scrollHeight+'/'+c.clientHeight);
   // caption overlapped by video iframe
 }}
 const lane=document.querySelector('#seriesLane'), views=document.querySelector('#views');
 if(lane&&vis(lane)&&views){ const lb=lane.getBoundingClientRect().bottom, vt=views.getBoundingClientRect().top; if(vt<lb-1) out.push('series-lane covers top of video by '+Math.round(lb-vt)+'px');
   for(const t of lane.querySelectorAll('#slTitle,#slSub')) if(t.scrollWidth>t.clientWidth+1||t.scrollHeight>t.clientHeight+1) out.push('clip series header "'+t.textContent.trim().slice(0,50)+'"'); }
 return {build:(document.querySelector('#app')||{}).dataset?.build, issues:out};
}'''
res = {}; fails = 0
with sync_playwright() as p:
  for dev in ['android', 'iphone', 'desktop']:
    if dev == 'iphone': b = p.webkit.launch(); ctx = b.new_context(**dict(p.devices['iPhone 13'], viewport={'width':390,'height':844}))
    else:
      b = p.chromium.launch(executable_path="/opt/google/chrome/chrome"); vp = (390,844) if dev=='android' else (1280,800)
      ctx = b.new_context(viewport={'width':vp[0],'height':vp[1]}, has_touch=dev!='desktop', is_mobile=dev!='desktop')
    for k, u in URLS.items():
      pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
      pg.goto(u); pg.wait_for_timeout(9000)
      pk = pg.locator('#picker:not(.hidden) .pk-card[data-id="dad"]')
      if pk.count(): pk.first.click(); pg.wait_for_timeout(5000)
      tabs = ['Reels','Series','Music','Live'] if k == 'home' else [k]
      for tab in tabs:
        if k == 'home':
          pg.locator('#tabs button', has_text=tab).first.click(); pg.wait_for_timeout(4500)
        r = pg.evaluate(JS); r['errors'] = list(errs)
        bad = [i for i in r['issues'] if not i.startswith('info ')]
        fails += len(bad) + len(errs)
        res[f'{dev}/{tab}'] = r
        if SHOTS: pg.screenshot(path=f'{SHOTS}/{dev}-{tab}.png')
      pg.close()
    b.close()
for key, r in res.items():
  print(key, 'build', r['build'], '| errors', len(r['errors']), '|', '; '.join(r['issues']) or 'OK')
print('TOTAL_ISSUES', fails)
