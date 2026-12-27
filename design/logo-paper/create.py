from pathlib import Path

ROOT = Path(__file__).parent
INK = "#14162B"
INDIGO = "#262B63"
LIME = "#E3FF3B"
PAPER = "#F3F4F8"

# Symbols use a 72 × 72 coordinate space.
MARKS = {
    "01-highlight": """
      <path fill="INK" d="M3 16 25 10 35 17v45L24 55 3 61z"/>
      <path fill="INDIGO" d="m38 17 12-7 19 5v44l-20-5-11 8z"/>
      <path fill="LIME" d="m44 27 17-5v7l-17 5z"/>
      <path fill="LIME" d="m44 39 17-5v5l-17 5z"/>
    """,
    "02-bookmark": """
      <path fill="INK" d="M14 5h35l11 11v51L37 56 14 67z"/>
      <path fill="LIME" d="M23 15h26l4 4v7H23z"/>
      <path fill="PAPER" d="M23 33h24v5H23zm0 10h17v5H23z"/>
    """,
    "03-page-stack": """
      <path fill="INDIGO" d="m4 43 32-17 32 17-32 19z"/>
      <path fill="INK" d="m4 32 32-17 32 17-32 19z"/>
      <path fill="LIME" d="M4 21 36 4l23 12-32 18z"/>
      <path fill="INK" d="m27 34 32-18 9 5-32 19z"/>
    """,
}

for name, paths in MARKS.items():
    for mode in ("light", "dark"):
        colors = {
            "INK": INK if mode == "light" else PAPER,
            "INDIGO": INDIGO if mode == "light" else "#B4B8D0",
            "LIME": LIME,
            "PAPER": PAPER if mode == "light" else INK,
        }
        mark = paths
        for key, value in colors.items():
            mark = mark.replace(key, value)
        mark = mark.strip()
        icon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" role="img" aria-label="BookWorld">{mark}</svg>'
        logo = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 84" role="img" aria-label="BookWorld">
  <g transform="translate(5 6)">{mark}</g>
  <text x="89" y="57" fill="{colors['INK']}" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" font-size="42" font-weight="700" letter-spacing="-2.3">BookWorld</text>
</svg>"""
        (ROOT / f"{name}-{mode}.svg").write_text(logo, encoding="utf-8")
        (ROOT / f"{name}-icon-{mode}.svg").write_text(icon, encoding="utf-8")
