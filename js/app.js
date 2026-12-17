(function () {
  const STORE = "deal-copilot-v1";
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const STATUS_LABEL = { confirmed: "確認済み", partial: "要深掘り", missing: "未把握" };
  const COLUMNS = [["todo", "未着手"], ["doing", "進行中"], ["done", "完了"]];

  let state = load();

  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.deals) return s; } catch (e) { /* 破損時は初期化 */ }
    return seed();
  }
  function save() { localStorage.setItem(STORE, JSON.stringify(state)); }

  function seed() {
    const s = { deals: [], tasks: [], currentDealId: null };
    for (const d of window.SEED_DEALS) {
      const deal = { id: uid(), name: d.name, company: d.company, amount: d.amount, minutes: d.minutes, result: null };
      deal.result = MEDDIC.analyze(deal.minutes.map(m => m.text).join("\n"));
      s.deals.push(deal);
      syncTasks(s, deal, deal.result);
    }
    const main = { id: uid(), name: "サクラ製作所 — Devin 導入", company: "", amount: null, minutes: [], result: null };
    s.deals.unshift(main);
    s.currentDealId = main.id;
    return s;
  }

  const currentDeal = () => state.deals.find(d => d.id === state.currentDealId) || state.deals[0];

  // 議事録のアクション・MEDDIC ギャップからタスクを作成し、埋まったギャップのタスクは自動完了する
  function syncTasks(s, deal, result, latestText) {
    let created = 0, closed = 0;
    const actions = latestText ? MEDDIC.analyze(latestText).actions : result.actions;
    for (const a of actions) {
      if (s.tasks.some(t => t.dealId === deal.id && t.title === a.title)) continue;
      s.tasks.push({ id: uid(), dealId: deal.id, title: a.title, due: a.due, status: "todo", source: a.source, createdAt: Date.now() });
      created++;
    }
    for (const g of result.gaps) {
      if (s.tasks.some(t => t.dealId === deal.id && t.element === g.element && t.status !== "done")) continue;
      s.tasks.push({ id: uid(), dealId: deal.id, title: g.title, due: null, status: "todo", source: g.source, element: g.element, createdAt: Date.now() });
      created++;
    }
    const confirmed = new Set(result.elements.filter(e => e.status === "confirmed").map(e => e.key));
    for (const t of s.tasks) {
      if (t.dealId === deal.id && t.element && confirmed.has(t.element) && t.status !== "done") {
        t.status = "done"; t.auto = true; closed++;
      }
    }
    return { created, closed };
  }

  // ---------- 商談分析 ----------
  function renderDealSelects() {
    const opts = state.deals.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("");
    $("deal-select").innerHTML = opts;
    $("deal-select").value = currentDeal().id;
    const f = $("task-filter").value || "all";
    $("task-filter").innerHTML = `<option value="all">すべての商談</option>` + opts;
    $("task-filter").value = state.deals.some(d => d.id === f) ? f : "all";
  }

  function renderAnalyze(prev) {
    const deal = currentDeal();
    $("deal-company").value = deal.company || "";
    $("deal-amount").value = deal.amount ?? "";
    $("history-list").innerHTML = deal.minutes.length
      ? deal.minutes.map(m => `<li>${esc(m.title)}</li>`).join("")
      : `<li>まだ議事録がありません</li>`;
    renderResult(deal.result, prev);
  }

  function renderResult(r, prev) {
    const grid = $("meddic-grid");
    if (!r) {
      grid.innerHTML = MEDDIC.ELEMENTS.map((e, i) => `<div class="mcard empty" style="animation-delay:${i * 0.05}s">
        <div class="mcard-head"><div><span class="mletter">${e.key[0]}</span><span class="mname">${e.name}</span> <span class="mja">${e.ja}</span></div></div>
        <p class="muted small-text">${e.desc}</p></div>`).join("");
      setScore(0, null);
      $("next-questions").hidden = true;
      return;
    }
    const prevStatus = prev ? Object.fromEntries(prev.elements.map(e => [e.key, e.status])) : {};
    grid.innerHTML = r.elements.map((e, i) => {
      const upgraded = prev && prevStatus[e.key] !== e.status && e.status === "confirmed";
      const people = (e.key === "E" || e.key === "C") && e.people.length
        ? `<div class="chips">${e.people.map(p => `<span class="chip">${esc(p)}</span>`).join("")}</div>` : "";
      const body = e.evidence.length
        ? `<ul>${e.evidence.slice(0, 4).map(s => `<li>${esc(s)}</li>`).join("")}</ul>`
        : `<p class="muted small-text">${e.desc}</p>`;
      const gap = e.status !== "confirmed" ? `<div class="gap">→ ${esc(e.gapTask)}</div>` : "";
      return `<div class="mcard ${e.status} ${upgraded ? "upgraded" : ""}" style="animation-delay:${i * 0.12}s">
        <div class="mcard-head"><div><span class="mletter">${e.key[0]}</span><span class="mname">${e.name}</span> <span class="mja">${e.ja}</span></div>
        <span class="status">${upgraded ? "NEW " : ""}${STATUS_LABEL[e.status]}</span></div>
        ${people}${body}${gap}</div>`;
    }).join("");
    setScore(r.score, r.forecast, prev ? prev.score : 0);
    const qs = r.elements.filter(e => e.status !== "confirmed");
    $("next-questions").hidden = qs.length === 0;
    $("question-list").innerHTML = qs.map(e => `<li><b>${e.name}</b>：${esc(e.question)}</li>`).join("");
  }

  function setScore(score, fc, from) {
    const ring = $("score-ring");
    const color = fc ? fc.color : "#94a3b8";
    ring.style.setProperty("--c", color);
    const start = from || 0, t0 = performance.now(), dur = 900;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round(start + (score - start) * (1 - Math.pow(1 - k, 3)));
      ring.style.setProperty("--p", v);
      $("score-num").textContent = v;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    $("forecast").textContent = fc ? fc.label : "—";
    $("forecast").style.background = color;
    $("forecast-note").textContent = fc ? `${fc.note}（MEDDIC 充足率 ${score}%）` : "議事録を入力すると MEDDIC の充足率を判定します";
  }

  function runAnalyze() {
    const text = $("minutes").value.trim();
    if (!text) { $("minutes").focus(); return; }
    const deal = currentDeal();
    const title = $("minutes").dataset.title || `議事録 #${deal.minutes.length + 1}`;
    deal.minutes.push({ title: `${title}（${todayStr()}）`, text });
    const prev = deal.result;
    deal.result = MEDDIC.analyze(deal.minutes.map(m => m.text).join("\n"));
    const { created, closed } = syncTasks(state, deal, deal.result, text);
    $("minutes").value = "";
    delete $("minutes").dataset.title;
    save();
    renderAnalyze(prev);
    renderBadge();
    toast(`タスクを ${created} 件自動作成${closed ? `、MEDDIC ギャップ ${closed} 件を自動完了` : ""}しました`);
    if (deal.result.score === 100 && (!prev || prev.score < 100)) setTimeout(() => celebrate(deal), 1100);
  }

  // ---------- タスク ----------
  function renderBadge() {
    $("task-badge").textContent = state.tasks.filter(t => t.status !== "done").length;
  }

  function renderTasks() {
    const filter = $("task-filter").value || "all";
    const tasks = state.tasks.filter(t => filter === "all" || t.dealId === filter);
    const dealName = id => (state.deals.find(d => d.id === id) || {}).name || "";
    const today = todayStr();
    $("kanban").innerHTML = COLUMNS.map(([key, label], ci) => {
      const items = tasks.filter(t => t.status === key)
        .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
      return `<div class="column ${key}" data-status="${key}">
        <h3>${label}<span class="muted">${items.length}</span></h3>
        ${items.map(t => {
          const overdue = t.due && t.due < today && t.status !== "done";
          const src = t.source === "MEDDICギャップ" ? "src-gap" : t.source === "議事録" ? "src-min" : "";
          return `<div class="task ${Date.now() - (t.createdAt || 0) < 4000 ? "new" : ""}" draggable="true" data-id="${t.id}">
            <div class="title">${esc(t.title)}</div>
            <div class="meta">
              <span class="tag ${src}">${esc(t.source || "手動")}</span>
              ${t.auto ? `<span class="tag auto">自動完了</span>` : ""}
              ${filter === "all" ? `<span>${esc(dealName(t.dealId))}</span>` : ""}
              ${t.due ? `<span class="due ${overdue ? "overdue" : ""}">期限 ${t.due}</span>` : ""}
              <span class="moves">
                ${ci > 0 ? `<button data-move="${COLUMNS[ci - 1][0]}" title="戻す">←</button>` : ""}
                ${ci < 2 ? `<button data-move="${COLUMNS[ci + 1][0]}" title="進める">→</button>` : ""}
                <button data-del="1" title="削除">×</button>
              </span>
            </div></div>`;
        }).join("")}
      </div>`;
    }).join("");
  }

  function moveTask(id, status) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    t.status = status; t.auto = false;
    save(); renderTasks(); renderBadge();
  }

  // ---------- マネージャー ----------
  function renderManager() {
    const deals = state.deals.filter(d => d.result);
    const sum = arr => arr.reduce((a, d) => a + (Number(d.amount) || 0), 0);
    const commit = deals.filter(d => d.result.forecast.label === "Commit");
    const avg = deals.length ? Math.round(deals.reduce((a, d) => a + d.result.score, 0) / deals.length) : 0;
    const today = todayStr();
    const open = state.tasks.filter(t => t.status !== "done");
    const overdue = open.filter(t => t.due && t.due < today);
    $("kpis").innerHTML = [
      ["パイプライン総額", `${sum(deals).toLocaleString()}万円`],
      ["Commit 金額", `${sum(commit).toLocaleString()}万円`],
      ["平均 MEDDIC 充足率", `${avg}%`],
      ["未完了タスク（期限切れ）", `${open.length}（${overdue.length}）`]
    ].map(([k, v]) => `<div class="kpi"><small>${k}</small><div>${v}</div></div>`).join("");

    $("pipeline-body").innerHTML = state.deals.map(d => {
      const r = d.result;
      const dots = r ? r.elements.map(e => `<td><span class="dot ${e.status}" title="${e.name}: ${STATUS_LABEL[e.status]}"></span></td>`).join("")
        : "<td colspan=6 class='muted'>議事録なし</td>";
      const next = nextAction(d.id);
      return `<tr><td><b>${esc(d.name)}</b><br><small class="muted">${esc(d.company || "")}</small></td>
        <td>${d.amount ? Number(d.amount).toLocaleString() + "万円" : "—"}</td>${dots}
        <td>${r ? r.score + "%" : "—"}</td>
        <td>${r ? `<span class="pill" style="background:${r.forecast.color}">${r.forecast.label}</span>` : "—"}</td>
        <td class="small-text">${next ? esc(next.title) + (next.due ? `<br><small class="muted">期限 ${next.due}</small>` : "") : "—"}</td></tr>`;
    }).join("");
  }

  function nextAction(dealId) {
    return state.tasks.filter(t => t.dealId === dealId && t.status !== "done")
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))[0];
  }

  function slackReport() {
    const lines = [`*週次パイプラインレポート（${todayStr()}）*`];
    for (const d of state.deals.filter(x => x.result)) {
      const r = d.result;
      const gaps = r.elements.filter(e => e.status !== "confirmed").map(e => e.name);
      const next = nextAction(d.id);
      lines.push(`• *${d.name}*  ${d.amount ? Number(d.amount).toLocaleString() + "万円" : ""} / ${r.forecast.label} / MEDDIC ${r.score}%`);
      lines.push(`    ギャップ: ${gaps.length ? gaps.join(", ") : "なし"}　次のアクション: ${next ? next.title : "—"}`);
    }
    return lines.join("\n");
  }

  // ---------- 演出 ----------
  let toastTimer;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  function celebrate(deal) {
    $("celebrate-text").textContent = `${deal.name}（${deal.amount ? Number(deal.amount).toLocaleString() + "万円" : "金額未設定"}）が Commit に昇格しました。`;
    $("celebrate").hidden = false;
    confetti();
  }

  function confetti() {
    const cv = $("confetti"), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const colors = ["#4f46e5", "#7c3aed", "#db2777", "#f59e0b", "#16a34a", "#0ea5e9"];
    const ps = Array.from({ length: 220 }, () => ({
      x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5,
      vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4, r: 4 + Math.random() * 6,
      a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3, c: colors[(Math.random() * colors.length) | 0]
    }));
    const t0 = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of ps) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      }
      if (now - t0 < 4500) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
    })(t0);
  }

  // ---------- 画面切り替え・イベント ----------
  function show(view) {
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    document.querySelectorAll(".view").forEach(v => { v.hidden = v.id !== `view-${view}`; });
    if (view === "tasks") renderTasks();
    if (view === "manager") renderManager();
  }

  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => show(b.dataset.view)));
  $("analyze").addEventListener("click", runAnalyze);
  $("minutes").addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runAnalyze(); });

  $("sample-buttons").innerHTML = window.SAMPLE_MINUTES.map((s, i) => `<button class="ghost" data-sample="${i}">${esc(s.label)}</button>`).join("");
  $("sample-buttons").addEventListener("click", e => {
    const i = e.target.dataset.sample;
    if (i === undefined) return;
    const s = window.SAMPLE_MINUTES[i];
    $("minutes").value = s.text;
    $("minutes").dataset.title = s.title;
    const deal = currentDeal();
    if (!deal.company) { deal.company = "株式会社サクラ製作所"; deal.amount = 2000; save(); renderAnalyze(); }
  });

  $("deal-select").addEventListener("change", e => { state.currentDealId = e.target.value; save(); renderAnalyze(); });
  $("deal-company").addEventListener("change", e => { currentDeal().company = e.target.value; save(); });
  $("deal-amount").addEventListener("change", e => { currentDeal().amount = e.target.value ? Number(e.target.value) : null; save(); });
  $("new-deal").addEventListener("click", () => {
    const name = prompt("商談名を入力してください", "新規商談");
    if (!name) return;
    const deal = { id: uid(), name, company: "", amount: null, minutes: [], result: null };
    state.deals.unshift(deal);
    state.currentDealId = deal.id;
    save(); renderDealSelects(); renderAnalyze();
  });
  $("reset").addEventListener("click", () => {
    if (!confirm("デモデータを初期状態に戻しますか？")) return;
    localStorage.removeItem(STORE);
    state = seed(); save();
    renderDealSelects(); renderAnalyze(); renderBadge(); show("analyze");
  });

  $("task-filter").addEventListener("change", renderTasks);
  $("task-form").addEventListener("submit", e => {
    e.preventDefault();
    const filter = $("task-filter").value;
    const dealId = filter && filter !== "all" ? filter : currentDeal().id;
    state.tasks.push({ id: uid(), dealId, title: $("task-title").value.trim(), due: $("task-due").value || null, status: "todo", source: "手動", createdAt: Date.now() });
    $("task-title").value = ""; $("task-due").value = "";
    save(); renderTasks(); renderBadge();
  });
  $("kanban").addEventListener("click", e => {
    const card = e.target.closest(".task");
    if (!card) return;
    if (e.target.dataset.move) moveTask(card.dataset.id, e.target.dataset.move);
    if (e.target.dataset.del) { state.tasks = state.tasks.filter(t => t.id !== card.dataset.id); save(); renderTasks(); renderBadge(); }
  });
  $("kanban").addEventListener("dragstart", e => { const c = e.target.closest(".task"); if (c) e.dataTransfer.setData("text/plain", c.dataset.id); });
  $("kanban").addEventListener("dragover", e => { const col = e.target.closest(".column"); if (col) { e.preventDefault(); col.classList.add("dragover"); } });
  $("kanban").addEventListener("dragleave", e => { const col = e.target.closest(".column"); if (col) col.classList.remove("dragover"); });
  $("kanban").addEventListener("drop", e => {
    const col = e.target.closest(".column");
    if (!col) return;
    e.preventDefault();
    moveTask(e.dataTransfer.getData("text/plain"), col.dataset.status);
  });

  $("copy-report").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(slackReport()); $("copy-status").textContent = "コピーしました"; }
    catch (err) { $("copy-status").textContent = "コピーできませんでした"; }
  });
  $("celebrate-close").addEventListener("click", () => { $("celebrate").hidden = true; show("manager"); });

  renderDealSelects();
  renderAnalyze();
  renderBadge();
})();
