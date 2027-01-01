const $ = (id) => document.getElementById(id);
const url = new URL(location.href);
let tr = false;
if (url.searchParams.has("lang")) {
  url.searchParams.delete("lang");
  history.replaceState(null, "", url);
}
const t = (s) => s.split("|")[+tr];
function translate() {
  document.documentElement.lang = tr ? "tr" : "en";
  document
    .querySelectorAll("[data-t]")
    .forEach((x) => (x.textContent = t(x.dataset.t)));
  $("lang").textContent = tr ? "EN" : "TR";
  document
    .querySelectorAll("[data-label]")
    .forEach((x) => x.setAttribute("aria-label", t(x.dataset.label)));
}
translate();
$("lang").onclick = () => {
  tr = !tr;
  translate();
  render();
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
let render;
function message(text) {
  render = () => {
    out.textContent = t(text);
  };
  render();
}
function invalidate() {
  worker?.terminate();
  clearIssues();
  message(
    "Run the optimizer to update your plan.|Planı güncellemek için yeniden hesaplayın.",
  );
}
function clearIssues() {
  document.querySelectorAll(".issue").forEach((x) => x.remove());
  document.querySelectorAll("[aria-invalid]").forEach((x) => {
    x.removeAttribute("aria-invalid");
    x.removeAttribute("aria-describedby");
  });
}
function validate(stock, gap, list) {
  const issues = [];
  const addIssue = (field, text) => issues.push({ field, text });
  const validLength = (n) => Number.isInteger(n) && n > 0 && n <= 1e12;
  const lengthHint =
    "Enter a whole length from 1 to 1,000,000,000,000 mm.|1 ile 1.000.000.000.000 mm arasında tam sayı girin.";
  if (!validLength(stock)) addIssue($("stock"), lengthHint);
  if (
    !$("gap").value ||
    !Number.isInteger(gap) ||
    gap < 0 ||
    (validLength(stock) && gap > stock)
  )
    addIssue(
      $("gap"),
      "Enter a whole gap from 0 up to the stock length.|Ara pay 0 ile profil boyu arasında tam sayı olmalı.",
    );
  if (!list.length) {
    message("Add at least one part.|En az bir parça ekleyin.");
    return false;
  }
  let longest = 0,
    total = 0;
  list.forEach(([length, count], i) => {
    const [size, qty] = rows.children[i].querySelectorAll("input");
    if (!validLength(length)) addIssue(size, lengthHint);
    else if (validLength(stock) && length > stock) {
      longest = Math.max(length, longest);
      addIssue(
        size,
        `Row ${i + 1}: ${length} mm exceeds ${stock} mm by ${length - stock} mm.|Satır ${i + 1}: ${length} mm, ${stock} mm profil boyunu ${length - stock} mm aşıyor.`,
      );
    }
    if (!Number.isInteger(count) || count < 1 || count > 500)
      addIssue(
        qty,
        "Enter a whole quantity from 1 to 500.|Adet 1 ile 500 arasında tam sayı olmalı.",
      );
    else total += count;
  });
  if (total > 500)
    addIssue(
      rows.lastElementChild.children[2],
      `Total: ${total} pieces. Reduce the order to 500 or fewer.|Toplam ${total} parça var. En fazla 500 parça girin.`,
    );
  if (!issues.length) return true;
  render = () => {
    clearIssues();
    out.replaceChildren();
    const summary = document.createElement("div");
    summary.className = "note warn";
    summary.textContent = t(issues[0].text);
    out.append(summary);
    issues.forEach(({ field, text }, i) => {
      const hint = document.createElement("span");
      hint.className = "issue";
      hint.id = "issue-" + i;
      hint.textContent = t(text);
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", hint.id);
      field.parentElement.append(hint);
    });
    if (longest) {
      const button = document.createElement("button");
      button.id = "resize";
      button.textContent = t(
        `Use ${longest} mm stock for all bars|Tüm profillerin boyunu ${longest} mm yap`,
      );
      button.onclick = () => {
        $("stock").value = longest;
        run();
      };
      out.append(button);
    }
  };
  render();
  issues[0].field.focus();
  return false;
}
$("form").oninput = invalidate;
function add(length = "", count = 1) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = `<i class="dot"></i><input data-label="Length|Boy" type="number" required min="1" max="1000000000000" value="${length}"><input data-label="Quantity|Adet" required type="number" min="1" max="500" value="${count}"><button type="button" data-label="Remove|Kaldır">×</button>`;
  row
    .querySelectorAll("[data-label]")
    .forEach((x) => x.setAttribute("aria-label", t(x.dataset.label)));
  rows.append(row);
  row.querySelector("button").onclick = () => {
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
  if (!validate(stock, gap, list)) return;
  const palette = new Map();
  list.forEach(([x], i) => {
    if (!palette.has(x)) palette.set(x, colors[i % colors.length]);
    rows.children[i].firstChild.style.background = palette.get(x);
  });
  message("Searching…|Hesaplanıyor…");
  worker = new Worker("./worker.mjs?v=4", { type: "module" });
  worker.onerror = () =>
    message(
      "Worker failed. Reload and retry.|Hesaplama başarısız. Sayfayı yenileyin.",
    );
  worker.onmessage = ({ data: r }) => {
    if (!r) {
      message(
        "Could not calculate this plan. Reload and retry.|Plan hesaplanamadı. Sayfayı yenileyip tekrar deneyin.",
      );
      return;
    }
    render = () => {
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
    render();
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
