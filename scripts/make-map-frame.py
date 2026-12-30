# Draws the eight pictures of the gold map frame (site/images/site/map-frame/).
# Run from that folder: python3 ../../../../scripts/make-map-frame.py .
# Not part of the deploy; only needed if the frame design changes (then give the files new names, images are cached for a week).
import math, os, sys
out = sys.argv[1]
GOLD, INK = '#D9A441', '#15110D'
k = 5 * math.sqrt(2)  # 5px band measured square to the diagonal
inner = 50 + k - 5     # where the diagonal band meets the 5px bars
band = f'<path fill-rule="evenodd" d="M50 0H1070L1120 50V667L1070 717H50L0 667V50ZM57 13H1063L1107 57V660L1063 704H57L13 660V57Z" fill="{INK}"/>'
lines = (f'<path d="M50 0H1070L1120 50V667L1070 717H50L0 667V50Z" stroke="{GOLD}" stroke-width="2"/>'
         f'<path d="M57 13H1063L1107 57V660L1063 704H57L13 660V57Z" stroke="{GOLD}" stroke-width="1.25"/>')
# One corner accent, drawn for the top left and mirrored for the others:
# the dark cut corner, then ONE gold band of even thickness (5) that runs along the top,
# down the diagonal and along the side, with the same tapered ends on both sides.
acc = (f'<path d="M-4 -4H50V0L0 50H-4Z" fill="{INK}"/>'
       f'<path d="M230 0H50L0 50V170L5 158V{inner+5-5:.2f}L{inner:.2f} 5H218Z" fill="{GOLD}"/>')
# note: the band's inner corner points are (5, 50+k) and (50+k-5+5... ) computed below
p1 = (5, 50 + k - 5)   # on the side bar's inner edge x=5
p2 = (50 + k - 5, 5)   # on the top bar's inner edge y=5
acc = (f'<path d="M-4 -4H50V0L0 50H-4Z" fill="{INK}"/>'
       f'<path d="M230 0H50L0 50V170L5 158V{p1[1]:.2f}L{p2[0]:.2f} 5H218Z" fill="{GOLD}"/>')
corners = {
  'tl': '', 'tr': 'translate(1120 0) scale(-1 1)',
  'bl': 'translate(0 717) scale(1 -1)', 'br': 'translate(1120 717) scale(-1 -1)'}
accents = ''.join(f'<g transform="{t}">{acc}</g>' if t else f'<g>{acc}</g>' for t in corners.values())
body = band + lines + accents
C = 240
pieces = {
  'corner-tl': (-4, -4, C, C, False), 'corner-tr': (1124 - C, -4, C, C, False),
  'corner-bl': (-4, 721 - C, C, C, False), 'corner-br': (1124 - C, 721 - C, C, C, False),
  'edge-top': (C - 4, -4, 1128 - 2 * C, 84, True), 'edge-bottom': (C - 4, 637, 1128 - 2 * C, 84, True),
  'edge-left': (-4, C - 4, 84, 725 - 2 * C, True), 'edge-right': (1040, C - 4, 84, 725 - 2 * C, True)}
for name, (x, y, w, h, stretch) in pieces.items():
  kind = 'An edge of the frame around the map: css/world.css stretches it between two corners.' if stretch else 'A corner of the frame around the map, with its gold accent: always keeps its shape.'
  par = ' preserveAspectRatio="none"' if stretch else ''
  svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w}" height="{h}"{par} fill="none">\n'
         f'<!-- {kind} All gold is one color and every accent band is 5 wide, so corners and edges join without a step. Colors match base.css: gold, and candle ink for the dark band. -->\n'
         f'{body}\n</svg>\n')
  open(os.path.join(out, name + '.svg'), 'w').write(svg)
print('ok', p1, p2)
