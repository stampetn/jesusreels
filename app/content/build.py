import json, random, sys
sys.path.insert(0, ".")
from j1 import J1
from j2 import J2
from f import F
from p import P, MEM
random.seed(7)
def mk(t, path, n, topic=None):
    (lid, title, ref, quote, ex, rf, ac, q1q, c, w1, w2) = t
    o = {"id": lid, "path": path, "n": n, "title": {"en": title[0], "tl": title[1]}, "ref": ref,
         "quote": {"en": quote[0], "tl": quote[1]}, "explain": {"en": ex[0], "tl": ex[1]},
         "reflect": {"en": rf[0], "tl": rf[1]}, "action": {"en": ac[0], "tl": ac[1]},
         "q1": {"q": {"en": q1q[0], "tl": q1q[1]}, "a": [{"en": x[0], "tl": x[1]} for x in (c, w1, w2)]}}
    if topic: o["topic"] = topic
    if lid in MEM: o["mem"] = {"en": MEM[lid][0], "tl": MEM[lid][1]}
    return o
L = [mk(t, "jesus", i + 1) for i, t in enumerate(J1 + J2)]
L += [mk(t, "feelings", i + 1, top) for i, (top, t) in enumerate(F)]
L += [mk(t, "prayer", i + 1) for i, t in enumerate(P)]
ids = [x["id"] for x in L]; assert len(ids) == len(set(ids)) == 52
# Build 3-question quiz: q1 authored; q2 = which reference; q3 = which action step (distractors from same path)
for x in L:
    same = [y for y in L if y["id"] != x["id"]]
    refs = random.sample([y["ref"] for y in same if y["ref"] != x["ref"]], 2)
    acts = random.sample([y["action"] for y in same], 2)
    x["quiz"] = [
        {"q": x["q1"]["q"], "a": x["q1"]["a"], "c": 0},
        {"q": {"en": "Which passage was today's lesson from?", "tl": "Saang talata galing ang lesson ngayon?"},
         "a": [{"en": x["ref"], "tl": x["ref"]}] + [{"en": r, "tl": r} for r in refs], "c": 0},
        {"q": {"en": "What was today's action step?", "tl": "Ano ang hakbang-gawa ngayon?"},
         "a": [x["action"]] + acts, "c": 0}]
    del x["q1"]
PATHS = [
 {"id": "jesus", "icon": "\u271d\ufe0f", "free": True, "title": {"en": "Walk with Jesus", "tl": "Lakad kasama si Jesus"},
  "desc": {"en": "30 days through the Gospels: His birth, teaching, miracles, cross and resurrection.", "tl": "30 araw sa mga Ebanghelyo: kapanganakan, turo, himala, krus at muling pagkabuhay Niya."}},
 {"id": "feelings", "icon": "\U0001F49B", "free": True, "title": {"en": "Feelings God's Way", "tl": "Damdamin sa Paraan ng Diyos"},
  "desc": {"en": "Feeling ignored, jealousy, making up, anger and tired: 3 lessons each.", "tl": "Hindi pinansin, selos, pag-aayos, galit at pagod: tig-3 lesson."}},
 {"id": "prayer", "icon": "\U0001F64F", "free": True, "title": {"en": "Learn to Pray", "tl": "Matutong Manalangin"},
  "desc": {"en": "7 lessons with Jesus' own prayer, the Our Father.", "tl": "7 lesson kasama ang panalangin mismo ni Jesus, ang Ama Namin."}},
]
for p in PATHS: p["lessons"] = [x["id"] for x in L if x["path"] == p["id"]]
out = {"version": 1, "note": "EN quotes in WEB-style wording; TL quotes are MBB-style paraphrases and must be checked against the Magandang Balita Biblia before release.", "paths": PATHS, "lessons": L}
json.dump(out, open("../lessons.json", "w"), ensure_ascii=False, indent=0)
print(len(L), {p["id"]: len(p["lessons"]) for p in PATHS}, sum(1 for x in L if "mem" in x), "mem")
