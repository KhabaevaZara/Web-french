#!/usr/bin/env python3
import os, re, time

ROOT = "public"
V = str(int(time.time()))

pat_css = re.compile(r'(href=")(/css/[^"?]+\.css)(")')
pat_js  = re.compile(r'(src=")(/js/[^"?]+\.js)(")')

for dp, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"): continue
        p = os.path.join(dp, fn)
        with open(p, encoding="utf-8") as f: c = f.read()
        c2 = pat_css.sub(rf'\1\2?v={V}\3', c)
        c2 = pat_js.sub(rf'\1\2?v={V}\3', c2)
        if c2 != c:
            with open(p, "w", encoding="utf-8") as f: f.write(c2)
            print("updated:", p)