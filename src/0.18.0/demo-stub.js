/* Subject View demo mode (0.18.0). Opened with ?demo=1 / #demo, or automatically when there is no Flywheel host.
   Replaces the Extension SDK with an in-page stub that answers the same REST paths from SYNTHETIC data shaped like
   r6nvg8's Lung Cancer Immunotherapy project. Never used as a fallback for a failed live call. */
(function () {
  var DEMO = /[?&#]demo(=1)?\b/.test(location.search + location.hash);
  try { if (window.top === window && !document.referrer) DEMO = true; } catch (e) {}
  window.SVH_DEMO = DEMO;
  if (!DEMO) return;

  /* seeded RNG so every load shows the same numbers */
  var seed = 20261210; function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  function gauss(m, s) { var u = 1 - rnd(), v = rnd(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  var n = 0; function oid() { n++; return "6b00demo" + ("0000000000000000" + n.toString(16)).slice(-16); }

  var PID = "6b00demo0000000000project";
  var SCAN = {
    ge: { Manufacturer: "GE MEDICAL SYSTEMS", ManufacturerModelName: "Discovery 710", ConvolutionKernel: "SOFT", KVP: 120 },
    tosh: { Manufacturer: "TOSHIBA", ManufacturerModelName: "Aquilion ONE", ConvolutionKernel: "FC35", KVP: 120 },
    sie: { Manufacturer: "SIEMENS", ManufacturerModelName: "Biograph 40", ConvolutionKernel: "B30f", KVP: 120 },
    phil: { Manufacturer: "Philips", ManufacturerModelName: "Brilliance 64", ConvolutionKernel: "B", KVP: 120 }
  };
  /* [label, sex, age, weight, scanner, [dates], overrides per visit index] */
  var SUBJ = [
    ["ACRIN-NSCLC-FDG-PET-028", "M", 67, 81, "ge", ["1959-08-30", "1959-09-06", "1959-10-24", "1960-01-24", "1960-05-22"], {}],
    ["ACRIN-NSCLC-FDG-PET-039", "F", 71, 62, "ge", ["1959-12-12", "1960-01-08", "1960-01-24", "1960-06-03", "1960-07-07", "1960-09-02", "1960-10-13"], { 1: { lung: 135, StudyDescription: "CT ABD PEL" }, 2: { lung: 120, StudyDescription: "CT ABD PEL" } }],
    ["ACRIN-NSCLC-FDG-PET-053", "M", 59, 88, "sie", ["1959-12-26", "1959-12-27", "1960-01-18", "1960-05-05", "1960-06-30"], {}],
    ["ACRIN-NSCLC-FDG-PET-091", "M", 64, 74, "ge", ["1959-10-29", "1959-11-20", "1959-12-10", "1960-01-20", "1960-04-04"], { 1: { ManufacturerModelName: "Discovery 710", ContrastBolusAgent: "OMNIPAQUE" } }],
    ["ACRIN-NSCLC-FDG-PET-094", "F", 62, 58, "ge", ["1959-11-12", "1959-12-04", "1959-12-24", "1960-05-20", "1960-06-21", "1960-07-23"], {}],
    ["PD-1-Lung-00014", "M", 70, 77, "tosh", ["2009-01-16", "2009-03-13"], {}],
    ["PD-1-Lung-00017", "F", 58, 66, "tosh", ["2008-05-27", "2008-07-26"], { 1: { ConvolutionKernel: "FC52", SliceThickness: 1.0 } }],
    ["PD-1-Lung-00019", "F", 82, 53, "ge", ["2010-07-17", "2010-09-11"], {}],
    ["PD-1-Lung-00020", "M", 66, 92, "tosh", ["2009-01-04", "2009-04-04"], {}],
    ["PD-1-Lung-00024", "M", 61, 79, "tosh", ["2009-05-26", "2009-08-15"], {}],
    ["PD-1-Lung-00025", "F", 73, 61, "phil", ["2009-01-25", "2009-05-05"], {}],
    ["PD-1-Lung-00030", "M", 55, 84, "tosh", ["2009-07-04", "2009-08-29"], {}],
    ["PD-1-Lung-00032", "F", 69, 57, "tosh", ["2007-12-07", "2008-03-01"], {}],
    ["PD-1-Lung-00043", "M", 72, 96, "tosh", ["2009-12-05", "2010-01-31"], {}],
    ["PD-1-Lung-00045", "F", 64, 70, "tosh", ["2008-11-08", "2009-01-31"], { 1: { SliceThickness: 5.0, Manufacturer: "SIEMENS", ManufacturerModelName: "SOMATOM Definition AS", ConvolutionKernel: "B31f" } }],
    ["QA-001", "M", 64, 74, "ge", ["1959-10-29", "1959-11-20", "1959-12-10", "1960-01-20", "1960-04-04"], {}]
  ];
  /* baseline organ norms (volume mL, HU) and planted findings */
  var ORG = { liver: [1550, 230, 58, 7], spleen: [190, 55, 48, 5], kidney_left: [165, 28, 32, 5], kidney_right: [160, 28, 32, 5], heart: [620, 95, 45, 6], aorta: [140, 30, 42, 6], vertebrae_L1: [48, 7, 210, 35] };
  var LOBES = ["lung_upper_lobe_left", "lung_lower_lobe_left", "lung_upper_lobe_right", "lung_middle_lobe_right", "lung_lower_lobe_right"];
  var PLANT = { "PD-1-Lung-00030": { spleen: [395, null] }, "PD-1-Lung-00043": { liver: [null, 18] }, "PD-1-Lung-00019": { vertebrae_L1: [null, 92] }, "ACRIN-NSCLC-FDG-PET-094": { kidney_left: [62, null] } };
  /* lung nodule volume (mL) baseline and growth factor per visit */
  var NOD = { "PD-1-Lung-00043": [62, [1.38]], "PD-1-Lung-00045": [21, [1.05]], "PD-1-Lung-00020": [24, [0.71]], "PD-1-Lung-00024": [8.4, [0.95]], "PD-1-Lung-00030": [19, [1.31]], "PD-1-Lung-00019": [16, [0.58]], "PD-1-Lung-00017": [9.5, [1.12]], "PD-1-Lung-00025": [6.8, [0.62]], "PD-1-Lung-00032": [0.6, [1.0]], "PD-1-Lung-00014": [0.3, [1.1]],
    "ACRIN-NSCLC-FDG-PET-028": [33, [0.9, 0.82, 0.74, 0.69]], "ACRIN-NSCLC-FDG-PET-039": [41, [null, null, 1.12, 1.26, 1.4, 1.52]], "ACRIN-NSCLC-FDG-PET-053": [27, [1.0, 0.86, 0.66, 0.6]], "ACRIN-NSCLC-FDG-PET-091": [52, [0.88, 0.8, 0.85, 1.05]], "ACRIN-NSCLC-FDG-PET-094": [18, [0.92, 0.7, 0.55, 0.52, 0.5]], "QA-001": [52, [0.88, 0.8, 0.85, 1.05]] };

  var subjects = [], sessions = [], acqs = {}, acqFull = {}, anBySess = {}, anByAcq = {}, blobs = {}, jobs = [];
  function addAn(kind, cont, gear, ver, files, state, created, sub) {
    var an = { _id: oid(), label: gear + " " + created.slice(0, 10), gear_info: { name: gear, version: ver }, job: { state: state || "complete" }, created: created,
      parent: { type: kind, id: cont._id }, parents: { project: PID, subject: sub, session: kind === "session" ? cont._id : cont.parents.session, acquisition: kind === "acquisition" ? cont._id : null },
      files: files.map(function (f) { var id = oid(); blobs[id] = f[1]; return { name: f[0], file_id: id, _id: id, type: /json$/.test(f[0]) ? "source code" : "file", size: f[1] ? JSON.stringify(f[1]).length : 1e6 }; }), inputs: [] };
    (kind === "session" ? anBySess : anByAcq)[cont._id] = ((kind === "session" ? anBySess : anByAcq)[cont._id] || []).concat([an]);
    jobs.push({ _id: oid(), gear_info: { name: gear, version: ver }, state: state || "complete", created: created, parents: an.parents, destination: { type: "analysis", id: an._id }, tags: ["auto"] });
    return an;
  }
  SUBJ.forEach(function (row) {
    var label = row[0], sc = SCAN[row[4]], sid = oid();
    var s = { _id: sid, label: label, code: label, project: PID, parents: { group: "dantest", project: PID }, sex: row[1] === "M" ? "male" : "female", tags: label === "QA-001" ? ["qa"] : [], info: {}, created: "2026-11-04T21:28:13Z" };
    subjects.push(s);
    var base = {}; Object.keys(ORG).forEach(function (o) { var m = ORG[o], p = (PLANT[label] || {})[o] || []; base[o] = [p[0] != null ? p[0] : Math.max(10, gauss(m[0], m[1])), p[1] != null ? p[1] : gauss(m[2], m[3])]; });
    var lungVol = gauss(4800, 700), lungHu = gauss(-845, 22), nb = NOD[label] || [5, []];
    row[5].forEach(function (date, vi) {
      var zid = oid(), ov = row[6][vi] || {};
      var z = { _id: zid, label: vi === 0 ? "Baseline" : "Follow-Up " + vi, timestamp: date + "T12:00:00Z", created: "2026-11-04T21:28:20Z", subject: { _id: sid, label: label, code: label }, parents: { group: "dantest", project: PID, subject: sid }, tags: [], info: {}, project: PID };
      sessions.push(z);
      var aid = oid(), fid = oid(), thk = ov.SliceThickness || (row[4] === "ge" ? 3.75 : row[4] === "tosh" ? 2.0 : row[4] === "sie" ? 3.0 : 2.5);
      var h = Object.assign({}, sc, { SliceThickness: thk, SpacingBetweenSlices: thk, XRayTubeCurrent: Math.round(gauss(row[4] === "ge" ? 70 : 220, 25)), PatientAge: ("00" + (row[2] + (date.slice(0, 4) - row[5][0].slice(0, 4)))).slice(-3) + "Y", PatientSex: row[1], PatientWeight: Math.round(row[3] + gauss(0, 1.5)), StudyDescription: row[4] === "ge" ? "PETCT SUBSEQUENT TREAT" : "CT CHEST W CONTRAST", SeriesDescription: row[4] === "ge" ? "CT Soft" : "Axial CE", Rows: 512, Columns: 512 }, ov);
      delete h.lung;
      if (row[4] !== "ge" && !("ContrastBolusAgent" in ov)) h.ContrastBolusAgent = "OMNIPAQUE 350";
      var lungMm = ov.lung || Math.round(gauss(265, 18));
      var file = { _id: fid, file_id: fid, name: (h.SeriesDescription || "CT").replace(/\W+/g, "_") + ".dicom.zip", type: "dicom", modality: "CT", size: Math.round(gauss(140, 30)) * 1e6,
        classification: { Contrast: [h.ContrastBolusAgent ? "Contrast" : "No Contrast"], "Scan Orientation": ["Axial"] }, tags: ["file-metadata-importer", "file-classifier", "recist-pipeline-done"],
        info: { header: { dicom: h }, recist_profile: { schema: "recist-profile/1", lung_mm: lungMm, slice_thickness: thk, kernel: h.ConvolutionKernel } } };
      var a = { _id: aid, label: h.SeriesDescription, parents: { group: "dantest", project: PID, subject: sid, session: zid }, session: zid, timestamp: z.timestamp, tags: [], info: {}, files: [file] };
      acqFull[aid] = a; acqs[zid] = [Object.assign({}, a, { files: [Object.assign({}, file, { info: {} })] })];
      var t = "2026-11-" + (10 + (vi % 15)) + "T15:00:00Z";
      addAn("session", z, "session-thumbnails", "0.2.0", [["thumbs.json", null], ["thumbs.jpg", null]], "complete", "2026-11-25T16:00:00Z", sid);
      var stats = {}, f = 1 + gauss(0, 0.015);
      Object.keys(base).forEach(function (o) { stats[o] = { volume: +(base[o][0] * 1000 * f).toFixed(0), intensity: +(base[o][1] + gauss(0, 1.5)).toFixed(2) }; });
      LOBES.forEach(function (l, i) { stats[l] = { volume: +(lungVol * [0.21, 0.2, 0.2, 0.09, 0.3][i] * 1000 * f).toFixed(0), intensity: +(lungHu + gauss(0, 3)).toFixed(1) }; });
      if (lungMm < 150) { LOBES.slice(0, 1).concat(LOBES.slice(2, 3)).forEach(function (l) { stats[l] = { volume: 0, intensity: 0 }; }); stats.heart = { volume: 0, intensity: 0 }; }
      var failTs = label === "ACRIN-NSCLC-FDG-PET-039" && vi === 3;
      if (failTs) addAn("session", z, "total-segmentator", "0.2.2_2.18.0-shmfix.1", [], "failed", "2026-11-09T15:00:00Z", sid);
      addAn("session", z, "total-segmentator", "0.2.2_2.18.0-shmfix.1", [["total_statistics.json", stats], ["high_res_total_combined_seg_output.nii.gz", null]], "complete", "2026-11-24T15:00:00Z", sid);
      var g = vi === 0 ? 1 : nb[1][vi - 1], nv = g == null ? 0 : nb[0] * g * (1 + gauss(0, 0.02));
      if (label !== "ACRIN-NSCLC-FDG-PET-094" || vi < 5) addAn("session", z, "total-segmentator", "0.2.2_2.18.0-shmfix.1", [["lung_nodules_statistics.json", { lung_nodules: { volume: +(nv * 1000).toFixed(0), intensity: nv ? +gauss(-120, 40).toFixed(1) : 0 } }]], "complete", t, sid);
      else jobs.push({ _id: oid(), gear_info: { name: "total-segmentator", version: "0.2.2_2.18.0-shmfix.1" }, state: "failed", created: "2026-11-21T10:00:00Z", parents: { project: PID, subject: sid, session: zid, acquisition: aid }, destination: { type: "analysis", id: oid() }, tags: ["auto"] });
      addAn("acquisition", a, "recist-pipeline", "0.4.1", [["recist_pipeline_summary_Research_Use_Only.json", { lesions: [] }]], "complete", t, sid);
      if (vi === 0 && label !== "QA-001") addAn("session", z, "pyradiomics-multilabel", "0.1.0_3.1.0", [["Axial_CE.organ_radiomics.json", null]], "complete", "2026-11-24T19:00:00Z", sid);
    });
  });

  var me = { _id: "demo.user@example.org", email: "demo.user@example.org", firstname: "Demo", lastname: "User" };
  var project = { _id: PID, label: "Lung Cancer Immunotherapy (Anti-PD-1_Lung)", group: "dantest", description: "Demo data (synthetic). Shaped like r6nvg8's lung project; values are simulated.", info: {}, parents: { group: "dantest" } };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function delay(v) { return new Promise(function (ok) { setTimeout(function () { ok(clone(v)); }, 15 + Math.random() * 40); }); }
  function filt(p) { var o = {}; String((p && p.filter) || "").split(",").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1); }); return o; }
  var ext = {
    user: me, params: { project: PID }, container: { _id: PID, container_type: "project", label: project.label },
    updateViewport: function () {}, close: function () {},
    apiRequest: function (m, path, params) {
      var mm;
      if (m !== "GET") return delay({ demo: true });
      if (path === "/api/users/self") return delay(me);
      if (path === "/api/projects") return delay([project]);
      if (path === "/api/projects/" + PID) return delay(project);
      if (path === "/api/projects/" + PID + "/subjects") return delay(subjects);
      if (path === "/api/projects/" + PID + "/sessions") return delay(sessions);
      if (path === "/api/projects/" + PID + "/rules") return delay([]);
      if (path === "/api/gears") return delay([]);
      if (path === "/api/tasks/reader") return delay({ results: [], total: 0 });
      if ((mm = path.match(/^\/api\/subjects\/(\w+)$/))) return delay(subjects.find(function (s) { return s._id === mm[1]; }) || null);
      if ((mm = path.match(/^\/api\/sessions\/(\w+)\/acquisitions$/))) return delay(acqs[mm[1]] || []);
      if ((mm = path.match(/^\/api\/sessions\/(\w+)\/analyses$/))) return delay(anBySess[mm[1]] || []);
      if ((mm = path.match(/^\/api\/acquisitions\/(\w+)\/analyses$/))) return delay(anByAcq[mm[1]] || []);
      if ((mm = path.match(/^\/api\/acquisitions\/(\w+)$/))) return delay(acqFull[mm[1]] || null);
      if (path === "/api/jobs") { var f = filt(params); return delay(jobs.filter(function (j) { return (!f["parents.subject"] || j.parents.subject === f["parents.subject"]) && (!f["parents.project"] || j.parents.project === f["parents.project"]) && (!f.state || j.state === f.state); })); }
      return Promise.reject(Object.assign(new Error("Not in demo data: " + path), { status: 404 }));
    },
    getFileBlob: function (ref) { var id = ref && (ref.file_id || ref._id), b = blobs[id]; if (b == null) return Promise.reject(new Error("Demo data has no file content for " + (ref && ref.name))); return delay(null).then(function () { return new Blob([JSON.stringify(b)], { type: "application/json" }); }); },
    getFileText: function (ref) { return ext.getFileBlob(ref).then(function (b) { return b.text(); }); },
    updateContainerInfo: function () { return delay({}); }, addTag: function () { return delay({}); }, removeTag: function () { return delay({}); }
  };
  window.Flywheel = { initExtension: function () { return Promise.resolve(ext); } };
})();
