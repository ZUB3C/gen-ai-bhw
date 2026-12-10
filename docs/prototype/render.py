"""Render the two instrument states used by the prototype and its illustrations."""
from html import escape
from pathlib import Path
import math
import subprocess

ROOT = Path(__file__).resolve().parent
FIGURES = ROOT.parent / "figures"
FIGURES.mkdir(exist_ok=True)
for scanned, name in enumerate(("before", "after")):
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="960" height="472" viewBox="0 0 960 472"><rect width="960" height="472" fill="#f4f2e9"/>']

    def add(markup):
        parts.append(markup)

    def label(x, y, words, size=18, color="#123e43", bold=False):
        weight = 700 if bold else 400
        add(f'<text x="{x}" y="{y}" fill="{color}" font-family="DejaVu Sans" font-size="{size}" font-weight="{weight}">{escape(words)}</text>')

    label(28, 45, "Обратный курс", 33, bold=True)
    label(728, 42, f"Ход  {4 + scanned:02}", 23)
    label(28, 88, "Подводная карта", 19)
    add('<defs><clipPath id="sea"><rect x="28" y="102" width="600" height="300"/></clipPath></defs><g clip-path="url(#sea)"><rect x="28" y="102" width="600" height="300" fill="#104950"/>')
    for i in range(16):
        points = " ".join(f"{x},{95+i*26+19*math.sin(x/74+i/4)+10*math.cos(x/37):.1f}" for x in range(20,650,5))
        add(f'<polyline points="{points}" fill="none" stroke="#327077"/>')
    for x in range(28,629,60):
        add(f'<path d="M{x} 102v300" stroke="#699094" opacity=".5"/>')
    for y in range(102,403,60):
        add(f'<path d="M28 {y}h600" stroke="#699094" opacity=".5"/>')
    for x,y in [(118,192),(358,312),(418,312),(538,192)]:
        add(f'<path d="M{x-25} {y+20}l7 -27 18 -14 21 17 4 24z" fill="#779393"/>')
    add('<path d="M58 312h180v-60" fill="none" stroke="#afdcd7" stroke-width="3" stroke-dasharray="6 6"/><rect x="42" y="297" width="32" height="30" rx="3" fill="#e1eadd"/><path d="M48 304h20m-20 6h20" stroke="#104950" stroke-width="3"/><rect x="217" y="243" width="42" height="20" rx="10" fill="#ffe5b1"/><circle cx="248" cy="252" r="5" fill="#104950"/><path d="M231 243v-7h9" fill="none" stroke="#ffe5b1" stroke-width="4"/>')
    if scanned:
        add('<rect x="349" y="177" width="18" height="34" rx="7" fill="#ffa253"/><rect x="354" y="172" width="8" height="6" fill="#ffa253"/><path d="M350 194h16" stroke="#593c27" stroke-width="3"/>')
    add('</g>')
    label(28, 438, "Станция   ···   Путь обратно", 17)
    if scanned:
        label(424, 438, "●  Баллон с воздухом", 16, "#9b4814")
    for y,title,value in [(122,"Запас воздуха",f"{12-scanned} / 16"),(238,"Заряд гидролокатора",f"{3-scanned} / 3")]:
        label(656,y,title,19)
        label(656,y+49,value,37,bold=True)
    add('<rect x="656" y="323" width="270" height="58" rx="7" fill="#14545a"/>')
    label(716,360,"Поиск рядом",21,"white",True)
    label(656,424,"Найден баллон" if scanned else "Аппарат готов к поиску",17)
    add('</svg>')
    svg = ROOT / f"{name}.svg"
    svg.write_text("".join(parts))
    subprocess.run(["rsvg-convert", "-o", FIGURES / f"{name}.png", svg],check=True)
