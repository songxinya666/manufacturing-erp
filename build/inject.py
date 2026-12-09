# -*- coding: utf-8 -*-
"""把应收应付模块注入 index.html（幂等：重复执行会替换旧段）"""
import io, sys

ROOT = r"C:\Users\song\Desktop\ERP"
HTML = ROOT + r"\index.html"
PARTS = [ROOT + r"\build\ar_core.js", ROOT + r"\build\ar_pages.js", ROOT + r"\build\ar_help.js", ROOT + r"\build\cost.js",
         ROOT + r"\build\wo_core.js", ROOT + r"\build\wo_pages.js"]
MARK = "// AR MODULE START (auto-generated)"

js = "\n\n".join(io.open(p, encoding="utf-8").read() for p in PARTS)
js = js.replace("</script>", "<\\/script>")
block = "<script>\n" + MARK + "\n" + js + "\n</script>\n"

html = io.open(HTML, encoding="utf-8").read()
hit = "<script>\n" + MARK
start = html.find(hit)
if start >= 0:
    end = html.find("</script>", start) + len("</script>\n")
    html = html[:start] + block + html[end:]
    print("replaced existing block")
else:
    i = html.rfind("</body>")
    if i < 0:
        sys.exit("no </body>")
    html = html[:i] + block + html[i:]
    print("inserted before </body>")

io.open(HTML, "w", encoding="utf-8").write(html)
print("bytes", len(html.encode("utf-8")))
