#!/usr/bin/env python3
"""Measure how fast free NFL stat sources update during live games.

Each source runs in its own thread, is normalised to the same player stat keys,
and is logged to JSONL only when a value changes, so sources can be compared
on when each first showed the same stat.

  source-latency.py --week 15 --check LAC SF     one-off agreement check
  source-latency.py --week 15 --out DIR          record today's games
"""
import argparse, json, re, threading, time, urllib.request, urllib.error, html, os, sys
from datetime import datetime, timezone, timedelta

KEYS = ["pass_yd","pass_td","pass_int","rush_yd","rush_td","rec","rec_yd","rec_td","fgm","xpm"]
ESPN_TEAM = dict(ATL=1,BUF=2,CHI=3,CIN=4,CLE=5,DAL=6,DEN=7,DET=8,GB=9,TEN=10,IND=11,KC=12,LV=13,LAR=14,MIA=15,MIN=16,NE=17,NO=18,NYG=19,NYJ=20,PHI=21,ARI=22,PIT=23,LAC=24,SF=25,SEA=26,TB=27,WSH=28,CAR=29,JAX=30,BAL=33,HOU=34)
UA = {"User-Agent": "Mozilla/5.0 (stat latency check)"}
norm = lambda s: re.sub(r"(jr|sr|ii|iii|iv)$", "", re.sub(r"[^a-z]", "", s.lower()))

def get(url, headers=None):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=25) as r: return r.read().decode("utf-8", "replace")
def num(x):
    try: return float(x)
    except (TypeError, ValueError): return 0.0
def put(out, team, name, **kv):
    row = {k: round(v, 1) for k, v in kv.items() if v}
    if row: out.setdefault(f"{team}:{norm(name)}", {}).update(row)

def espn_games():
    d = json.loads(get("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"))
    return [dict(id=e["id"], kickoff=e["date"], state=e["status"]["type"]["state"], name=e["shortName"],
                 teams=[c["team"]["abbreviation"] for c in e["competitions"][0]["competitors"]]) for e in d["events"]]

def espn_box(game, **_):
    d = json.loads(get(f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event={game['id']}"))
    out = {}; comp = d["header"]["competitions"][0]
    for t in d.get("boxscore", {}).get("players", []):
        tm = t["team"]["abbreviation"]
        for s in t["statistics"]:
            for a in s.get("athletes", []):
                v = dict(zip(s.get("keys", []), a.get("stats", []))); n = a["athlete"]["displayName"]; g = lambda k: num(v.get(k))
                if s["name"] == "passing": put(out, tm, n, pass_yd=g("passingYards"), pass_td=g("passingTouchdowns"), pass_int=g("interceptions"))
                elif s["name"] == "rushing": put(out, tm, n, rush_yd=g("rushingYards"), rush_td=g("rushingTouchdowns"))
                elif s["name"] == "receiving": put(out, tm, n, rec=g("receptions"), rec_yd=g("receivingYards"), rec_td=g("receivingTouchdowns"))
                elif s["name"] == "kicking":
                    made = lambda k: num(str(v.get(k, "0/0")).split("/")[0])
                    put(out, tm, n, fgm=made("fieldGoalsMade/fieldGoalAttempts"), xpm=made("extraPointsMade/extraPointAttempts"))
    st = comp["status"]
    meta = dict(state=st["type"]["state"], status=st["type"]["name"], period=st.get("period"), clock=st.get("displayClock"),
                score={c["team"]["abbreviation"]: c.get("score") for c in comp["competitors"]})
    return out, meta

def sleeper(game, season, week, stype, **_):
    d = json.loads(get(f"https://api.sleeper.com/stats/nfl/{season}/{week}?season_type={'post' if stype == 3 else 'regular'}"))
    al = {"WSH": "WAS"}; want = {al.get(t, t): t for t in game["teams"]}; out = {}; upd = 0
    for e in d:
        if e.get("team") not in want: continue
        upd = max(upd, e.get("updated_at") or 0); p = e["player"]; s = e.get("stats") or {}
        if p["position"] in ("DEF", "TEAM") or str(e.get("player_id", "")).startswith("TEAM"): continue  # team totals
        put(out, want[e["team"]], f"{p['first_name']}{p['last_name']}", **{k: num(s.get(k)) for k in KEYS})
    return out, dict(provider_updated_at=upd)

def espn_fantasy(game, season, week, **_):
    flt = {"players": {"filterProTeamIds": {"value": [ESPN_TEAM[t] for t in game["teams"]]}, "limit": 250, "sortPercOwned": {"sortPriority": 1, "sortAsc": False}}}
    d = json.loads(get(f"https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/{season}/segments/0/leaguedefaults/3?view=kona_player_info&scoringPeriodId={week}", {"X-Fantasy-Filter": json.dumps(flt)}))
    inv = {v: k for k, v in ESPN_TEAM.items()}; ids = dict(pass_yd="3",pass_td="4",pass_int="20",rush_yd="24",rush_td="25",rec="53",rec_yd="42",rec_td="43",fgm="83",xpm="86"); out = {}
    for x in d["players"]:
        p = x["player"]
        for s in p.get("stats", []):
            if s.get("statSourceId") == 0 and s.get("scoringPeriodId") == week and s.get("seasonId") == season and s.get("statSplitTypeId") == 1:
                put(out, inv.get(p["proTeamId"]), p["fullName"], **{k: num(s.get("stats", {}).get(i)) for k, i in ids.items()})
    return out, {}

def fantasydata(game, season, week, stype, **_):
    out = {}
    for t in game["teams"]:
        tm = "WAS" if t == "WSH" else t
        h = get(f"https://fantasydata.com/nfl/fantasy-football-leaders?scope=game&sp={season}_{'POST' if stype == 3 else 'REG'}&week_from={week}&week_to={week}&team={tm}&order_by=fpts_half_ppr&sort_dir=desc")
        for r in re.findall(r"<tr.*?</tr>", h, re.S)[2:]:
            c = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip() for x in re.findall(r"<td.*?</td>", r, re.S)]
            if len(c) < 14: continue
            v = [num(x.replace(",", "")) for x in c[6:14]]
            put(out, t, c[1], pass_yd=v[0], pass_td=v[1], pass_int=v[2], rush_yd=v[3], rush_td=v[4], rec=v[5], rec_yd=v[6], rec_td=v[7])
        time.sleep(1)
    return out, {}

# FantasyData is a web page, not an API, so it is polled gently.
SOURCES = {"espn_box": (espn_box, 15), "sleeper": (sleeper, 20), "espn_fantasy": (espn_fantasy, 30), "fantasydata": (fantasydata, 120)}

def record(args):
    os.makedirs(args.out, exist_ok=True); lock = threading.Lock(); log = open(os.path.join(args.out, f"changes-{datetime.now():%Y%m%d-%H%M}.jsonl"), "a", buffering=1)
    def write(**kv):
        with lock: log.write(json.dumps(kv) + "\n")
    today = datetime.now().astimezone().date(); ts = lambda g: datetime.fromisoformat(g["kickoff"].replace("Z", "+00:00"))
    games = [g for g in espn_games() if ts(g).astimezone().date() == today and g["state"] != "post"]
    if not games: sys.exit("no games left today")
    print("recording", [(g["name"], ts(g).astimezone().strftime("%H:%M")) for g in games], flush=True); finals = {}
    def worker(name, fn, every, g):
        prev = {}; errs = 0; pm = None; time.sleep(max(0, (ts(g) - timedelta(minutes=3) - datetime.now(timezone.utc)).total_seconds()))
        while True:
            t0 = time.time()
            try:
                cur, meta = fn(game=g, season=args.season, week=args.week, stype=args.type); t1 = time.time()
                ch = {p: {k: [prev.get(p, {}).get(k, 0), cur.get(p, {}).get(k, 0)] for k in KEYS if prev.get(p, {}).get(k, 0) != cur.get(p, {}).get(k, 0)} for p in set(cur) | set(prev)}
                ch = {p: v for p, v in ch.items() if v}
                if ch or (name == "espn_box" and meta != pm): write(t=t1, req=t0, source=name, game=g["name"], changes=ch, meta=meta)
                prev, pm = cur, meta
                if name == "espn_box" and meta["state"] == "post" and g["id"] not in finals:
                    finals[g["id"]] = t1; print(f"{datetime.now():%H:%M:%S} FINAL {g['name']} {meta['score']}", flush=True)
            except Exception as e:
                errs += 1; write(t=time.time(), req=t0, source=name, game=g["name"], error=f"{type(e).__name__}: {e}"[:200])
            f = finals.get(g["id"])
            if f and time.time() - f > args.after * 60: write(t=time.time(), source=name, game=g["name"], done=True, errors=errs, final=prev); return
            if time.time() > ts(g).timestamp() + 7 * 3600: write(t=time.time(), source=name, game=g["name"], done=True, timeout=True, errors=errs, final=prev); return
            time.sleep(max(1, every - (time.time() - t0)))
    th = [threading.Thread(target=worker, args=(n, f, e, g)) for g in games for n, (f, e) in SOURCES.items()]
    [t.start() for t in th]; [t.join() for t in th]; print("done", log.name)

def check(args):
    g = next(g for g in espn_games() if set(g["teams"]) == set(args.check)); res = {}
    for n, (f, _) in SOURCES.items():
        t = time.time(); res[n], _m = f(game=g, season=args.season, week=args.week, stype=args.type); print(f"{n}: {len(res[n])} players in {time.time()-t:.1f}s")
    base = res["espn_box"]
    for n, r in res.items():
        keys = KEYS[:8] if n == "fantasydata" else KEYS
        d = [(p, k, base.get(p, {}).get(k, 0), r.get(p, {}).get(k, 0)) for p in sorted(set(base) | set(r)) for k in keys if base.get(p, {}).get(k, 0) != r.get(p, {}).get(k, 0)]
        print(f"{n} vs espn_box: {len(d)} differences", d[:10])

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("--season", type=int, default=2026); a.add_argument("--week", type=int, required=True); a.add_argument("--type", type=int, default=2)
    a.add_argument("--out", default=".data/latency"); a.add_argument("--after", type=int, default=60); a.add_argument("--check", nargs=2)
    args = a.parse_args(); check(args) if args.check else record(args)
