import sys
D='src/0.19.0/'
src=open('app.html').read()
def rep(a,b,n=1):
    global src
    c=src.count(a)
    assert c==n,(c,a[:90])
    src=src.replace(a,b)
store=open(D+'store.js').read(); panel=open(D+'panel.js').read(); demo=open(D+'demo-add.js').read()
# ---- demo stub
rep('  var ext = {\n', demo+'  var ext = {\n')
rep('      if ((mm = path.match(/^\\/api\\/subjects\\/(\\w+)$/))) return delay(',
 '''      if ((mm = path.match(/^\\/api\\/sessions\\/(\\w+)$/))) return delay(sessions.find(function (z) { return z._id === mm[1]; }) || null);
      if ((mm = path.match(/^\\/api\\/changes\\/(\\w+)\\/(\\w+)\\/fields\\/(.+)$/))) { var fld = decodeURIComponent(mm[3]); return delay({ container_type: mm[1], container_id: mm[2], changes: (changes[mm[1] + ":" + mm[2]] || []).filter(function (c) { return getp(c.patch, fld) !== undefined; }).map(function (c) { return { method: c.method, value: getp(c.patch, fld), created: c.created, revision: c.revision, origin: c.origin }; }) }); }
      if ((mm = path.match(/^\\/api\\/changes\\/(\\w+)\\/(\\w+)$/))) return delay({ container_type: mm[1], container_id: mm[2], changes: changes[mm[1] + ":" + mm[2]] || [] });
      if ((mm = path.match(/^\\/api\\/subjects\\/(\\w+)$/))) return delay(''')
rep('    updateContainerInfo: function () { return delay({}); },',
 '''    updateContainerInfo: function (c, u) { var t = c.container_type, o = t === "subject" ? subjects.find(function (x) { return x._id === c._id; }) : t === "session" ? sessions.find(function (x) { return x._id === c._id; }) : t === "acquisition" ? acqFull[c._id] : null;
      if (o && u && u.set) { o.info = o.info || {}; Object.keys(u.set).forEach(function (k) { o.info[k] = clone(u.set[k]); }); if (t === "acquisition") (acqs[o.session] || []).forEach(function (a) { if (a._id === o._id) a.info = o.info; }); var pt = {}; Object.keys(u.set).forEach(function (k) { pt[k] = /fw_query/.test(k) ? "…" : u.set[k]; }); logc(t, c._id, "UPDATE", { info: pt }); }
      return delay({}); },''')
# ---- state
rep('tab: "overview", q: "', 'obj: null, ptab: "details", pqFilt: "open", menu: null, audit: {}, auditRaw: {}, tab: "overview", q: "')
# ---- store
a=src.index('/* ---------- QUERIES (concept) ---------- */'); b=src.index('/* Checks that suggest a query')
src=src[:a]+store+src[b:]
rep('/* ---------- FERMI (concept) ---------- */', panel+'\n/* ---------- FERMI (concept) ---------- */')
# ---- panel wiring
rep('  if (S.job) { jobPane(); return; }\n  if (!S.pane) { host.innerHTML = ""; return; }',
    '  if (S.job) { jobPane(); return; }\n  if (S.obj && S.obj.sid && S.obj.sid !== S.subj) S.obj = null;\n  if (S.obj) { objPaneRaw(host); return; }\n  if (!S.pane) { host.innerHTML = ""; return; }')
rep('<nav class="bc"><button data-act="closePane">${esc(s.label)}</button>', '<nav class="bc"><button data-obj="subject|${s._id}|${esc(s.label)}">${esc(s.label)}</button>', 2)
qline=src[src.index('  if (!r || r === "queries") { const qs = qOf(S.subj)'):]
qline=qline[:qline.index('\n')+1]
rep(qline,'  const tgtZ = { type: "session", id: z._id, label: z.label }; if (S.ptab === "queries") body = queriesPanel(tgtZ); else if (S.ptab === "audit") body = auditPanel(tgtZ);\n')
rep('</div></header><div class="body">${body}</div></aside>`;\n}\n/* v0.6.2', '</div></header>${ptabs(tgtZ)}<div class="body">${body}</div></aside>`;\n}\n/* v0.6.2')
rep('<b>${esc(a.label)}</b><span class="mono muted" style="font-size:12px">${dt(a.timestamp || a.created)}</span>',
    '<b>${esc(a.label)}</b><span class="mono muted" style="font-size:12px">${dt(a.timestamp || a.created)}</span>${qFlag(q => q.target && (q.target.id === a._id || q.target.acq === a._id))}${kebab(`acquisition|${a._id}|${a.label}|${z._id}`, "Series: queries, audit trail")}')
rep('<button class="ibtn" data-fmeta="${esc(id)}">', '${qFlag(q => q.target && q.target.id === id)}${kebab(`file|${id}|${f.name}|${z._id}|${a._id}|${f.file_id || f._id || ""}`, "File: queries, audit trail")}<button class="ibtn" data-fmeta="${esc(id)}">')
rep('.map(([k, v]) => `<div><div class="k">${esc(k)}</div><div class="v">${esc(cellVal(v))}</div></div>`).join("")}</div>${kv.filter',
    '.map(([k, v]) => `<div><div class="k">${esc(k)}${qFlag(q => q.target && q.target.type === "field" && q.target.cid === z._id && q.target.field === k)}${kebab(`field|session|${z._id}|${k}`, "Field: queries, audit trail")}</div><div class="v">${esc(cellVal(v))}</div></div>`).join("")}</div>${kv.filter')
rep('  const key = S.job ? "job|" + S.job : S.pane ?', '  const key = S.job ? "job|" + S.job : S.obj ? "obj|" + tgtKey(S.obj) : S.pane ?')
rep('  if (t.dataset.pane != null) { if (t.disabled) return; const [z, r] = t.dataset.pane.split("|"); S.pane = { z, r: r || null }; render(); return; }',
    '  if (t.dataset.pane != null) { if (t.disabled) return; const [z, r] = t.dataset.pane.split("|"), inPane = !!t.closest(".pane"); S.obj = null; if (r === "queries") { S.pane = { z, r: null }; S.ptab = "queries"; } else { S.pane = { z, r: r || null }; if (!inPane || r) S.ptab = "details"; } render(); return; }')
rep('  if (a === "closePane") { S.pane = null; render(); }', '  if (a === "closePane") { S.pane = null; S.obj = null; render(); }')
rep('else if (S.pane) { S.pane = null; render(); } });', 'else if (S.pane || S.obj) { S.pane = null; S.obj = null; render(); } });')
rep('S.qDraft = { sid: S.subj, target: { type, id, label }, category: cat || "Other", text: txt || "" }; S.pane = null; S.tab = "queries"; render(); return; }',
    'S.qDraft = { sid: S.subj, target: { type, id, label }, category: cat || "Other", text: txt || "" }; if (S.pane || S.obj) { S.qDraft.inPanel = true; S.ptab = "queries"; } else S.tab = "queries"; render(); return; }')
rep('    const q = { target: { type, id, label: lab.join("|") }, category:', '    const q = { target: c.target && c.target.id === id ? c.target : { type, id, label: lab.join("|") }, value: c.value, category:')
rep('    ${composer(s._id)}\n', '    ${S.qDraft && S.qDraft.inPanel ? "" : composer(s._id)}\n')
# qCard
rep('''      ${q.target && q.target.type === "session" ? `<button class="ibtn" data-pane="${esc(q.target.id)}|">Open Visit</button>` : ""}''',
    '''      ${q.target && q.target.type !== "job" ? `<button class="ibtn" data-qopen="${esc(q.id)}">Open</button>` : ""}''')
rep('''    <div class="q-t">${esc(q.text)}</div>''',
    '''    <div class="q-t">${q.stub ? `<span class="muted">Loading…</span>` : esc(q.text)}</div>
    ${q.target && q.target.type === "field" ? `<div class="src" style="font-family:var(--font-ui)">Value when raised <b class="mono" style="color:var(--ink)">${esc(String(q.value ?? "—"))}</b> · now <b class="mono" style="color:var(--ink)">${esc(String(fieldValue(q.target) ?? "—"))}</b></div>` : ""}''')
rep('const qTargetLabel = q => q.target ? (q.target.type === "subject" ? "Subject" : q.target.label || q.target.id) : "";',
    'const qTargetLabel = q => q.target ? (q.target.type === "subject" ? "Subject" : q.target.type === "field" ? "Field · " + q.target.label : q.target.label || q.target.id) : "";\nconst qFlag = f => { const n = qOf(S.subj).filter(q => q.status !== "closed" && f(q)).length; return n ? `<span class="fflag" title="${n} open quer${n > 1 ? "ies" : "y"}">${ic("warning")}${n}</span>` : ""; };')
# counts include things inside the visit
rep('q.target && q.target.id === z._id', 'qInSession(q, z._id)', 2)
# banner
old=src[src.index('<b style="color:var(--secondary-base);font-weight:500">Concept.</b> Queries are saved'):]
old=old[:old.index('</span></div>')]
rep(old,'<b style="color:var(--secondary-base);font-weight:500">Concept.</b> Each query is saved in custom info on what it is about (subject, visit or series; files and form fields on their parent), with a short index on the subject for counts, so Flywheel\'s audit trail logs every change. Use ⋮ on the subject, a series, a file or a field to open its Queries and Audit Trail. Roles and locking come next.')
# subject header kebab
rep('<h1>${esc(s.label)}</h1>${s.cohort', '<h1>${esc(s.label)}</h1>${kebab(`subject|${s._id}|${s.label}`, "Subject: queries, audit trail")}${s.cohort')
# custom info fields
rep('flat.slice(0, 60).map(([kk, vv]) => `<div><div class="k">${esc(kk)}</div>',
    'flat.slice(0, 60).map(([kk, vv]) => `<div><div class="k">${esc(kk)}${(fp => qFlag(q => q.target && q.target.type === "field" && q.target.cid === s._id && q.target.field === fp) + kebab(`field|subject|${s._id}|${fp}`, "Field: queries, audit trail"))(v && typeof v === "object" && !Array.isArray(v) ? k + "." + kk : k)}</div>')
rep('keys = Object.keys(info).filter(k => k !== QKEY && k !== JKEY)', 'keys = Object.keys(info).filter(k => k !== QKEY && k !== QIDX && k !== JKEY)')
# load full records with the subject
rep('  S.detail[id] = d; render();', '  S.detail[id] = d; render(); loadSubjectQueries(id);')
rep('const VERSION = "subject-view-harness/0.18.2"; /* ', 'const VERSION = "subject-view-harness/0.19.0"; /* 0.19.0: one panel with Details, Queries and Audit Trail tabs (⋮ on subject, series, file, field); queries stored on the container they are about + subject index; record shape shared with Reader Shell. ')
# css
css='''
/* ---------- 0.19.0 shared panel ---------- */
.kebab{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:6px;color:var(--typography-muted);font-size:16px;line-height:1;margin-left:4px;vertical-align:middle}
.kebab:hover{background:var(--slate-hover);color:var(--typography-base)}
.kebab:focus-visible{outline:2px solid var(--primary-base)}
h1+.kebab{width:32px;height:32px;font-size:20px;align-self:center}
.kmenu{position:fixed;z-index:60;min-width:200px;background:var(--card-background);border:1px solid var(--separations-base);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column}
.kmenu-h{font-size:12px;color:var(--typography-muted);padding:6px 10px 4px;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kmenu button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;font-size:14px;color:var(--typography-base)}
.kmenu button:hover,.kmenu button:focus-visible{background:var(--slate-hover)}
.ptabs{padding:0 16px;border-bottom:1px solid var(--separations-base);flex:none}
.psec-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.psec-h h4{margin:0;font-size:12px;font-weight:500;color:var(--typography-muted)}
.fflag{display:inline-flex;align-items:center;gap:2px;margin-left:6px;color:var(--red-base);font-size:12px;font-weight:500;vertical-align:middle}
.atl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.atl li{display:grid;grid-template-columns:132px minmax(0,1fr);gap:10px;padding:8px 0;border-bottom:1px solid var(--separations-base);font-size:13px;color:var(--typography-base)}
.atl li .d{font-family:var(--font-mono);font-size:12px;color:var(--typography-muted)}
.atl li.q b{color:var(--secondary-base)}
.atl .t{color:var(--typography-muted);font-size:12px;margin-top:2px;overflow-wrap:anywhere}
.atl pre{font-size:11px;max-height:220px;overflow:auto;background:var(--card-2);padding:8px;border-radius:6px;margin:6px 0 0}
'''
rep('/* ---------- queries ---------- */', css+'/* ---------- queries ---------- */')
open('app.html','w').write(src)
print('ok',len(src))
# ---- round 2 fixes
src=open('app.html').read()
rep('k !== QKEY && k !== JKEY).length, Object.keys(info).filter(k => k !== QKEY && k !== JKEY)', 'k !== QKEY && k !== QIDX && k !== JKEY).length, Object.keys(info).filter(k => k !== QKEY && k !== QIDX && k !== JKEY)')
rep('if (key === "info") { const k = Object.keys(z.info || {});', 'if (key === "info") { const k = Object.keys(z.info || {}).filter(x => x !== QKEY && x !== QIDX);')
rep('const kv = flatKV(z.info || {}, "", []);', 'const kv = flatKV(Object.fromEntries(Object.entries(z.info || {}).filter(([x]) => x !== QKEY && x !== QIDX)), "", []);')
rep('if (t.dataset.qact) { const x = document.querySelector(`[data-qtext="${CSS.escape(t.dataset.q)}"]`);', 'if (t.dataset.qact) { const x = t.closest(".qcard") && t.closest(".qcard").querySelector("[data-qtext]");')
rep('if (t.dataset.qreply) { S.qReply = t.dataset.qreply; render(); const x = document.querySelector(`[data-qtext="${CSS.escape(S.qReply)}"]`);', 'if (t.dataset.qreply) { S.qReply = t.dataset.qreply; const inP = !!t.closest(".pane"); render(); const x = document.querySelector(`${inP ? ".pane " : "#view "}[data-qtext="${CSS.escape(S.qReply)}"]`);')
rep('.kmenu{position:fixed', '.kvgrid>div .kebab,.kv .kebab{opacity:0}.kvgrid>div:hover .kebab,.kvgrid .kebab:focus-visible,.kvgrid .kebab[aria-expanded=true]{opacity:1}\n.kmenu{position:fixed')
open('app.html','w').write(src)
print('ok2')
src=open('app.html').read()
rep('addTag: function () { return delay({}); }, removeTag:', 'getArchiveMembers: function () { return Promise.reject(new Error("Demo · no image")); }, addTag: function () { return delay({}); }, removeTag:')
open('app.html','w').write(src)
print('ok3')
