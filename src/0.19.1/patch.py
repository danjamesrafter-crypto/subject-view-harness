# 0.19.1 on top of 0.19.0 app.html: visit panel's Queries/Audit tabs no longer append Session custom info;
# audit rows that only record the query store write (info.fw_queries, modified) fold into the query events.
src=open('app.html').read()
def rep(a,b,n=1):
    global src
    assert src.count(a)==n,(src.count(a),a[:80]); src=src.replace(a,b)
L='  const tgtZ = { type: "session", id: z._id, label: z.label }; if (S.ptab === "queries") body = queriesPanel(tgtZ); else if (S.ptab === "audit") body = auditPanel(tgtZ);\n'
rep(L,'')
rep('  host.innerHTML = `<aside class="pane" role="dialog" aria-label="${esc(z.label)}">', L+'  host.innerHTML = `<aside class="pane" role="dialog" aria-label="${esc(z.label)}">')
rep('paths: paths.filter(p => !/fw_query/.test(p)),', 'paths: paths.filter(p => !/fw_query/.test(p) && p !== "modified"),')
rep('const VERSION = "subject-view-harness/0.19.0"; /* ', 'const VERSION = "subject-view-harness/0.19.1"; /* 0.19.1: visit Queries/Audit tabs show only their own content; query-store writes fold into query events. ')
open('app.html','w').write(src); print('ok')
