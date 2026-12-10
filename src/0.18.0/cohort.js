/* =====================================================================
   0.18.0 — Cohort overview: the page the app opens on. One screen that compares every subject in the project and
   lists the ones that need a look. Reads only what is already on the site: session dates, the DICOM header the
   File Metadata Importer wrote (file.info.header.dicom), recist_profile, and gear outputs (TotalSegmentator
   total_statistics.json and lung_nodules_statistics.json; which gears ran). GET only.
   ===================================================================== */
const COH = { state: "idle", rows: {}, jobs: null, done: 0, n: 0, t0: 0, ms: 0, organMetric: "vol", err: null };
const COH_ORGANS = [["liver", "Liver"], ["spleen", "Spleen"], ["kidneys", "Kidneys"], ["lungs", "Lungs"], ["heart", "Heart"], ["aorta", "Aorta"], ["vertebrae_L1", "L1 vertebra"]];
const COH_LOBES = ["lung_upper_lobe_left", "lung_lower_lobe_left", "lung_upper_lobe_right", "lung_middle_lobe_right", "lung_lower_lobe_right"];
const COH_GEARS = [["meta", "Metadata", "File Metadata Importer (DICOM header on the CT file)"], ["cls", "Classifier", "File Classifier"], ["thumb", "Thumbnails", "session-thumbnails"], ["tsTotal", "Organs", "TotalSegmentator total (total_statistics.json)"], ["tsNod", "Nodules", "TotalSegmentator lung_nodules (lung_nodules_statistics.json)"], ["recist", "RECIST pipeline", "recist-pipeline"], ["rad", "Radiomics", "pyradiomics-multilabel (baseline only)"]];
const isDemo = () => !!window.SVH_DEMO;
const median = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!b.length) return null; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const dayOf = iso => Math.floor(Date.parse(String(iso || "").slice(0, 10) + "T00:00:00Z") / 864e5);
const shortL = l => String(l || "").replace("ACRIN-NSCLC-FDG-PET-", "ACRIN-");
const fmt = (v, d) => v == null || !isFinite(v) ? "—" : (+v).toFixed(d == null ? 0 : d);

async function cohBlobJson(an, name) {
  const f = (an.files || []).find(x => x.name === name); if (!f) return null;
  const ref = { ...f, file_id: f.file_id || f._id, parent_ref: { type: "analysis", id: an._id }, parents: { ...(an.parents || {}), analysis: an._id } };
  try { return JSON.parse(await (await sdk(`SDK getFileBlob ${name} (${an._id.slice(-6)})`, () => S.ext.getFileBlob(ref))).text()); } catch (e) { return null; }
}
/* The analyses list may carry job as an id or without a state: only an explicit non-complete state counts as not done. */
const anDone = an => { const st = an.job && typeof an.job === "object" ? an.job.state : null; return !st || st === "complete"; };
const newestWith = (ans, name) => ans.filter(a => anDone(a) && (a.files || []).some(f => f.name === name)).sort((a, b) => String(b.created).localeCompare(String(a.created)))[0] || null;

async function cohLoadSubject(s) {
  const sess = subjSessions(s._id), visits = [];
  const t0d = sess.length ? dayOf(sess[0].timestamp || sess[0].created) : 0;
  for (const z of sess) {
    const v = { z, label: z.label, date: String(z.timestamp || z.created || "").slice(0, 10), day: dayOf(z.timestamp || z.created) - t0d, ct: null, g: {} };
    const acqs = listOf(await api(`/api/sessions/${z._id}/acquisitions`, null, { soft: true }));
    const ct = acqs.find(a => (a.files || []).some(f => /^ct$/i.test(f.modality || ""))) || acqs[0];
    const sAn = listOf(await anList("sessions", z._id));
    if (ct) {
      const full = await api(`/api/acquisitions/${ct._id}`, null, { soft: true });
      const f = ((full && full.files) || ct.files || []).find(x => /^ct$/i.test(x.modality || "") || x.type === "dicom") || {};
      const h = ((f.info || {}).header || {}).dicom || null, rp = (f.info || {}).recist_profile || {};
      const k = h && h.ConvolutionKernel;
      v.ct = h ? { scanner: [h.Manufacturer, h.ManufacturerModelName].filter(Boolean).join(" ").replace(/MEDICAL SYSTEMS/i, "").replace(/\s+/g, " ").trim() || null,
        thk: +h.SliceThickness || null, kvp: +h.KVP || null, ma: +h.XRayTubeCurrent || null, kernel: Array.isArray(k) ? k.join("\\") : (k || null),
        contrast: h.ContrastBolusAgent ? "Yes" : "No", age: parseInt(h.PatientAge, 10) || null, sex: h.PatientSex || null, weight: +h.PatientWeight || null,
        study: h.StudyDescription || "", lungMm: +rp.lung_mm || null } : { noHeader: true, lungMm: +rp.lung_mm || null };
      const tags = f.tags || [];
      v.g.meta = h ? "ok" : "missing"; v.g.cls = tags.includes("file-classifier") || Object.keys(f.classification || {}).length ? "ok" : "missing";
      const aAn = listOf(await anList("acquisitions", ct._id));
      v.g.recist = aAn.some(a => anDone(a) && (a.gear_info || {}).name === "recist-pipeline") || tags.includes("recist-pipeline-done") ? "ok" : tags.includes("recist-pipeline-failed") ? "failed" : "missing";
    }
    v.g.thumb = sAn.some(a => anDone(a) && (a.gear_info || {}).name === "session-thumbnails") ? "ok" : "missing";
    const tot = newestWith(sAn, "total_statistics.json"), nod = newestWith(sAn, "lung_nodules_statistics.json");
    v.g.tsTotal = tot ? "ok" : "missing"; v.g.tsNod = nod ? "ok" : "missing";
    v.g.rad = sAn.some(a => anDone(a) && (a.files || []).some(f => /organ[_-]?radiomics[^/]*\.json$/i.test(f.name))) ? "ok" : v === visits[0] || !visits.length ? "missing" : "na";
    if (tot) { const j = await cohBlobJson(tot, "total_statistics.json"); if (j) v.organs = cohOrgans(j); }
    if (nod) { const j = await cohBlobJson(nod, "lung_nodules_statistics.json"); const o = j && (j.lung_nodules || j.lung_nodule); if (o && isFinite(+o.volume)) v.nodMl = +o.volume / 1000; }
    visits.push(v);
  }
  visits.forEach((v, i) => { if (i > 0 && v.g.rad === "missing") v.g.rad = "na"; });
  return { s, visits };
}
function cohOrgans(j) {
  const o = {}, g = k => j[k] && isFinite(+j[k].volume) ? j[k] : null;
  const one = k => { const x = g(k); return x ? { vol: +x.volume / 1000, hu: +x.intensity, cut: !(+x.volume > 0) } : null; };
  ["liver", "spleen", "heart", "aorta", "vertebrae_L1"].forEach(k => { const x = one(k); if (x) o[k] = x; });
  const sum = (keys, key) => { const xs = keys.map(g); if (xs.some(x => !x)) return null; if (xs.some(x => !(+x.volume > 0))) return { vol: 0, hu: 0, cut: true }; const V = xs.reduce((m, x) => m + +x.volume, 0); return { vol: V / 1000, hu: xs.reduce((m, x) => m + +x.volume * +x.intensity, 0) / V, cut: false }; };
  const kd = sum(["kidney_left", "kidney_right"]); if (kd) o.kidneys = kd;
  const lg = sum(COH_LOBES); if (lg) o.lungs = lg;
  return o;
}
async function loadCohort(force) {
  if (COH.state === "loading" || (COH.state === "ready" && !force)) return;
  Object.assign(COH, { state: "loading", rows: {}, done: 0, n: S.subjects.length, t0: performance.now(), err: null });
  if (force) Object.keys(AN_LISTS).forEach(k => delete AN_LISTS[k]);
  render();
  api("/api/jobs", { filter: `parents.project=${S.projectId}`, limit: 1000, sort: "created:desc" }, { soft: true }).then(r => { COH.jobs = r ? listOf(r) : null; if (S.view === "cohort") render(); });
  const ids = S.subjects.slice(); let k = 0, last = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (k < ids.length) {
      const s = ids[k++];
      try { COH.rows[s._id] = await cohLoadSubject(s); } catch (e) { COH.rows[s._id] = { s, visits: [], err: String(e && e.message || e) }; }
      COH.done++;
      if (S.view === "cohort" && Date.now() - last > 700) { last = Date.now(); render(); }
    }
  }));
  COH.state = "ready"; COH.ms = Math.round(performance.now() - COH.t0); cohDerive(); if (S.view === "cohort") render();
}

/* ---------- derive metrics and flags ---------- */
/* Robust z with a floor on the spread, so a tight cohort doesn't turn small differences into huge scores. */
function rz(vals, floor) { const xs = vals.filter(v => v != null && isFinite(v)); if (xs.length < 5) return () => null; const m = median(xs); const sd = Math.max(median(xs.map(v => Math.abs(v - m))) * 1.4826 || 0, floor(m)); return v => v == null || !sd ? null : (v - m) / sd; }
function cohDerive() {
  const R = Object.values(COH.rows).filter(r => r.visits && r.visits.length);
  R.forEach(r => {
    const V = r.visits, gaps = V.slice(1).map((v, i) => v.day - V[i].day), b = V[0];
    r.follow = V.length > 1 ? V[V.length - 1].day : 0; r.gaps = gaps; r.maxGap = gaps.length ? Math.max(...gaps) : null; r.minGap = gaps.length ? Math.min(...gaps) : null;
    const ctV = V.filter(v => v.ct && !v.ct.noHeader);
    r.demo = ctV.length ? { age: ctV[0].ct.age, sex: ctV[0].ct.sex, weight: ctV[0].ct.weight } : {};
    r.scanners = [...new Set(ctV.map(v => v.ct.scanner).filter(Boolean))]; r.kernels = [...new Set(ctV.map(v => v.ct.kernel).filter(Boolean))];
    r.thks = ctV.map(v => v.ct.thk).filter(Boolean); r.contrasts = [...new Set(ctV.map(v => v.ct.contrast))];
    const nb = b.nodMl, nl = [...V].reverse().find(v => v !== b && v.nodMl != null && !(v.ct && v.ct.lungMm != null && v.ct.lungMm < 150));
    r.nodBase = nb; r.nodLast = nl ? nl.nodMl : null; r.nodLastV = nl || null;
    r.nodPct = nb != null && nb >= 1 && nl ? (nl.nodMl - nb) / nb * 100 : null;
    r.base = b.organs || null;
    r.flags = [];
  });
  /* organ outliers at baseline, robust z across the cohort, organs cut off by the scan edge excluded */
  const Z = {};
  /* Density is compared only among baselines with the same contrast state (contrast lifts organ HU by tens of units). */
  const cgrp = r => { const v = r.visits[0]; return v && v.ct && v.ct.contrast ? v.ct.contrast : "?"; };
  COH_ORGANS.forEach(([k]) => {
    Z[k + "vol"] = rz(R.map(r => r.base && r.base[k] && !r.base[k].cut ? r.base[k].vol : null), m => Math.abs(m) * 0.1);
    ["Yes", "No", "?"].forEach(g => { Z[k + "hu" + g] = rz(R.filter(r => cgrp(r) === g).map(r => r.base && r.base[k] && !r.base[k].cut ? r.base[k].hu : null), () => 10); });
  });
  R.forEach(r => { r.z = {}; COH_ORGANS.forEach(([k]) => { const o = r.base && r.base[k]; r.z[k] = o && !o.cut ? { vol: Z[k + "vol"](o.vol), hu: Z[k + "hu" + cgrp(r)](o.hu) } : null; }); });
  /* same visit dates as another subject -> likely a copy */
  const sig = new Map(); R.forEach(r => { const k = r.visits.map(v => v.date).join("|"); if (r.visits.length > 1) sig.set(k, (sig.get(k) || []).concat([r])); });
  const jobsBySubj = new Map(); (COH.jobs || []).forEach(j => { const sid = (j.parents || {}).subject; if (sid) jobsBySubj.set(sid, (jobsBySubj.get(sid) || []).concat([j])); });
  const thkMed = median(R.flatMap(r => r.thks));
  R.forEach(r => {
    const F = (sev, cat, text, why) => r.flags.push({ sev, cat, text, why });
    const dup = (sig.get(r.visits.map(v => v.date).join("|")) || []).filter(x => x !== r);
    if (dup.length) F("bad", "Data", `Same visit dates as ${dup.map(x => x.s.label).join(", ")}`, "Every scan date matches another subject. Usually a copy or test subject; it would be counted twice in cohort numbers.");
    if (r.visits.length < 2) F("warn", "Timeline", "Only one scan", "No follow-up, so no change can be measured.");
    if (r.minGap != null && r.minGap <= 2) F("warn", "Timeline", `Two scans ${r.minGap} day${r.minGap === 1 ? "" : "s"} apart`, "A repeat or same-week scan. Pick one before comparing timepoints.");
    if (r.maxGap != null && r.maxGap > 120) F("info", "Timeline", `${r.maxGap}-day gap between scans`, "Longest interval is over 120 days.");
    r.visits.forEach(v => { if (v.ct && v.ct.lungMm != null && v.ct.lungMm < 150) F("warn", "Scan", `${v.label}: chest only partly covered (${fmt(v.ct.lungMm)} mm of lung)`, "From recist_profile.lung_mm. Lesions above this range are not in the scan, so this visit is left out of the nodule change."); });
    if (r.thks.length && Math.max(...r.thks) >= Math.max(5, (thkMed || 0) * 1.5)) F("warn", "Scan", `${fmt(Math.max(...r.thks), 1)} mm slices`, `Cohort median is ${fmt(thkMed, 2)} mm. Thick slices blur small nodules and change volume measurements.`);
    else if (r.thks.length > 1 && Math.max(...r.thks) / Math.min(...r.thks) >= 1.5) F("warn", "Scan", `Slice thickness changes ${fmt(Math.min(...r.thks), 1)}–${fmt(Math.max(...r.thks), 1)} mm`, "Measurements across these visits are less comparable.");
    if (r.kernels.length > 1) F("info", "Scan", `Kernel changes (${r.kernels.join(" → ")})`, "A sharper kernel raises texture and HU noise; compare density and radiomics across visits with care.");
    if (r.scanners.length > 1) F("info", "Scan", `Scanner changes (${r.scanners.join(" → ")})`, "Different scanners between visits.");
    if (r.contrasts.length > 1) F("info", "Scan", "Contrast differs between visits", "HU values of organs and lesions are not comparable across these visits.");
    if (r.nodPct != null && r.nodPct >= 20) F("bad", "Tumour", `Nodule volume +${fmt(r.nodPct)}% since baseline`, "TotalSegmentator lung_nodules volume, baseline to latest usable scan. Not a RECIST read.");
    COH_ORGANS.forEach(([k, L]) => { const z = r.z[k]; if (!z) return; [["vol", "volume"], ["hu", "density"]].forEach(([m, w]) => { const v = z[m]; if (v != null && Math.abs(v) >= 3) F(Math.abs(v) >= 4 ? "bad" : "warn", "Anatomy", `${L} ${w} ${v > 0 ? "high" : "low"} (${v > 0 ? "+" : ""}${fmt(v, 1)} SD)`, `Baseline ${L.toLowerCase()} ${w} ${fmt(r.base[k][m], m === "vol" ? 0 : 0)} ${m === "vol" ? "mL" : "HU"} vs the cohort median. Robust z (median and MAD).`); }); });
    const js = jobsBySubj.get(r.s._id) || [], open = typeof openFail === "function" ? openFail(js) : js.filter(j => j.state === "failed");
    if (open.length) F("bad", "Pipeline", `${plural(open.length, "failed gear job")} (${[...new Set(open.map(j => (j.gear_info || {}).name))].join(", ")})`, "Failed and not fixed by a later run.");
    const miss = COH_GEARS.filter(([g]) => r.visits.some(v => v.g[g] === "missing")).map(x => x[1]);
    if (miss.length) F("info", "Pipeline", `Missing output: ${miss.join(", ")}`, "At least one visit has no output from these gears.");
    r.score = r.flags.reduce((m, f) => m + ({ bad: 10, warn: 3, info: 1 }[f.sev] || 0), 0);
  });
}

/* ---------- render ---------- */
function cohTip(t) { return esc(t).replace(/\n/g, "&#10;"); }
function cohortPage() {
  const P = S.project || {}, R = Object.values(COH.rows).filter(r => r.visits && r.visits.length);
  const loading = COH.state !== "ready";
  const head = `<section class="shead"><div class="idblock"><div class="eyebrow">${esc(P.label || "")} · cohort</div>
      <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"><h1>Cohort overview</h1></div>
      <div class="facts"><span>${plural(S.subjects.length, "subject")}</span><span>${plural(S.sessions.length, "session")}</span><span>Compares every subject and lists the ones that need a look</span></div></div>
    <div class="hright"><div class="hactions">
      <span class="badge-live ${isDemo() ? "demo" : S.stale ? "stale" : ""}"><i></i>${isDemo() ? "Demo" : S.stale ? "Stale" : "Live"}${isDemo() ? "" : " · " + (S.updated ? S.updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "")}</span>
      <button class="btn" data-coh="refresh">${ic("rotate-refresh")}Refresh</button>
    </div></div></section>`;
  if (loading) return head + `<div class="card"><div class="card-b"><div class="loading" style="padding:24px 0"><span class="spin"></span>Reading ${COH.done} of ${COH.n} subjects: scan headers, gear outputs, jobs…</div><div class="cohbar"><i style="width:${COH.n ? Math.round(COH.done / COH.n * 100) : 0}%"></i></div></div></div>`;
  if (!R.length) return head + `<div class="card"><div class="empty-big">No sessions to compare yet.</div></div>`;
  const ctN = R.reduce((m, r) => m + r.visits.filter(v => v.ct).length, 0), fol = median(R.filter(r => r.visits.length > 1).map(r => r.follow));
  const gapMed = median(R.flatMap(r => r.gaps)), flagged = R.filter(r => r.flags.some(f => f.sev !== "info")).length;
  const cov = (g, all) => { const vs = R.flatMap(r => r.visits).filter(v => v.g[g] && v.g[g] !== "na"); return vs.length ? Math.round(vs.filter(v => v.g[g] === "ok").length / vs.length * 100) : null; };
  const ages = R.map(r => r.demo.age).filter(Boolean), sexes = R.map(r => r.demo.sex).filter(Boolean);
  const tiles = [
    ["Subjects", R.length, `${sexes.filter(x => x === "F").length} F · ${sexes.filter(x => x === "M").length} M · age ${ages.length ? Math.min(...ages) + "–" + Math.max(...ages) : "—"}`, ""],
    ["CT scans", ctN, `${fmt(ctN / R.length, 1)} per subject · ${new Set(R.flatMap(r => r.scanners)).size} scanner models`, ""],
    ["Median follow-up", fol == null ? "—" : fol + " d", `median ${fmt(gapMed)} d between scans`, ""],
    ["Organ output", cov("tsTotal") == null ? "—" : cov("tsTotal") + "%", `of visits · nodules ${cov("tsNod")}% · RECIST ${cov("recist")}%`, cov("tsTotal") === 100 ? "ok" : ""],
    ["Need a look", flagged, `subjects with a warning · ${R.reduce((m, r) => m + r.flags.length, 0)} findings`, flagged ? "warn" : "ok"]
  ];
  const kpis = `<section class="kpis">${tiles.map(([l, v, sub, tone]) => `<div class="kpi ${tone}"><span class="kl">${esc(l)}</span><span class="kv2">${esc(String(v))}</span><span class="ks">${esc(sub)}</span></div>`).join("")}</section>`;
  const demoNote = isDemo() ? `<div class="an-note"><b>Demo data.</b> Synthetic values shaped like the Lung Cancer Immunotherapy project on r6nvg8 (same subjects and visit dates). No number here is a measurement.</div>` : "";
  return head + demoNote + kpis +
    `<div class="cohgrid">${cohFlags(R)}${cohTimeline(R)}</div>
     <div class="cohgrid">${cohWaterfall(R)}${cohScan(R)}</div>
     ${cohOrgansCard(R)}
     ${cohCoverage(R)}
     <div class="src" style="margin:4px 2px 24px">Read ${R.length} subjects in ${fmt(COH.ms / 1000, 1)} s · sources: session dates; DICOM header (File Metadata Importer); recist_profile; TotalSegmentator total_statistics.json and lung_nodules_statistics.json; analyses and jobs. Research use only.</div>`;
}
const SEV_IC = { bad: "warning", warn: "warning-circle", info: "information-circle" };
function cohFlags(R) {
  const rows = R.filter(r => r.flags.length).sort((a, b) => b.score - a.score || a.s.label.localeCompare(b.s.label));
  const body = rows.map(r => `<button class="cohflag" data-csubj="${r.s._id}"><span class="lbl">${esc(shortL(r.s.label))}</span><span class="fls">${r.flags.sort((a, b) => ({ bad: 0, warn: 1, info: 2 })[a.sev] - ({ bad: 0, warn: 1, info: 2 })[b.sev]).slice(0, 4).map(f => `<span class="cf ${f.sev}" title="${cohTip(f.cat + ": " + f.why)}">${ic(SEV_IC[f.sev])}${esc(f.text)}</span>`).join("")}${r.flags.length > 4 ? `<span class="muted" style="font-size:12px">+${r.flags.length - 4} more</span>` : ""}</span></button>`).join("");
  return `<div class="card"><div class="card-h"><h3>Needs a look</h3><span class="src">${rows.length} of ${R.length} subjects · worst first · click to open</span></div><div class="cohflags">${body || `<div class="empty-big">Nothing stands out.</div>`}</div></div>`;
}
function cohTimeline(R) {
  const rows = R.slice().sort((a, b) => a.s.label.localeCompare(b.s.label, undefined, { numeric: true }));
  const maxD = Math.max(30, ...rows.map(r => r.follow)), W = 560, L = 150, rh = 22, H = rows.length * rh + 34, X = d => L + (W - L - 16) * d / maxD;
  const ticks = []; const step = maxD > 300 ? 90 : maxD > 120 ? 30 : 14; for (let d = 0; d <= maxD; d += step) ticks.push(d);
  let g = ticks.map(d => `<line x1="${X(d)}" x2="${X(d)}" y1="6" y2="${H - 26}" class="grid"/><text x="${X(d)}" y="${H - 10}" class="ax" text-anchor="middle">${d}</text>`).join("");
  rows.forEach((r, i) => {
    const y = 16 + i * rh, flagged = new Set(r.flags.filter(f => f.cat === "Timeline" || f.cat === "Scan").map(f => f.text.split(":")[0]));
    g += `<text x="${L - 8}" y="${y + 4}" class="rl" text-anchor="end" data-csubj="${r.s._id}">${esc(r.s.label.replace("ACRIN-NSCLC-FDG-PET-", "ACRIN-"))}</text>`;
    g += `<line x1="${X(0)}" x2="${X(r.follow)}" y1="${y}" y2="${y}" class="sw"/>`;
    r.visits.forEach((v, j) => { const bad = (v.ct && v.ct.lungMm != null && v.ct.lungMm < 150) || flagged.has(v.label) || (j > 0 && v.day - r.visits[j - 1].day <= 2);
      g += `<circle cx="${X(v.day)}" cy="${y}" r="5" class="pt ${bad ? "bad" : j === 0 ? "base" : ""}"><title>${esc(r.s.label)} · ${esc(v.label)}\nDay ${v.day} · ${esc(v.date)}${v.ct && v.ct.thk ? `\n${fmt(v.ct.thk, 2)} mm · ${esc(v.ct.kernel || "")} · ${esc(v.ct.scanner || "")}` : ""}${v.ct && v.ct.lungMm ? `\nLung coverage ${fmt(v.ct.lungMm)} mm` : ""}</title></circle>`; });
  });
  return `<div class="card"><div class="card-h"><h3>Scans per subject, days from baseline</h3><span class="src"><span class="lg"><i class="pt base"></i>Baseline</span><span class="lg"><i class="pt"></i>Follow-up</span><span class="lg"><i class="pt bad"></i>Flagged scan</span></span></div><div class="card-b"><svg class="cohsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scan timeline per subject">${g}</svg></div></div>`;
}
function cohWaterfall(R) {
  const rows = R.filter(r => r.nodPct != null).sort((a, b) => b.nodPct - a.nodPct), skip = R.filter(r => r.nodPct == null);
  const W = 560, H = 250, T = 26, B = 40, lim = Math.min(110, Math.max(60, ...rows.map(r => Math.abs(r.nodPct))) * 1.1), cap = p => Math.max(-lim, Math.min(lim, p)), Y = p => T + (H - T - B) * (lim - p) / (2 * lim), bw = Math.min(26, (W - 60) / Math.max(rows.length, 1) - 4);
  let g = [-30, 0, 20].map(p => `<line x1="40" x2="${W - 4}" y1="${Y(p)}" y2="${Y(p)}" class="${p ? "ref" : "zero"}"/><text x="36" y="${Y(p) + 4}" class="ax" text-anchor="end">${p > 0 ? "+" : ""}${p}%</text>`).join("");
  rows.forEach((r, i) => { const x = 48 + i * (bw + 4), y0 = Y(0), y1 = Y(cap(r.nodPct)), over = Math.abs(r.nodPct) > lim, cl = r.nodPct >= 20 ? "up" : r.nodPct <= -30 ? "down" : "flat";
    g += `<rect x="${x}" y="${Math.min(y0, y1)}" width="${bw}" height="${Math.max(2, Math.abs(y1 - y0))}" rx="3" class="wf ${cl}" data-csubj="${r.s._id}"><title>${esc(r.s.label)}\n${r.nodPct > 0 ? "+" : ""}${fmt(r.nodPct)}% · ${fmt(r.nodBase, 1)} → ${fmt(r.nodLast, 1)} mL\nBaseline → ${esc(r.nodLastV ? r.nodLastV.label : "")} (day ${r.nodLastV ? r.nodLastV.day : ""})</title></rect>`;
    if (over) g += `<text x="${x + bw / 2}" y="${(r.nodPct > 0 ? y1 - 4 : y1 + 12)}" class="ax sm" text-anchor="middle">${r.nodPct > 0 ? "+" : ""}${fmt(r.nodPct)}%</text>`;
    g += `<text x="${x + bw / 2}" y="${H - B + 12}" class="ax sm" text-anchor="end" transform="rotate(-50 ${x + bw / 2} ${H - B + 12})">${esc(r.s.label.replace("ACRIN-NSCLC-FDG-PET-", "A-").replace("PD-1-Lung-000", "P-"))}</text>`; });
  return `<div class="card"><div class="card-h"><h3>Lung nodule volume, change from baseline</h3><span class="src">TotalSegmentator lung_nodules · latest usable scan · not a RECIST read</span></div><div class="card-b"><svg class="cohsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Waterfall of nodule volume change">${g}</svg>
    <div class="src">Lines at +20% and −30% are for orientation only (RECIST uses diameters, not volume). ${skip.length ? `Not shown: ${skip.map(r => esc(r.s.label)).join(", ")} (baseline under 1 mL or no follow-up output).` : ""}</div></div></div>`;
}
function cohScan(R) {
  const rows = R.slice().sort((a, b) => a.s.label.localeCompare(b.s.label, undefined, { numeric: true }));
  const cnt = a => { const m = new Map(); a.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((x, y) => y[1] - x[1]); };
  const allV = R.flatMap(r => r.visits).filter(v => v.ct && !v.ct.noHeader);
  const chips = (label, arr) => `<div class="scanrow"><span class="kl">${label}</span>${cnt(arr).map(([k, n]) => `<span class="pill">${esc(String(k))} <b>${n}</b></span>`).join("")}</div>`;
  const tr = rows.map(r => { const th = r.thks, ch = r.flags.filter(f => f.cat === "Scan").length;
    return `<tr data-csubj="${r.s._id}" class="${ch ? "hl" : ""}"><td class="mono">${esc(r.s.label.replace("ACRIN-NSCLC-FDG-PET-", "ACRIN-"))}</td><td>${esc(r.scanners.join(" → ") || "—")}</td><td class="num">${th.length ? (Math.min(...th) === Math.max(...th) ? fmt(th[0], 2) : fmt(Math.min(...th), 1) + "–" + fmt(Math.max(...th), 1)) : "—"}</td><td>${esc(r.kernels.join(" → ") || "—")}</td><td>${esc(r.contrasts.length > 1 ? "Mixed" : r.contrasts[0] || "—")}</td><td class="num">${(l => l.length ? fmt(Math.min(...l)) : "—")(r.visits.map(v => v.ct && v.ct.lungMm).filter(Boolean))}</td></tr>`; }).join("");
  return `<div class="card"><div class="card-h"><h3>How the scans were taken</h3><span class="src">DICOM header · ${allV.length} CT scans</span></div><div class="card-b">
    ${chips("Scanner", allV.map(v => v.ct.scanner || "?"))}${chips("Slice mm", allV.map(v => fmt(v.ct.thk, 2)))}${chips("kVp", allV.map(v => v.ct.kvp || "?"))}${chips("Contrast", allV.map(v => v.ct.contrast))}
    <div class="tw" style="margin-top:10px;max-height:300px;overflow:auto"><table class="cohtab"><thead><tr><th>Subject</th><th>Scanner</th><th class="num">Slice mm</th><th>Kernel</th><th>Contrast</th><th class="num" title="Shortest lung coverage across visits (recist_profile.lung_mm)">Lung mm</th></tr></thead><tbody>${tr}</tbody></table></div>
    <div class="src">Highlighted rows change scanner, kernel, thickness or contrast between visits, or miss part of the chest.</div></div></div>`;
}
function cohOrgansCard(R) {
  const m = COH.organMetric, rows = R.slice().sort((a, b) => a.s.label.localeCompare(b.s.label, undefined, { numeric: true }));
  const col = z => { if (z == null || Math.abs(z) < 2) return "transparent"; const t = Math.sign(z) * Math.min(1, (Math.abs(z) - 1.5) / 2.5); return t >= 0 ? `rgba(215,61,61,${(0.08 + 0.72 * t).toFixed(2)})` : `rgba(27,104,250,${(0.08 + 0.72 * -t).toFixed(2)})`; };
  const head = COH_ORGANS.map(([, L]) => `<th class="num">${L}</th>`).join("");
  const body = rows.map(r => `<tr data-csubj="${r.s._id}"><td class="mono">${esc(r.s.label.replace("ACRIN-NSCLC-FDG-PET-", "ACRIN-"))}</td>${COH_ORGANS.map(([k, L]) => { const o = r.base && r.base[k], z = r.z && r.z[k] ? r.z[k][m] : null;
    if (!o) return `<td class="num muted">—</td>`; if (o.cut) return `<td class="num muted" title="Cut off by the scan edge (TotalSegmentator reports 0)">cut</td>`;
    return `<td class="num hm ${z != null && Math.abs(z) >= 3 ? "out" : ""}" style="background:${col(z)}" title="${esc(L)} ${m === "vol" ? fmt(o.vol) + " mL" : fmt(o.hu) + " HU"} · ${z == null ? "" : (z > 0 ? "+" : "") + fmt(z, 1) + " SD from cohort median"}">${m === "vol" ? fmt(o.vol) : fmt(o.hu)}</td>`; }).join("")}</tr>`).join("");
  return `<div class="card"><div class="card-h"><h3>Baseline organs compared with the cohort</h3><span class="src" style="display:flex;gap:8px;align-items:center">TotalSegmentator total_statistics.json ·
      <span class="seg"><button class="${m === "vol" ? "on" : ""}" data-coh="om:vol">Volume mL</button><button class="${m === "hu" ? "on" : ""}" data-coh="om:hu">Density HU</button></span></span></div>
    <div class="card-b"><div class="tw"><table class="cohtab heat"><thead><tr><th>Subject</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
    <div class="src" style="margin-top:8px"><span class="lg"><i style="background:rgba(27,104,250,.7)"></i>below cohort</span><span class="lg"><i style="background:rgba(215,61,61,.7)"></i>above cohort</span> Shaded when 2 SD or more from the cohort median (robust z, median and MAD). Density is compared only with scans of the same contrast state; bold = 3 SD or more. Kidneys and lungs are summed left + right / five lobes. Low liver HU can mean fatty liver; low L1 HU can mean low bone density. Observations for review, not diagnoses.</div></div></div>`;
}
function cohCoverage(R) {
  const rows = R.slice().sort((a, b) => a.s.label.localeCompare(b.s.label, undefined, { numeric: true }));
  const cell = (r, g) => { const vs = r.visits.filter(v => v.g[g] && v.g[g] !== "na"), ok = vs.filter(v => v.g[g] === "ok").length, n = vs.length;
    if (!n) return `<td class="cov na">—</td>`; const cl = ok === n ? "ok" : ok === 0 ? "no" : "part";
    return `<td class="cov ${cl}" title="${esc(r.s.label)} · ${ok} of ${n} visits have output${ok < n ? "\nMissing: " + esc(vs.filter(v => v.g[g] !== "ok").map(v => v.label).join(", ")) : ""}">${ok}/${n}</td>`; };
  const jobs = COH.jobs || [], failBy = new Map(); (typeof openFail === "function" ? (() => { const by = new Map(); jobs.forEach(j => { const s = (j.parents || {}).subject; by.set(s, (by.get(s) || []).concat([j])); }); return [...by.values()].flatMap(openFail); })() : jobs.filter(j => j.state === "failed")).forEach(j => failBy.set((j.parents || {}).subject, (failBy.get((j.parents || {}).subject) || 0) + 1));
  const body = rows.map(r => `<tr data-csubj="${r.s._id}"><td class="mono">${esc(r.s.label.replace("ACRIN-NSCLC-FDG-PET-", "ACRIN-"))}</td>${COH_GEARS.map(([g]) => cell(r, g)).join("")}<td class="cov ${failBy.get(r.s._id) ? "no" : "ok"}">${failBy.get(r.s._id) || 0}</td></tr>`).join("");
  return `<div class="card"><div class="card-h"><h3>Pipeline coverage</h3><span class="src">Visits with output from each gear · ${COH.jobs ? plural(jobs.length, "job") + " in this project" : "jobs not readable"}</span></div><div class="card-b"><div class="tw"><table class="cohtab"><thead><tr><th>Subject</th>${COH_GEARS.map(([, L, t]) => `<th class="num" title="${esc(t)}">${L}</th>`).join("")}<th class="num" title="Failed jobs not fixed by a later run">Open failures</th></tr></thead><tbody>${body}</tbody></table></div></div></div>`;
}

/* ---------- wiring into the existing app ---------- */
(function () {
  const css = `.cohgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}@media(max-width:1100px){.cohgrid{grid-template-columns:1fr}}
  .cohbar{height:6px;border-radius:3px;background:var(--separations-base);overflow:hidden}.cohbar i{display:block;height:100%;background:var(--primary-base);transition:width .3s}
  .badge-live.demo{border-color:var(--secondary-border);color:var(--secondary-base)}.badge-live.demo i{background:var(--secondary-base)}
  .cohflags{max-height:420px;overflow:auto;padding:4px 0}.cohflag{display:grid;grid-template-columns:118px 1fr;gap:10px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--separations-base);background:transparent;padding:9px 16px;color:var(--typography-base);cursor:pointer;font:inherit}.cohflag:hover{background:var(--primary-hover)}
  .cohflag .lbl{font-family:var(--mono,ui-monospace,monospace);font-size:12.5px;padding-top:2px}.cohflag .fls{display:flex;flex-wrap:wrap;gap:6px}
  .cf{display:inline-flex;align-items:center;gap:5px;font-size:12px;padding:2px 8px;border-radius:12px;border:1px solid var(--separations-border);color:var(--typography-base)}.cf .vi{font-size:13px}
  .cf.bad{border-color:var(--red-border)}.cf.bad .vi{color:var(--red-base)}.cf.warn{border-color:var(--orange-border)}.cf.warn .vi{color:var(--orange-base)}.cf.info .vi{color:var(--typography-muted)}
  .cohsvg{width:100%;height:auto;display:block}.cohsvg .grid{stroke:var(--separations-base);stroke-width:1}.cohsvg .ax{fill:var(--typography-muted);font-size:11px}.cohsvg .ax.sm{font-size:10px}.cohsvg .rl{fill:var(--typography-base);font-size:11.5px;cursor:pointer;font-family:ui-monospace,monospace}
  .cohsvg .sw{stroke:var(--slate-border);stroke-width:2}.cohsvg .pt{fill:var(--slate-base);stroke:var(--card-background);stroke-width:2}.cohsvg .pt.base{fill:var(--primary-base)}.cohsvg .pt.bad{fill:var(--orange-base)}
  .cohsvg .zero{stroke:var(--typography-muted);stroke-width:1}.cohsvg .ref{stroke:var(--typography-light);stroke-dasharray:3 4}.cohsvg .wf{cursor:pointer}.cohsvg .wf.up{fill:var(--red-base)}.cohsvg .wf.down{fill:var(--green-base)}.cohsvg .wf.flat{fill:var(--slate-base)}
  .lg{display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:12px}.lg i{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--slate-base)}.lg i.pt.base{background:var(--primary-base)}.lg i.pt.bad{background:var(--orange-base)}
  .scanrow{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}.scanrow .kl{width:70px;font-size:12px;color:var(--typography-muted)}.scanrow .pill b{font-weight:600;margin-left:4px}
  .cohtab{width:100%;border-collapse:collapse;font-size:12.5px}.cohtab th{text-align:left;font-weight:500;color:var(--typography-muted);padding:6px 8px;border-bottom:1px solid var(--separations-base);position:sticky;top:0;background:var(--card-background)}.cohtab td{padding:5px 8px;border-bottom:1px solid var(--separations-base)}.cohtab .num{text-align:right}
  .cohtab tr[data-csubj]{cursor:pointer}.cohtab tr[data-csubj]:hover td{background:var(--primary-hover)}.cohtab tr.hl td:first-child{box-shadow:inset 3px 0 0 var(--orange-base)}
  .cohtab.heat td.hm{font-variant-numeric:tabular-nums}.cohtab.heat td.out{font-weight:700}
  .cov{text-align:center !important;font-variant-numeric:tabular-nums}.cov.ok{color:var(--green-base)}.cov.part{color:var(--orange-base);font-weight:600}.cov.no{color:var(--red-base);font-weight:600}.cov.na{color:var(--typography-light)}
  .seg{display:inline-flex;border:1px solid var(--separations-border);border-radius:6px;overflow:hidden}.seg button{border:0;background:transparent;color:var(--typography-muted);padding:3px 10px;font:inherit;font-size:12px;cursor:pointer}.seg button.on{background:var(--primary-base);color:#fff}
  .srow.cohrow{margin-bottom:6px;border:1px solid var(--separations-border)}.srow.cohrow .lbl{font-family:inherit;font-weight:500;display:flex;align-items:center;gap:8px}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  const _render = render, _renderSide = renderSide;
  render = function () {
    if (S.view == null) S.view = (S.opener && S.opener.container_type === "subject") || S.wantLabel ? "subject" : "cohort";
    if (S.view === "cohort" && S.project && !S.error) {
      renderSide();
      document.getElementById("view").innerHTML = cohortPage();
      if (COH.state === "idle" && S.subjects.length) loadCohort();
      if (typeof pane === "function") pane();
      return;
    }
    _render();
    if (isDemo()) document.querySelectorAll(".badge-live").forEach(b => { b.classList.add("demo"); b.innerHTML = "<i></i>Demo"; });
  };
  renderSide = function () {
    _renderSide();
    if (isDemo()) { const cap = document.querySelector(".brand .cap"); if (cap) cap.textContent = "Subject View · Demo"; }
    const subs = document.getElementById("subs"); if (!subs) return;
    const nFlag = Object.values(COH.rows).filter(r => r.flags && r.flags.some(f => f.sev !== "info")).length;
    const b = `<button class="srow cohrow ${S.view === "cohort" ? "on" : ""}" data-cohort="1"><span class="lbl">${ic("reader-studies")}Cohort overview</span><span class="flagn">${nFlag ? `<span class="fl warn" title="Subjects that need a look">${nFlag}</span>` : ""}</span></button>`;
    subs.insertAdjacentHTML("afterbegin", b);
    if (S.view === "cohort") subs.querySelectorAll(".srow.on:not(.cohrow)").forEach(x => x.classList.remove("on"));
  };
  document.addEventListener("click", e => {
    const c = e.target.closest("[data-cohort],[data-csubj],[data-coh],[data-subj]"); if (!c) return;
    if (c.dataset.cohort) { S.view = "cohort"; render(); return; }
    if (c.dataset.subj) { S.view = "subject"; return; } /* the app's own handler opens the subject */
    if (c.dataset.csubj) { S.view = "subject"; S.subj = c.dataset.csubj; S.tab = "overview"; S.pane = null; loadSubject(S.subj); render(); return; }
    const a = c.dataset.coh;
    if (a === "refresh") { COH.state = "idle"; loadCohort(true); }
    else if (a && a.startsWith("om:")) { COH.organMetric = a.slice(3); render(); }
  }, true);
})();
