#!/usr/bin/env python3
"""Compare the sources recorded by source-latency.py.

For each stat value that at least two sources showed, delay is how long after the
first source a given source showed the same value. Polling is every 15 to 120
seconds, so a delay shorter than a source's own interval is noise.

  latency-report.py .data/latency/changes-*.jsonl
"""
import json, statistics as st, sys
from collections import defaultdict

EVERY = dict(espn_box=15, sleeper=20, espn_fantasy=30, fantasydata=120)
UNCOVERED = {"fantasydata": {"fgm", "xpm"}}

def load(paths):
    return sorted((json.loads(l) for p in paths for l in open(p) if l.strip()), key=lambda r: r["t"])

def analyse(rows):
    first = defaultdict(dict); live = {}; end = {}; drops = defaultdict(int); late = defaultdict(int); errors = defaultdict(int); final = defaultdict(dict)
    for r in rows:
        g, s, meta = r["game"], r["source"], r.get("meta") or {}
        if s == "espn_box" and meta.get("state") == "in": live.setdefault(g, r["t"])
        if s == "espn_box" and meta.get("state") == "post": end.setdefault(g, r["t"])
        if r.get("error"): errors[s] += 1
        if r.get("done"): final[g][s] = r["final"]
        for p, ch in (r.get("changes") or {}).items():
            for k, (old, new) in ch.items():
                if new < old and not k.endswith("_yd"): drops[s] += 1
                if g in end and r["t"] > end[g] + 120: late[s] += 1
                first[g, p, k, new].setdefault(s, r["t"])
    delays = defaultdict(list); shown = defaultdict(int); total = defaultdict(int)
    for (g, p, k, v), seen in first.items():
        if len(seen) < 2 or not v: continue
        t0 = min(seen.values())
        if g not in live or t0 < live[g]: continue
        for s in EVERY:
            if k in UNCOVERED.get(s, ()): continue
            total[s] += 1
            if s in seen: shown[s] += 1; delays[s].append(seen[s] - t0)
    wrong = defaultdict(list); cells = 0
    for g, by in final.items():
        base = by.get("espn_box", {}); keys = {k for r in by.values() for v in r.values() for k in v}; cells += sum(len(v) for v in base.values())
        for s, r in by.items():
            wrong[s] += [(g, p, k, base.get(p, {}).get(k, 0), r.get(p, {}).get(k, 0)) for p in sorted(set(base) | set(r)) for k in sorted(keys - UNCOVERED.get(s, set())) if base.get(p, {}).get(k, 0) != r.get(p, {}).get(k, 0)]
    out = {}
    for s in EVERY:
        d = sorted(delays[s])
        out[s] = dict(n=len(d), median=round(st.median(d)) if d else None, p90=round(d[int(.9 * (len(d) - 1))]) if d else None, max=round(d[-1]) if d else None,
                      shown=round(100 * shown[s] / total[s]) if total[s] else None, took_back=drops[s], after_final=late[s], errors=errors[s], final_diffs=wrong[s], finished=sum(s in by for by in final.values()))
    return out, dict(games=sorted(live), finished=sorted(final), cells=cells)

if __name__ == "__main__":
    out, info = analyse(load(sys.argv[1:]))
    print(f"live games: {info['games']}  finished: {info['finished']}  final stats compared: {info['cells']}")
    print(f"{'source':14}{'poll':>6}{'values':>8}{'median':>8}{'p90':>7}{'max':>7}{'shown%':>8}{'took back':>11}{'post-final':>12}{'errors':>8}{'final diffs':>13}")
    for s, r in out.items():
        c = lambda k: "-" if r[k] is None else r[k]
        print(f"{s:14}{EVERY[s]:>5}s{r['n']:>8}{c('median'):>8}{c('p90'):>7}{c('max'):>7}{c('shown'):>8}{r['took_back']:>11}{r['after_final']:>12}{r['errors']:>8}{len(r['final_diffs']) if r['finished'] else '-':>13}")
    for s, r in out.items():
        for d in r["final_diffs"][:8]: print(f"  {s}: {d[0]} {d[1]} {d[2]}: ESPN {d[3]}, {s} {d[4]}")
