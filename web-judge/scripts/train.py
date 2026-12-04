# Trains a tiny multinomial Naive Bayes tactic classifier + sentiment lexicon -> model.json
import json, re, sys, math, random, collections
src, out = sys.argv[1], sys.argv[2]
tok = lambda s: re.findall(r"[a-z']+", s.lower())
def feats(s):
    w = tok(s); return w + [a + "_" + b for a, b in zip(w, w[1:])]
convs = [json.loads(l) for l in open(src)]
random.seed(7); random.shuffle(convs)
cut = int(len(convs) * 0.8); train, test = convs[:cut], convs[cut:]
def samples(cs):
    for c in cs:
        for m in c["messages"]:
            lab = c["manipulation_type"] if (c["is_manipulation"] and m["speaker"] == "A") else "neutral"
            yield m["text"], lab, m["sentiment_score"]
def fit(cs, vocab_cap=5000):
    df = collections.Counter(); data = list(samples(cs))
    for t, _, _ in data: df.update(set(feats(t)))
    vocab = [w for w, n in df.most_common(vocab_cap) if n >= 3]; V = set(vocab)
    cnt = collections.defaultdict(collections.Counter); prior = collections.Counter()
    for t, l, _ in data:
        prior[l] += 1; cnt[l].update(f for f in feats(t) if f in V)
    N = sum(prior.values()); classes = sorted(prior)
    model = {"classes": classes, "prior": {c: round(math.log(prior[c] / N), 3) for c in classes}, "w": {}, "unk": {}}
    for c in classes:
        tot = sum(cnt[c].values()) + len(V)
        model["unk"][c] = round(math.log(1 / tot), 3)
        model["w"][c] = {f: round(math.log((cnt[c][f] + 1) / tot), 2) for f in vocab if cnt[c][f]}
    return model, data
def predict(m, t):
    fs = feats(t); best = None
    for c in m["classes"]:
        s = m["prior"][c] + sum(m["w"][c].get(f, m["unk"][c]) for f in fs if any(f in m["w"][k] for k in m["classes"]))
        if best is None or s > best[0]: best = (s, c)
    return best[1]
m, _ = fit(train)
tp = list(samples(test)); acc = sum(predict(m, t) == l for t, l, _ in tp) / len(tp)
# binary: manipulative vs not
bacc = sum((predict(m, t) != "neutral") == (l != "neutral") for t, l, _ in tp) / len(tp)
print("test accuracy", round(acc, 3), "binary", round(bacc, 3), "test msgs", len(tp))
model, data = fit(convs)
# sentiment lexicon
ws = collections.defaultdict(list)
for t, _, s in data:
    for w in set(tok(t)): ws[w].append(s)
model["sent"] = {w: round(sum(v) / len(v), 2) for w, v in ws.items() if len(v) >= 5}
model["stats"] = {"conversations": len(convs), "messages": len(data), "accuracy": round(acc, 3), "binaryAccuracy": round(bacc, 3)}
json.dump(model, open(out, "w"), separators=(",", ":"))
print("features", sum(len(v) for v in model["w"].values()), "sent words", len(model["sent"]))
