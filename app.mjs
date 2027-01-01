const $ = (id) => document.getElementById(id);
const url = new URL(location.href);
const tr =
  (url.searchParams.get("lang") || navigator.language.slice(0, 2)) === "tr";
const t = (s) => s.split("|")[+tr];
document.documentElement.lang = tr ? "tr" : "en";
document
  .querySelectorAll("[data-t]")
  .forEach((x) => (x.textContent = t(x.dataset.t)));
$("lang").textContent = tr ? "EN" : "TR";
$("lang").onclick = () => {
  url.searchParams.set("lang", tr ? "en" : "tr");
  location.href = url;
};
const colors = [
  "#7cdbc2",
  "#96bdf7",
  "#ffcb86",
  "#c6aff5",
  "#f69f9e",
  "#aada82",
];
const rows = $("rows"),
  out = $("out");
let worker;
function invalidate() {
  worker?.terminate();
  out.textContent = t(
    "Run the optimizer to update your plan.|Planı güncellemek için yeniden hesaplayın.",
  );
}
$("form").oninput = invalidate;
function add(length = "", count = 1) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = `<i class="dot"></i><input aria-label="${t("Length|Boy")}" type="number" required min="1" max="1000000" value="${length}"><input aria-label="${t("Quantity|Adet")}" required type="number" min="1" max="500" value="${count}"><button type="button" aria-label="${t("Remove|Kaldır")}">×</button>`;
  rows.append(row);
  row.lastChild.onclick = () => {
    row.remove();
    invalidate();
  };
  return row.children[1];
}
$("add").onclick = () => {
  invalidate();
  add().focus();
};
function run() {
  invalidate();
  const stock = +$("stock").value,
    gap = +$("gap").value;
  const list = Array.from(rows.children, (r) => [
    +r.children[1].value,
    +r.children[2].value,
  ]);
  const palette = new Map();
  list.forEach(([x], i) => {
    if (!palette.has(x)) palette.set(x, colors[i % colors.length]);
    rows.children[i].firstChild.style.background = palette.get(x);
  });
  out.textContent = t("Searching…|Hesaplanıyor…");
  worker = new Worker("./worker.mjs", { type: "module" });
  worker.onerror = () =>
    (out.textContent = t(
      "Worker failed. Reload and retry.|Hesaplama başarısız. Sayfayı yenileyin.",
    ));
  worker.onmessage = ({ data: r }) => {
    if (!r) {
      out.textContent = t(
        "Use 1–500 pieces. No piece or gap can exceed stock length.|1–500 parça girin. Parça boyu ve ara pay profil boyunu geçemez.",
      );
      return;
    }
    const n = r.bars.length;
    const metric = (label, num) =>
      `<div><small>${t(label)}</small><b>${num}</b></div>`;
    const csv = ["bar,position,start_mm,length_mm,end_mm"];
    out.innerHTML =
      `<div class="line"><h1>${t("Cutting plan|Kesim planı")}</h1><div class="actions"><button id="csv">↓ CSV</button> <button id="print">${t("Print|Yazdır")}</button></div></div>
 <div class="metrics">${metric("Bars|Profil", n)}${metric("Yield|Verim", ((r.total * 100) / (n * stock)).toFixed(1) + "%")}${metric("Left (mm)|Kalan (mm)", r.remaining)}</div>
 <div class="note ${r.optimal ? "" : "warn"}">${r.optimal ? t("✓ Proven minimum|✓ En az profil sayısı kanıtlandı") : t("Search limit reached. Lower bound|Arama sınırına ulaşıldı. Alt sınır") + " " + r.lower} · ${t("First fit decreasing|İlk yerleştirme")} ${r.greedy} → ${n}</div>
 <div class="line scale"><small>0 mm</small><small>${stock} mm</small></div>` +
      r.bars
        .map((bar, i) => {
          let offset = 0;
          const blocks = bar
            .map((x, j) => {
              if (j) offset += gap;
              csv.push([i + 1, j + 1, offset, x, offset + x].join(","));
              offset += x;
              return `<b title="${x} mm" style="background:${palette.get(x)};width:${(x * 100) / stock}%;margin-left:${j ? (gap * 100) / stock : 0}%">${x / stock >= 0.14 && x < 10000 ? x : ""}</b>`;
            })
            .join("");
          return `<div class="piece"><div class="line"><b>${t("Bar|Profil")} ${i + 1}</b><small>${stock - offset} mm ${t("left|kalan")}</small></div><div class="bar">${blocks}</div><small>${bar.join(" + ")} mm</small></div>`;
        })
        .join("") +
      `<footer>${r.bars.flat().length} ${t("pieces|parça")} · ${r.total} mm ${t("parts|parça boyu")} · ${gap} mm ${t("between pieces|ara pay")} × ${r.bars.flat().length - n} = ${r.spacing} mm · ${t("End cuts excluded.|Uç kesimleri hariç.")}</footer>`;
    $("print").onclick = () => window.print();
    $("csv").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([csv.join("\r\n")], { type: "text/csv" }),
      );
      a.download = "cutstock.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  };
  worker.postMessage([stock, gap, list]);
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  run();
};
function example() {
  $("stock").value = 6000;
  $("gap").value = 3;
  rows.replaceChildren();
  for (const pair of [
    [2600, 4],
    [2200, 3],
    [1500, 3],
    [1100, 4],
    [800, 3],
  ])
    add(...pair);
  run();
}
$("reset").onclick = example;
example();
