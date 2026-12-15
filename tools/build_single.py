#!/usr/bin/env python3
"""index.html + css + js + data -> ერთფაილიანი docs/demo.html (გასაზიარებელი დემო)."""
import re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
h = (R/"index.html").read_text(encoding="utf-8")
css = (R/"css/style.css").read_text(encoding="utf-8")
rd = lambda p: (R/p).read_text(encoding="utf-8")
body = re.search(r"<body>(.*)</body>", h, re.S).group(1)
body = re.sub(r'<script src="[^"]+"></script>\s*', "", body)
head = re.search(r"<head>(.*)</head>", h, re.S).group(1)
head = re.sub(r'<meta charset[^>]*>\s*|<meta name="viewport"[^>]*>\s*|<link rel="stylesheet" href="css/style.css">\s*', "", head)
out = f"{head}\n<style>\n{css}\n</style>\n{body}\n<script>\n{rd('data/courses.js')}\n</script>\n<script>\n{rd('js/recommender.js')}\n</script>\n<script>\n{rd('js/app.js')}\n</script>\n"
(R/"docs/demo.html").write_text(out, encoding="utf-8"); print(len(out)//1024, "KB")
