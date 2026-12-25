s = open('scripts/build-page.mjs').read()
a = "const overRoutes = Object.values(RISES).filter((r) => r.high > 500).length;\n}\n"
assert a in s
s = s.replace(a, "const overRoutes = Object.values(RISES).filter((r) => r.high > 500).length;\n")
open('scripts/build-page.mjs', 'w').write(s)
t = open('scripts/page.tpl').read()
t = t.replace("Answer six questions and see", "Answer seven questions and see")
open('scripts/page.tpl', 'w').write(t)
