/* ---------- ONE PANEL: Details | Queries | Audit Trail (0.19.0) ----------
   The visit panel and a new object panel share three tabs. The object panel opens from the ⋮ menu on the subject,
   a series (acquisition), a file or a custom info field; its breadcrumb walks back up to the visit and the subject,
   the same way Flywheel's attribute audit trail does. Audit Trail reads Flywheel's change log
   (GET /api/changes/{type}/{id}, and /fields/{field} for one field) and adds the query events from the threads. */
const PTABS = [["details", "Details"], ["queries", "Queries"], ["audit", "Audit Trail"]];
const tgtKey = t => t.type === "field" ? `field:${t.ctype}:${t.cid}:${t.field}` : t.type + ":" + t.id;
function qHere(t) {
  return q => { const x = q.target || {};
    if (t.type === "field") return x.type === "field" && x.cid === t.cid && x.field === t.field;
    if (t.type === "session") return x.id === t.id || (x.type === "field" && x.cid === t.id) || (x.type === "job" && q.home && q.home.id === t.id);
    if (t.type === "subject") return x.type === "subject" || (x.type === "field" && x.cid === t.id);
    if (t.type === "acquisition") return x.id === t.id || (x.type === "field" && x.cid === t.id);
    return x.id === t.id; };
}
/* Queries on things inside the object (a visit's series, files and fields; a series' files; everything under a subject). */
function qInside(t) {
  return q => { if (qHere(t)(q)) return false; const x = q.target || {};
    if (t.type === "session") return qInSession(q, t.id);
    if (t.type === "acquisition") return x.acq === t.id;
    if (t.type === "subject") return true;
    return false; };
}
function ptabs(t) {
  const n = qOf(S.subj).filter(q => qHere(t)(q) || qInside(t)(q)).filter(q => q.status === "open").length;
  return `<nav class="tabs ptabs" role="tablist">${PTABS.map(([k, l]) => `<button class="tab ${(S.ptab || "details") === k ? "on" : ""}" role="tab" aria-selected="${(S.ptab || "details") === k}" data-ptab="${k}">${l}${k === "queries" && n ? ` <span class="fl info">${n}</span>` : ""}</button>`).join("")}</nav>`;
}
const kebab = (spec, title) => `<button class="kebab" aria-haspopup="menu" aria-expanded="${!!(S.menu && S.menu.spec === spec)}" data-menu="${esc(spec)}" aria-label="${esc(title || "More")}" title="${esc(title || "Queries, audit trail")}">⋮</button>`;
/* spec: type|id|label|extra... — subject|sid|label · acquisition|aid|label|zid · file|aid/name|name|zid|aid|fileId · field|ctype|cid|path */
function specToTarget(spec) {
  const p = spec.split("|");
  if (p[0] === "subject") return { type: "subject", id: p[1], label: p[2] || "Subject" };
  if (p[0] === "session") return { type: "session", id: p[1], label: p[2] };
  if (p[0] === "acquisition") return { type: "acquisition", id: p[1], label: p[2], zid: p[3] };
  if (p[0] === "file") return { type: "file", id: p[1], label: p[2], zid: p[3], acq: p[4], file_id: p[5] };
  if (p[0] === "field") return { type: "field", ctype: p[1], cid: p[2], field: p[3], id: p[2] + "#" + p[3], label: p[3], zid: p[1] === "session" ? p[2] : p[4] || undefined };
  return null;
}
function openObj(t, tab) {
  if (t.type === "session") { const c = visitsFor(S.subj).find(c => c.z && c.z._id === t.id); S.obj = null; S.pane = { z: c ? c.key : t.id, r: null }; }
  else { S.obj = t; S.pane = null; }
  S.job = null; S.ptab = tab || "details"; S.menu = null; drawMenu(); render();
}
/* ---- ⋮ menu ---- */
function drawMenu() {
  let h = document.getElementById("menuHost"); if (!h) { h = document.createElement("div"); h.id = "menuHost"; document.body.appendChild(h); }
  if (!S.menu) { h.innerHTML = ""; return; }
  const m = S.menu, t = specToTarget(m.spec);
  h.innerHTML = `<div class="kmenu" role="menu" style="left:${Math.round(m.x)}px;top:${Math.round(m.y)}px"><div class="kmenu-h">${esc(t.type === "field" ? "Field · " + t.label : t.label)}</div>
    <button role="menuitem" data-mi="queries">${ic("information-circle")}Queries</button><button role="menuitem" data-mi="audit">${ic("rotate-refresh")}Audit Trail</button><button role="menuitem" data-mi="raise">${ic("add-new-create")}Raise Query</button>${t.type !== "field" ? `<button role="menuitem" data-mi="details">${ic("open")}Details</button>` : ""}</div>`;
  const el = h.firstElementChild, r = el.getBoundingClientRect();
  if (r.right > innerWidth - 8) el.style.left = Math.max(8, innerWidth - r.width - 8) + "px";
  if (r.bottom > innerHeight - 8) el.style.top = Math.max(8, m.y - r.height - 32) + "px";
  const f = el.querySelector("button"); if (f) f.focus();
}
document.addEventListener("click", e => {
  const k = e.target.closest("[data-menu]");
  if (k) { e.stopPropagation(); e.preventDefault(); const r = k.getBoundingClientRect(); S.menu = S.menu && S.menu.spec === k.dataset.menu ? null : { spec: k.dataset.menu, x: r.left, y: r.bottom + 4 }; drawMenu(); return; }
  const mi = e.target.closest("[data-mi]");
  if (mi && S.menu) { e.stopPropagation(); const t = specToTarget(S.menu.spec), a = mi.dataset.mi; S.menu = null; drawMenu();
    if (a === "raise") { openObj(t, "queries"); S.qDraft = { sid: S.subj, target: t, category: "Other", text: "", inPanel: true, value: fieldValue(t) }; render(); return; }
    openObj(t, a); return; }
  if (S.menu && !e.target.closest(".kmenu")) { S.menu = null; drawMenu(); }
  const pt = e.target.closest("[data-ptab]");
  if (pt) { e.stopPropagation(); S.ptab = pt.dataset.ptab; render(); return; }
  const ob = e.target.closest("[data-obj]");
  if (ob) { e.stopPropagation(); e.preventDefault(); const [spec, tab] = ob.dataset.obj.split("@"); openObj(specToTarget(spec), tab || S.ptab); return; }
  const qo = e.target.closest("[data-qopen]");
  if (qo) { e.stopPropagation(); const q = qOf(S.subj).find(x => x.id === qo.dataset.qopen); if (!q) return; const t = q.target || {};
    if (t.type === "job") { const c = q.home && q.home.type === "session" ? q.home : null; if (c) openObj({ type: "session", id: c.id }, "queries"); else openObj({ type: "subject", id: S.subj, label: "Subject" }, "queries"); return; }
    openObj(t.type === "subject" ? { type: "subject", id: S.subj, label: (S.subjects.find(s => s._id === S.subj) || {}).label } : t, "queries"); return; }
  const pf = e.target.closest("[data-pqfilt]");
  if (pf) { e.stopPropagation(); S.pqFilt = pf.dataset.pqfilt; render(); return; }
  const raw = e.target.closest("[data-araw]");
  if (raw) { e.stopPropagation(); S.auditRaw[raw.dataset.araw] = !S.auditRaw[raw.dataset.araw]; render(); return; }
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && S.menu) { e.stopImmediatePropagation(); S.menu = null; drawMenu(); } }, true);
/* ---- values ---- */
function getPath(o, p) { return String(p).split(".").reduce((a, k) => a == null ? a : a[k], o); }
function fieldContainer(t) {
  const d = S.detail[S.subj] || {};
  if (t.ctype === "subject") return d.subject || S.subjects.find(s => s._id === S.subj);
  if (t.ctype === "session") return S.sessions.find(z => z._id === t.cid);
  if (t.ctype === "acquisition") return Object.values(d.acqs || {}).flat().find(a => a._id === t.cid);
  return null;
}
function fieldValue(t) { if (!t || t.type !== "field") return undefined; const c = fieldContainer(t); const v = c && getPath(c.info || {}, t.field); return v == null ? undefined : (typeof v === "object" ? JSON.stringify(v) : v); }
/* ---- the shared panel body for queries ---- */
function queriesPanel(t) {
  const sid = S.subj, all = qOf(sid), here = all.filter(qHere(t)), f = S.pqFilt || "open";
  const cnt = k => here.filter(q => k === "all" || q.status === k).length;
  const shown = here.filter(q => f === "all" || q.status === f).sort((a, b) => String(b.raised_at).localeCompare(String(a.raised_at)));
  const draft = S.qDraft && S.qDraft.inPanel && S.qDraft.sid === sid ? composer(sid) : "";
  const raiseSpec = t.type === "field" ? `field|${t.ctype}|${t.cid}|${t.field}` : t.type === "file" ? `file|${t.id}|${t.label}|${t.zid || ""}|${t.acq}|${t.file_id || ""}` : `${t.type}|${t.id}|${t.label || ""}${t.zid ? "|" + t.zid : ""}`;
  const inside = all.filter(q => qInside(t)(q) && q.status !== "closed"), elsewhere = all.filter(q => !qHere(t)(q) && !qInside(t)(q) && q.status !== "closed");
  const row = q => `<div class="qsug"><span class="qst ${q.status}">${esc(q.status)}</span><b>${esc(where(q))}</b><span class="muted">${esc(q.category || "")} · ${ago(q.raised_at)}</span><span style="flex:1"></span><button class="ibtn" data-qopen="${esc(q.id)}">Open</button></div>`;
  const where = q => { const x = q.target || {}; return x.type === "subject" ? "Subject" : x.type === "field" ? "Field · " + x.label : x.type === "job" ? "Job · " + (x.label || "") : x.label || x.id; };
  const sLabel = (S.subjects.find(s => s._id === sid) || {}).label || "";
  return `<section class="psec"><div class="psec-h"><h4>Queries on ${esc(t.type === "subject" ? "this subject" : t.type === "field" ? "field " + t.label : t.label || "this")}</h4><span style="flex:1"></span>
      <span class="fchips">${[["open", "Open"], ["answered", "Answered"], ["closed", "Closed"], ["all", "All"]].map(([k, l]) => `<button class="fchip ${f === k ? "on" : ""}" data-pqfilt="${k}">${l}<b>${cnt(k)}</b></button>`).join("")}</span>
      <button class="ibtn" data-praise="${esc(raiseSpec)}">${ic("add-new-create")}Raise Query</button></div>
    ${t.type === "field" ? `<div class="src" style="font-family:var(--font-ui)">Value now: <b class="mono" style="color:var(--ink)">${esc(String(fieldValue(t) ?? "—"))}</b></div>` : ""}
    ${draft}
    ${shown.length ? shown.map(q => qCard(sid, q)).join("") : `<span class="muted">No ${f === "all" ? "" : f + " "}queries here.</span>`}</section>
    ${inside.length ? `<section class="psec"><h4>Open inside ${esc(t.type === "subject" ? "this subject" : t.type === "session" ? "this visit" : "this series")}</h4>${inside.slice(0, 20).map(row).join("")}</section>` : ""}
    ${elsewhere.length ? `<section class="psec"><h4>Open elsewhere on ${esc(sLabel)}</h4>${elsewhere.slice(0, 12).map(row).join("")}</section>` : ""}`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-praise]"); if (!b) return; e.stopPropagation(); const t = specToTarget(b.dataset.praise); S.qDraft = { sid: S.subj, target: t, category: "Other", text: "", inPanel: true, value: fieldValue(t) }; S.ptab = "queries"; render(); const x = document.querySelector('.pane [data-qf="text"]'); if (x) x.focus(); }, true);
/* ---- audit trail ---- */
function auditSrc(t) {
  if (t.type === "field") return { key: tgtKey(t), path: `/api/changes/${t.ctype}/${t.cid}/fields/${encodeURIComponent("info." + t.field)}`, home: t.ctype + ":" + t.cid };
  if (t.type === "file") return { key: tgtKey(t), path: t.file_id ? `/api/changes/file/${t.file_id}` : null, home: "acquisition:" + t.acq };
  return { key: tgtKey(t), path: `/api/changes/${t.type}/${t.id}`, home: t.type + ":" + t.id };
}
async function loadAudit(t) {
  const a = auditSrc(t); S.audit[a.key] = { loading: true };
  if (!a.path) { S.audit[a.key] = { err: "This file has no file id to look up." }; render(); return; }
  try { const r = await api(a.path); S.audit[a.key] = { changes: (r && (r.changes || (Array.isArray(r) ? r : []))) || [], on: r && r.audit_trail_enabled }; }
  catch (e) { S.audit[a.key] = { err: (e && (e.status || e.statusCode)) ? `Flywheel answered ${e.status || e.statusCode}` : String((e && e.message) || e) }; }
  render();
}
function patchPaths(p) {
  if (!p) return [];
  if (Array.isArray(p)) return p.map(o => (o && o.path ? String(o.path).replace(/^\//, "").replace(/\//g, ".") : "")).filter(Boolean);
  const out = []; (function walk(o, pre, d) { Object.entries(o || {}).forEach(([k, v]) => { const key = pre ? pre + "." + k : k; if (v && typeof v === "object" && !Array.isArray(v) && d < 2 && Object.keys(v).length) walk(v, key, d + 1); else out.push(key); }); })(p, "", 0);
  return out;
}
const originLabel = o => !o ? "unknown" : o.type === "job" ? "Gear job " + String(o.id || "").slice(-6) : o.type === "user" ? (o.id || "user") : (o.type || "") + " " + (o.id || "");
function auditPanel(t) {
  const a = auditSrc(t), st = S.audit[a.key];
  if (!st) setTimeout(() => loadAudit(t), 0);
  const qs = qOf(S.subj).filter(qHere(t));
  const qev = qs.flatMap(q => (q.thread || []).map(m => ({ at: m.at, q: true, who: m.by || "", what: `${q.id} ${{ raise: "raised", answer: "answered", close: "closed", reopen: "reopened", note: "note added" }[m.kind] || m.kind}`, text: m.text })));
  const ch = (st && st.changes || []).map((c, i) => { const paths = patchPaths(c.patch), qp = paths.some(p => /fw_query/.test(p)); return { at: c.created, i, who: originLabel(c.origin), what: (c.method || "change").toLowerCase().replace(/_/g, " "), paths: paths.filter(p => !/fw_query/.test(p)), qp, val: c.patch === undefined ? c.value : undefined, raw: c, reason: c.reason }; }).filter(r => !(r.qp && !r.paths.length && t.type !== "field" && qev.length));
  const rows = qev.concat(ch).sort((x, y) => String(y.at).localeCompare(String(x.at)));
  const note = st && st.err ? `<div class="alert"><span>Couldn't read Flywheel's change log (${esc(st.err)}). Query events below still come from the query threads.</span></div>` : st && st.loading ? `<div class="loading"><span class="spin"></span>Reading the change log…</div>` : "";
  return `<section class="psec"><div class="psec-h"><h4>Audit trail · ${esc(t.type === "field" ? "field " + t.label : t.label || t.type)}</h4><span style="flex:1"></span><span class="src">Flywheel change log + query events</span></div>${note}
    ${rows.length ? `<ol class="atl">${rows.map(r => r.q ? `<li class="q"><span class="d">${dt(r.at)}</span><div><b>${esc(r.what)}</b> <span class="muted">· ${esc(r.who)}</span>${r.text ? `<div class="t">${esc(r.text)}</div>` : ""}</div></li>`
      : `<li><span class="d">${dt(r.at)}</span><div><b>${esc(r.what)}</b> <span class="muted">· ${esc(r.who)}</span>${r.paths.length ? `<div class="t">${r.paths.slice(0, 6).map(p => `<span class="mono">${esc(p)}</span>`).join(", ")}${r.paths.length > 6 ? ` +${r.paths.length - 6}` : ""}</div>` : ""}${r.qp ? `<div class="t">Query records updated in custom info</div>` : ""}${r.val !== undefined ? `<div class="t">Value: <span class="mono">${esc(typeof r.val === "object" ? JSON.stringify(r.val) : String(r.val))}</span></div>` : ""}${r.reason ? `<div class="t">Reason: ${esc(typeof r.reason === "string" ? r.reason : JSON.stringify(r.reason))}</div>` : ""}<button class="lnkbtn" data-araw="${esc(a.key + "#" + r.i)}">${S.auditRaw[a.key + "#" + r.i] ? "Hide" : "Show"} raw</button>${S.auditRaw[a.key + "#" + r.i] ? `<pre>${esc(JSON.stringify(r.raw, null, 2).slice(0, 3000))}</pre>` : ""}</div></li>`).join("")}</ol>` : st && !st.loading ? `<span class="muted">No recorded changes.</span>` : ""}</section>`;
}
/* ---- object panel (subject, series, file, field) ---- */
function objPaneRaw(host) {
  const t = S.obj, s = S.subjects.find(x => x._id === S.subj), d = S.detail[S.subj] || {};
  const col = t.zid ? visitsFor(S.subj).find(c => c.z && c.z._id === t.zid) : null, z = col && col.z;
  const acq = t.type === "acquisition" ? Object.values(d.acqs || {}).flat().find(a => a._id === t.id) : t.acq ? Object.values(d.acqs || {}).flat().find(a => a._id === t.acq) : t.ctype === "acquisition" ? Object.values(d.acqs || {}).flat().find(a => a._id === t.cid) : null;
  const file = t.type === "file" && acq ? (acq.files || []).find(f => acq._id + "/" + f.name === t.id) : null;
  const crumbs = [`<button data-obj="subject|${s._id}|${esc(s.label)}">${esc(s.label)}</button>`];
  if (z) crumbs.push(`<button data-pane="${col.key}|">${esc(z.label)}</button>`);
  if (acq && t.type !== "acquisition") crumbs.push(`<button data-obj="acquisition|${acq._id}|${esc(acq.label)}|${z ? z._id : ""}">${esc(acq.label)}</button>`);
  const self = t.type === "subject" ? "" : t.type === "field" ? "Field · " + t.label : t.label;
  const nav = `<nav class="bc">${crumbs.map((c, i) => i < crumbs.length - 1 || self ? c : `<b>${esc(s.label)}</b>`).join(ic("chevron-forward", "sep"))}${self ? ic("chevron-forward", "sep") + `<b>${esc(self)}</b>` : ""}</nav>`;
  const sub = t.type === "subject" ? `Subject · ${(S.sessions.filter(x => (x.subject && x.subject._id === s._id)).length)} sessions` : t.type === "acquisition" ? `Series · ${(acq && acq.files || []).length} files` : t.type === "file" ? `File${file ? " · " + esc(file.type || "") + " · " + fmtSize(file.size) : ""}` : `Custom info field on the ${esc(t.ctype)}`;
  let body = "";
  const tab = S.ptab || "details";
  if (tab === "queries") body = queriesPanel(t);
  else if (tab === "audit") body = auditPanel(t);
  else if (t.type === "subject") { const info = (d.subject && d.subject.info) || {}; const keys = Object.keys(info).filter(k => k !== QKEY && k !== QIDX && k !== JKEY);
    body = `<section class="psec"><h4>Subject</h4><dl class="kv"><dt>Label</dt><dd>${esc(s.label)}</dd><dt>Sex</dt><dd>${esc(s.sex || "—")}</dd><dt>Sessions</dt><dd>${S.sessions.filter(x => x.subject && x.subject._id === s._id).length}</dd><dt>Custom info</dt><dd>${esc(keys.join(", ") || "—")}</dd><dt>Created</dt><dd class="mono">${dt(s.created)}</dd></dl></section>
      <section class="psec"><h4>Visits</h4>${visitsFor(S.subj).filter(c => c.z).map(c => `<div class="frow" style="border:1px solid var(--line-soft);border-radius:8px"><span>${esc(c.z.label)} <span class="muted">· ${dt(c.z.timestamp || c.z.created).slice(0, 10)}</span></span><span class="acts"><button class="ibtn" data-pane="${c.key}|">Open</button></span></div>`).join("")}</section>`; }
  else if (t.type === "acquisition") body = `<section class="psec"><h4>Files</h4>${acq ? (acq.files || []).map(f => `<div class="frow"><span class="nm">${esc(f.name)} <span class="muted" style="font-family:var(--font-ui)">· ${esc(f.type || "")} · ${fmtSize(f.size)}</span></span><span class="acts">${kebab(`file|${acq._id}/${f.name}|${f.name}|${z ? z._id : ""}|${acq._id}|${f.file_id || f._id || ""}`, "File: queries, audit trail")}</span></div>`).join("") : `<span class="muted">Loading…</span>`}</section>`;
  else if (t.type === "file") body = `<section class="psec"><h4>File</h4>${file ? `<dl class="kv"><dt>Name</dt><dd class="mono">${esc(file.name)}</dd><dt>Type</dt><dd>${esc(file.type || "—")}</dd><dt>Modality</dt><dd>${esc(file.modality || "—")}</dd><dt>Classification</dt><dd>${esc(Object.entries(file.classification || {}).map(([k, v]) => k + ": " + [].concat(v).join(", ")).join(" · ") || "—")}</dd><dt>Size</dt><dd>${fmtSize(file.size)}</dd><dt>Created</dt><dd class="mono">${dt(file.created)}</dd></dl>` : `<span class="muted">Loading…</span>`}</section>`;
  else body = `<section class="psec"><h4>Field</h4><dl class="kv"><dt>Path</dt><dd class="mono">info.${esc(t.field)}</dd><dt>On</dt><dd>${esc(t.ctype)}</dd><dt>Value now</dt><dd class="mono">${esc(String(fieldValue(t) ?? "—"))}</dd></dl></section>`;
  host.innerHTML = `<aside class="pane" role="dialog" aria-label="${esc(self || s.label)}"><header><div style="display:flex;align-items:center;gap:8px">${nav}<span style="flex:1"></span><button class="tbtn" data-act="closePane" aria-label="Close">${ic("close")}</button></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="src">${sub}</span></div></header>${ptabs(t)}<div class="body">${body}</div></aside>`;
}
