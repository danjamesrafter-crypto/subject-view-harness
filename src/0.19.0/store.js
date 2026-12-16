/* ---------- QUERIES store (0.19.0) ----------
   Each query is saved in custom info (info.fw_queries) on the container it is about: subject, session or acquisition.
   Files are stored on their acquisition, form fields on the container that holds the field. The subject keeps a short
   index (info.fw_query_index) so lists and the cohort can count queries without opening every container.
   Record shape is shared with Reader Shell 0.11.0: { id, from, type, status, at, anchor:{kind,id,label,...}, value,
   msgs:[{by, at, text, kind, user}], closed_at, closed_by }. "from"/"by" are role keys, shown as role names.
   Records written by 0.5-0.18 (old shape, all on the subject) are read as they are and converted on their next write. */
const QKEY = "fw_queries", QIDX = "fw_query_index";
const QROLE = { dm: "Data manager", site: "Site", study: "Study team", qa: "QA reviewer", reader: "Reader" };
const qOf = sid => (S.queries[sid] || []);
const openQ = q => q.status !== "closed";
const qPath = h => ({ subject: "/api/subjects/", session: "/api/sessions/", acquisition: "/api/acquisitions/" }[h.type] || "/api/subjects/") + h.id;
const qHomeKey = h => h.type + ":" + h.id;
function qHomeOf(t, sid) {
  if (!t) return { type: "subject", id: sid };
  if (t.type === "session" || t.type === "acquisition") return { type: t.type, id: t.id };
  if (t.type === "file") return { type: "acquisition", id: t.acq };
  if (t.type === "field") return { type: t.ctype, id: t.cid };
  if (t.type === "job") { const j = ((S.detail[sid] || {}).jobs || []).find(x => jid(x) === t.id), z = j && j.parents && j.parents.session; return z ? { type: "session", id: z } : { type: "subject", id: sid }; }
  return { type: "subject", id: sid };
}
const qLegacy = r => r && !r.msgs && Array.isArray(r.thread);
function qNorm(r, home, sid) {
  if (qLegacy(r)) return { ...r, home: home || { type: "subject", id: sid }, raised_by: /@/.test(r.raised_by || "") ? QROLE.dm : r.raised_by, thread: (r.thread || []).map(m => ({ ...m, user: /@/.test(m.by || "") ? m.by : m.user, role: m.kind === "answer" ? "site" : "dm", by: m.kind === "answer" ? QROLE.site : QROLE.dm })) };
  const a = r.anchor || {}, msgs = r.msgs || [];
  return { id: r.id, status: r.status, category: r.type, value: r.value, home, closed_at: r.closed_at, closed_by: r.closed_by,
    target: { ...a, type: a.kind, id: a.id, label: a.label },
    text: (msgs[0] || {}).text || "", raised_by: QROLE[r.from] || r.from || "", raised_at: r.at, drafted_by: r.drafted_by || null,
    thread: msgs.map(m => ({ at: m.at, role: m.by, by: QROLE[m.by] || m.by, user: m.user, kind: m.kind, text: m.text })) };
}
function qDenorm(q) {
  const t = q.target || {}, { type, ...rest } = t;
  return { id: q.id, from: "dm", type: q.category, status: q.status, at: q.raised_at, anchor: { ...rest, kind: type, id: t.id, label: t.label },
    ...(q.value != null ? { value: q.value } : {}), ...(q.drafted_by ? { drafted_by: q.drafted_by } : {}), ...(q.closed_at ? { closed_at: q.closed_at, closed_by: q.closed_by } : {}),
    msgs: (q.thread || []).map(m => ({ by: m.role || "dm", at: m.at, text: m.text || "", kind: m.kind, ...(m.user ? { user: m.user } : {}) })) };
}
const qIdxRow = (r, home) => ({ id: r.id, status: r.status, type: r.type, at: r.at, anchor: r.anchor, home });
function qFromSubject(sid, o) {
  const info = (o && o.info) || {}, me = { type: "subject", id: sid };
  const own = (info[QKEY] || []).filter(r => r && r.id).map(r => qNorm(r, me, sid));
  const stubs = (info[QIDX] || []).filter(e => e && e.id && e.home && e.home.type !== "subject").map(e => ({ ...qNorm({ ...e, msgs: [] }, e.home, sid), stub: true }));
  return own.concat(stubs);
}
async function loadQueries() {
  const subs = S.subjects.slice(0, 60);
  await Promise.all(subs.map(async s => { const d = S.detail[s._id]; const o = d && d.subject && d.subject.info ? d.subject : await api(`/api/subjects/${s._id}`, null, { soft: true }); if (o && !(d && d.qFull)) S.queries[s._id] = qFromSubject(s._id, o); }));
  render();
}
/* Full records for one subject: the subject's own list plus every container its index points at. */
async function loadSubjectQueries(sid) {
  const d = S.detail[sid]; if (!d || !d.subject) return;
  const base = qFromSubject(sid, d.subject), homes = {};
  base.filter(q => q.stub).forEach(q => { homes[qHomeKey(q.home)] = q.home; });
  const got = await Promise.all(Object.values(homes).map(async h => { const o = await api(qPath(h), null, { soft: true }); return o ? (((o.info || {})[QKEY]) || []).filter(r => r && r.id).map(r => qNorm(r, h, sid)) : null; }));
  let out = base.filter(q => !q.stub);
  Object.values(homes).forEach((h, i) => { out = out.concat(got[i] || base.filter(q => q.stub && qHomeKey(q.home) === qHomeKey(h))); });
  S.queries[sid] = out; d.qFull = true; render();
}
async function writeQueries(sid, home, mutate, label) {
  const fresh = await api(qPath(home), null, { soft: true });
  if (!fresh) throw new Error("couldn't read the " + home.type + " first");
  const info = fresh.info || {};
  const cur = (info[QKEY] || []).filter(r => r && r.id).map(r => qLegacy(r) ? qDenorm(qNorm(r, home, sid)) : r);
  const next = mutate(JSON.parse(JSON.stringify(cur)));
  const subjLabel = (S.subjects.find(x => x._id === sid) || {}).label || sid;
  const set = { [QKEY]: next };
  if (home.type === "subject") set[QIDX] = (info[QIDX] || []).filter(e => e.home && e.home.type !== "subject").concat(next.map(r => qIdxRow(r, home)));
  await sdk(`SDK updateContainerInfo ${home.type} ${home.type === "subject" ? subjLabel : home.id} · ${label}`, () => S.ext.updateContainerInfo({ _id: home.id, container_type: home.type, info, label: "" }, { set }));
  if (home.type !== "subject") {
    const fs = await api(`/api/subjects/${sid}`, null, { soft: true }), si = (fs && fs.info) || {};
    const idx = (si[QIDX] || []).filter(e => !(e.home && qHomeKey(e.home) === qHomeKey(home))).concat(next.map(r => qIdxRow(r, home)));
    try { await sdk(`SDK updateContainerInfo subject ${subjLabel} · query index`, () => S.ext.updateContainerInfo({ _id: sid, container_type: "subject", info: si, label: "" }, { set: { [QIDX]: idx } })); const d = S.detail[sid]; if (d && d.subject) { d.subject.info = d.subject.info || {}; d.subject.info[QIDX] = idx; } }
    catch (e) { toast("Saved, but couldn't update the subject's query index: " + ((e && e.message) || e)); }
  } else { const d = S.detail[sid]; if (d && d.subject) { d.subject.info = d.subject.info || {}; Object.assign(d.subject.info, set); } }
  S.queries[sid] = qOf(sid).filter(q => !(q.home && qHomeKey(q.home) === qHomeKey(home))).concat(next.map(r => qNorm(r, home, sid)));
  S.audit = {};
  render(); return next;
}
const newQid = () => "Q-" + Date.now().toString(36).toUpperCase().slice(-6);
const qMsg = (role, kind, text) => ({ at: new Date().toISOString(), role, by: QROLE[role], user: me(), kind, text: text || "" });
async function raiseQuery(sid, q) {
  const home = qHomeOf(q.target, sid);
  const item = { id: newQid(), status: "open", category: q.category || "Other", target: q.target, value: q.value, text: q.text, raised_by: QROLE.dm, raised_at: new Date().toISOString(), drafted_by: q.drafted_by || null, thread: [qMsg("dm", "raise", q.text)] };
  try { await writeQueries(sid, home, arr => arr.concat(qDenorm(item)), "raise " + item.id); toast(`Raised ${item.id}`); return item; }
  catch (e) { toast("Couldn't save the query: " + ((e && e.message) || e)); return null; }
}
async function actQuery(sid, id, kind, text) {
  const st = { answer: "answered", close: "closed", reopen: "open", note: null }[kind], q0 = qOf(sid).find(q => q.id === id);
  const home = (q0 && q0.home) || { type: "subject", id: sid }, role = kind === "answer" ? "site" : "dm";
  try { await writeQueries(sid, home, arr => arr.map(r => { if (r.id !== id) return r; const m = qDenorm({ thread: [qMsg(role, kind, text)] }).msgs[0]; const o = { ...r, status: st || r.status, msgs: (r.msgs || []).concat(m) }; if (kind === "close") { o.closed_at = m.at; o.closed_by = "dm"; } if (kind === "reopen") { delete o.closed_at; delete o.closed_by; } return o; }), kind + " " + id); toast(`${id} ${kind === "note" ? "updated" : st}`); }
  catch (e) { toast("Couldn't update the query: " + ((e && e.message) || e)); }
}
/* Is a query on this session or on something inside it (series, file, session field, job on it)? */
function qInSession(q, zid) { const t = q.target || {}; return t.id === zid || t.zid === zid || (q.home && q.home.type === "session" && q.home.id === zid) || (t.type === "field" && t.cid === zid); }
