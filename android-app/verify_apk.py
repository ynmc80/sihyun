#!/usr/bin/env python3
"""APK 안에 웹 자산이 모두 들어갔는지 확인합니다 (흰 화면 방지용 검증).

사용법: python3 android-app/verify_apk.py <apk 파일>
"""
import os
import sys
import zipfile

REQUIRED = [
    "assets/www/index.html",
    "assets/www/makeup.html",
    "assets/www/recipe.html",
    "assets/www/coordi.html",
    "assets/www/eng.html",
    "assets/www/vocab.html",
    "assets/www/poetry.html",
    "assets/www/novel.html",
    "assets/www/math.html",
    "assets/www/history.html",
    "assets/www/grammar.html",
    "assets/www/life.html",
    "assets/www/tools.html",
    "assets/www/timeguard.js",
    "assets/www/sw.js",
    "assets/www/manifest.webmanifest",
    "assets/www/icon-192.png",
    "assets/www/songs/study-piano.mp3",
    "assets/www/songs/evening-lofi.mp3",
]


def main(path):
    z = zipfile.ZipFile(path)
    names = set(z.namelist())
    web = sorted(n for n in names if n.startswith("assets/www/"))
    print("APK: %s" % path)
    print("APK 크기: %s bytes" % format(os.path.getsize(path), ","))
    print("assets/www 항목: %d개" % len(web))
    for n in web:
        print("  %s (%s)" % (n, format(z.getinfo(n).file_size, ",")))
    missing = [r for r in REQUIRED if r not in names]
    if missing:
        print("!! 빠진 웹 자산: %s" % ", ".join(missing))
        return 1
    print("웹 자산 검증 통과")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
