# subject-view-harness

Flywheel Subject View live-data harness (extension app, read-only GET calls through the Extension SDK). Contains no data.

Register as a Viewer app on a Flywheel site with this Pages URL plus `?v=N`, matched to file name `subject-view.txt`, and launch from that file's menu.

## Queries (0.19.0, concept)

Queries live in custom info on the container they are about: `info.fw_queries` on the subject, session or acquisition (files are stored on their acquisition, form fields on the container that holds the field). The subject also keeps `info.fw_query_index` so lists can count queries without opening every container. Records use the shape shared with Reader Shell 0.11.0 (`id, from, type, status, at, anchor, value, msgs[]`). The ⋮ menu on the subject, a series, a file or a custom info field opens one panel with Details, Queries and Audit Trail tabs; Audit Trail reads `GET /api/changes/{type}/{id}` (and `/fields/{field}`) and adds the query events. Source patch: `src/0.19.0/` (`python3 src/0.19.0/patch.py` on the 0.18.2 app.html).
