# Cutstock

[Try the planner](https://osmantugraseker35-lab.github.io/cut-stock/?lang=en) · [Türkçe demo](https://osmantugraseker35-lab.github.io/cut-stock/?lang=tr) · [Türkçe açıklama](#türkçe)

Plan straight cuts from equal-length stock in your browser. Enter lengths and quantities, compare the plan with first fit decreasing, then print the layout or export each piece's start and end coordinates as CSV. No uploads or runtime dependencies.

**Try the example.** A 17-piece order needs 28,300 mm of parts. First fit decreasing uses six 6,000 mm bars. The solver finds a five-bar layout with 36 mm of spacing and 1,664 mm left. Four bars only supply 24,000 mm, so five is optimal.

![Five-bar cutting plan for the example order](preview.png)

## How the solver works

1. For a bar with k parts, reserve k − 1 gaps. Adding one virtual gap to both sides of the capacity constraint gives ordinary bin packing with weights length + gap and capacity stock + gap.
2. First fit decreasing gives a feasible upper bound. Total weight divided by capacity (rounded up) and the number of pieces larger than half a bin give lower bounds.
3. Starting at the larger lower bound, a Web Worker tests each candidate bar count by depth-first search. Equal free capacities are interchangeable. A cache of failed states uses the part index and sorted free capacities. Unusable gaps exceeding total slack prune the branch.
4. After 200,000 search nodes the planner returns the greedy layout and the proven lower bound if the search is incomplete. Only matching bounds earn the minimum label.

## Scope

One stock size, integer millimetres, up to 500 pieces. Yield is part length divided by purchased length. Spacing applies **between pieces only**. Reserve any end trim, final separation cut and clamping allowance separately. The objective is bar count. Offcut reuse and machine constraints are outside the model.

## Run locally

Serve this directory over HTTP with Python 3 and open http://localhost:8000. Run the tests with Node.js 22 or later.

```sh
python -m http.server 8000 --bind 127.0.0.1
# In another terminal
node --test
```

The test suite checks 1,000 seeded orders of up to eight pieces against an independent subset dynamic program. It also checks capacity, material balance, input limits and budget exhaustion.

## Türkçe

Cutstock, aynı boydaki profillerden istenen parçaları en az kaç profille çıkarabileceğinizi hesaplar. Boyları ve adetleri girin, kesim planını yazdırın veya başlangıç ve bitiş ölçülerini CSV olarak indirin. Hesaplama tarayıcıda yapılır.

Örnekte ilk yerleştirme 6 profil kullanır. Arama algoritması aynı 17 parçayı 5 profile sığdırır. Arama sınırına ulaşılırsa uygulama bulunan planı ve kanıtlanan alt sınırı gösterir.

En fazla 500 parça girilebilir. Ölçüler tam sayı ve milimetre cinsindendir. Ara pay yalnızca parçalar arasına eklenir. Uç düzeltme, son parçayı ayırma ve bağlama paylarını ayrıca hesaba katın.
