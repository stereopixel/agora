# Where the birds' facts come from

`facts.csv` joins two open data sets on our own list of species. Both were read on 2026-12-23 and are
dedicated to the public domain (CC0 1.0), so nothing here needs a credit; this is the record of it.

| Fact | Source | Licence |
|---|---|---|
| Nest type, clutch size, what a bird eats | Storchová L., Hořák D. (2018), _Life-history characteristics of European birds_, Global Ecology and Biogeography. Data: Zenodo record 4935784 | CC0 1.0 |
| Wingspan | Wikidata, property P2050 (wingspan) of the species' items | CC0 1.0 |

- A wingspan Wikidata doesn't have, or gives more than a quarter off what the bird's wing length says,
  is estimated from the wing length in the first source (`estimated` in `facts.csv`: four birds).
- Which nests are **odd** (domed, floating, dug, of mud) is ours (`ODD` in `make.py`): the data has no such class.
- The list of species, their families, the habitats we give them, English names (the common ones in
  Britain and Ireland) and **every number and power of the game** are ours: `birds.txt`, `make.py`
  and `tuning.json`. No published game's card list was used.

| File | |
|---|---|
| `birds.txt` | our list: species, name, family, habitats, power |
| `facts.py` | the raw data → `facts.csv` |
| `make.py` | `birds.txt` + `facts.csv` + `tuning.json` → `../src/birds.rs`: cost and points from a cost model |
| `tuning.json` | points added or taken after thousands of bot games (`tests/balance.rs`) |
