"""Joins the open data in SOURCES.md on our list: birds.txt -> facts.csv (committed).

    python3 -I facts.py <birds.txt> <facts.csv> <european birds.txt> <wikidata wingspans.csv>

A wingspan missing from Wikidata, or more than a quarter off what the wing length says, is
estimated from the wing length and marked `estimated`.
"""
import csv
import sys

birds, out, euro, spans = sys.argv[1:5]
# The older names the life-history table or Wikidata use.
OLD = {
    "Charadrius morinellus": ["Eudromias morinellus"],
    "Saxicola rubicola": ["Saxicola torquatus"],
    "Mareca penelope": ["Anas penelope"],
    "Spatula clypeata": ["Anas clypeata"],
    "Larus ridibundus": ["Chroicocephalus ridibundus"],
    "Corvus monedula": ["Coloeus monedula"],
    "Calidris pugnax": ["Philomachus pugnax"],
    "Catharacta skua": ["Stercorarius skua"],
    "Dryobates minor": ["Dendrocopos minor"],
    "Morus bassanus": ["Sula bassana"],
}
UNIT = {"centimetre": 1, "metre": 100, "millimetre": 0.1, "inch": 2.54}
span = {}
for r in csv.DictReader(open(spans)):
    cm = float(r["span"]) * UNIT.get(r["unitLabel"], 0)
    if cm > 8:
        span.setdefault(r["sci"], []).append(cm)
span = {k: sum(v) / len(v) for k, v in span.items()}
life = {r["Species"]: r for r in csv.DictReader(open(euro, encoding="latin1"), delimiter="\t")}


def find(table, sci):
    return next((table[n] for n in [sci, *OLD.get(sci, [])] if n in table), None)


# Wingspan over wing length, by family: the middle of the birds we have both for.
ratio = {}
for sci, cm in span.items():
    if sci in life:
        ratio.setdefault(life[sci]["Order"], []).append(cm * 10 / float(life[sci]["WingU_MEAN"]))
middle = {k: sorted(v)[len(v) // 2] for k, v in ratio.items()}

DIET = {
    "grub": ["Arthropods", "Other invertebrates"],
    "seed": ["Granivore", "Folivore"],
    "berry": ["Frugivore"],
    "fish": ["Fish"],
    "vole": ["Other vertebrates", "Carrion"],
}
rows = []
for line in open(birds):
    if line.startswith("#") or not line.strip():
        continue
    sci = line.split(";")[0]
    r = find(life, sci) or sys.exit(f"no life history for {sci}")
    guess = float(r["WingU_MEAN"]) / 10 * middle[r["Order"]]
    cm = find(span, sci)
    good = cm is not None and abs(cm - guess) <= guess / 4
    eats = [k for k, cols in DIET.items() if any(r[c + s] == "1" for c in cols for s in ("_Y", "_B"))]
    clutch = r["Clutch_MEAN"]
    rows.append(
        [sci, round(cm if good else guess), "wikidata" if good else "estimated",
         r["Nest type"], "" if clutch == "NA" else clutch, " ".join(eats)]
    )
with open(out, "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["species", "wingspan", "wingspan_from", "nest", "clutch", "eats"])
    w.writerows(rows)
est = [r[0] for r in rows if r[2] == "estimated"]
print(len(rows), "birds;", len(est), "wingspans estimated:", ", ".join(est))
