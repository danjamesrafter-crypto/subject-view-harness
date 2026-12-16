  /* 0.19.0: change log, a synthetic baseline form per subject, and sample queries stored where they point. */
  var changes = {}, rev = 0;
  function logc(t, id, method, patch, at, origin) { var k = t + ":" + id; (changes[k] = changes[k] || []).push({ created: at || new Date().toISOString(), origin: origin || { type: "user", id: me.email }, method: method, container_type: t, container_id: id, patch: patch, revision: ++rev }); }
  var SITE = { type: "user", id: "site.coordinator@demo.test" }, DM = { type: "user", id: "data.manager@demo.test" };
  var HIST = ["Adenocarcinoma", "Squamous cell", "Adenocarcinoma", "Large cell"], STAGE = ["IIIA", "IIIB", "IV", "IIIB"];
  subjects.forEach(function (s, i) {
    s.info.baseline_form = { visit: "Screening", ecog: i % 3 === 2 ? 2 : i % 2, smoking_status: i % 4 === 0 ? "Never" : "Former", pack_years: i % 4 === 0 ? 0 : 20 + (i * 7) % 35, histology: HIST[i % 4], stage: STAGE[(i * 3) % 4], pdl1_tps_pct: (i * 17) % 90 + 5 };
    logc("subject", s._id, "CREATE", { label: s.label, sex: s.sex }, s.created, SITE);
    logc("subject", s._id, "UPDATE", { info: { baseline_form: s.info.baseline_form } }, "2026-11-05T14:10:00Z", SITE);
  });
  sessions.forEach(function (z) { logc("session", z._id, "CREATE", { label: z.label, timestamp: z.timestamp }, z.created, SITE); });
  Object.keys(acqFull).forEach(function (aid) { var a = acqFull[aid], f = a.files[0];
    logc("acquisition", aid, "CREATE", { label: a.label }, "2026-11-04T21:28:25Z", SITE);
    logc("file", f.file_id, "CREATE", { name: f.name, type: f.type }, "2026-11-04T21:28:30Z", SITE);
    logc("file", f.file_id, "UPDATE", { modality: "CT", classification: f.classification }, "2026-11-04T21:41:02Z", { type: "job", id: "6b00demo00000000000f0c1a" });
    logc("file", f.file_id, "UPDATE", { info: { header: { dicom: "…" } } }, "2026-11-04T21:39:47Z", { type: "job", id: "6b00demo00000000000f0e2b" }); });
  function dago(n) { return new Date(Date.now() - n * 864e5).toISOString(); }
  function bySubj(l) { return subjects.find(function (s) { return s.label === l; }); }
  function sessOf(l, v) { return sessions.find(function (z) { return z.subject.label === l && z.label === v; }); }
  function put(sid, home, rec) { var o = home.type === "subject" ? bySubj(sid) : home.type === "session" ? sessions.find(function (z) { return z._id === home.id; }) : acqFull[home.id];
    var s = typeof sid === "string" && sid.length < 30 && bySubj(sid) ? bySubj(sid) : sid;
    o.info.fw_queries = (o.info.fw_queries || []).concat([rec]);
    s.info.fw_query_index = (s.info.fw_query_index || []).concat([{ id: rec.id, status: rec.status, type: rec.type, at: rec.at, anchor: rec.anchor, home: home }]);
    rec.msgs.forEach(function (m) { logc(home.type, home.id, "UPDATE", { info: { fw_queries: "…" } }, m.at, { type: "user", id: m.user }); });
    if (home.type === "acquisition") (acqs[o.session] || []).forEach(function (a) { if (a._id === o._id) a.info = o.info; }); }
  function msg(by, n, kind, text) { return { by: by, at: dago(n), kind: kind, text: text, user: by === "site" ? SITE.id : DM.id }; }
  (function () {
    var a = "ACRIN-NSCLC-FDG-PET-039", s39 = bySubj(a), f1 = sessOf(a, "Follow-Up 1"), acq1 = acqFull[(acqs[f1._id] || [])[0]._id];
    put(a, { type: "session", id: f1._id }, { id: "Q-7K2D1A", from: "dm", type: "Image quality", status: "open", at: dago(9), anchor: { kind: "session", id: f1._id, label: "Follow-Up 1" },
      msgs: [msg("dm", 9, "raise", "Follow-Up 1: chest CT covers only 135 mm of lung and stops above the lung bases. Please send the full series or confirm the scan was cut short at acquisition.")] });
    put(a, { type: "subject", id: s39._id }, { id: "Q-7K2D3C", from: "dm", type: "Incorrect value", status: "answered", at: dago(6), value: s39.info.baseline_form.pack_years,
      anchor: { kind: "field", id: s39._id + "#baseline_form.pack_years", label: "baseline_form.pack_years", ctype: "subject", cid: s39._id, field: "baseline_form.pack_years" },
      msgs: [msg("dm", 6, "raise", "Pack-years is recorded but smoking history in the source notes says 'never smoked'. Please confirm."), msg("site", 2, "answer", "Source note was wrong; patient is a former smoker. Pack-years stands.")] });
    put(a, { type: "acquisition", id: acq1._id }, { id: "Q-7K2D2B", from: "dm", type: "Missing data", status: "open", at: dago(4), anchor: { kind: "file", id: acq1._id + "/" + acq1.files[0].name, label: acq1.files[0].name, zid: f1._id, acq: acq1._id, file_id: acq1.files[0].file_id },
      msgs: [msg("dm", 4, "raise", "This series has 54 slices; the scanner log shows 81. Please re-send the complete DICOM.")] });
    var p = "PD-1-Lung-00045", z45 = sessOf(p, "Follow-Up 1"), q45 = acqFull[(acqs[z45._id] || [])[0]._id];
    put(p, { type: "acquisition", id: q45._id }, { id: "Q-7K2F4D", from: "dm", type: "Image quality", status: "answered", at: dago(6), anchor: { kind: "acquisition", id: q45._id, label: q45.label, zid: z45._id },
      msgs: [msg("dm", 6, "raise", "5.0 mm slices on a different scanner and kernel. The imaging guideline asks for 2.5 mm or less."), msg("site", 1, "answer", "Thin-slice recon was not saved on the scanner. Nothing more to send.")] });
    var c = "ACRIN-NSCLC-FDG-PET-091", s91 = bySubj(c);
    put(c, { type: "subject", id: s91._id }, { id: "Q-7K1Z0B", from: "dm", type: "Review needed", status: "closed", at: dago(30), closed_at: dago(26), closed_by: "dm", anchor: { kind: "subject", id: s91._id, label: "Subject" },
      msgs: [msg("dm", 30, "raise", "Visit dates match QA-001 exactly. Is QA-001 a copy of this subject?"), msg("site", 27, "answer", "Yes, QA-001 is a test copy made at the site."), msg("dm", 26, "close", "Confirmed. QA-001 excluded from analysis.")] });
  })();
  function getp(o, p) { return String(p).split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
