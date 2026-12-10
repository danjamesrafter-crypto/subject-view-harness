import sys,re
src=open('app.html').read()
stub=open('src/0.18.0/demo-stub.js').read(); coh=open('src/0.18.0/cohort.js').read()
sdk='<script src="https://cdn.flywheel.io/sdk/extension/flywheel-extension-0.14.9.min.js"></script>\n'
assert src.count(sdk)==1
src=src.replace(sdk, sdk+'<script>\n'+stub+'\n</script>\n')
old='const VERSION = "subject-view-harness/0.17.0"; /* 0.17.0:'
assert src.count(old)==1
src=src.replace(old,'const VERSION = "subject-view-harness/0.18.2"; /* 0.18.2: density compared within contrast state, spread floor, capped waterfall. 0.18.1: live gear-output fix. 0.18.0: Cohort overview (opens on launch) and demo mode (?demo=1). 0.17.0:')
end='connect();\n</script>\n</body>'
assert src.count(end)==1
src=src.replace(end,'connect();\n</script>\n<script>\n"use strict";\n'+coh+'\n</script>\n</body>')
old2="if(i.subject)S.subj=i.subject; if(i.subjectLabel)S.wantLabel=i.subjectLabel;"
assert src.count(old2)==1
src=src.replace(old2,"if(i.subject||i.subjectLabel)S.view='subject'; "+old2)
open('app.html','w').write(src)
print(len(src))
