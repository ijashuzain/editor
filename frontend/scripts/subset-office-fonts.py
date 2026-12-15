# Makes public/fonts/NotoSans-Regular.ttf and NotoSans-Bold.ttf, the fonts the
# invoice maker and resume builder embed in their PDFs. Noto Sans (SIL Open Font
# License, public/fonts/NotoSans-OFL.txt) comes from github.com/google/fonts as one
# variable font; this keeps the 400 and 700 weights and only Latin, punctuation and
# currency signs (including the rupee sign), about 110 KB each.
#
#   pip install fonttools
#   curl -LO 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosans/NotoSans%5Bwdth,wght%5D.ttf'
#   python3 scripts/subset-office-fonts.py 'NotoSans[wdth,wght].ttf' public/fonts
#
# Keep RANGES in step with PDF_CHARS in src/office/chars.ts.

import os
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src, out = sys.argv[1], sys.argv[2]
RANGES = "U+0020-007E,U+00A0-024F,U+0300-036F,U+1E00-1EFF,U+2000-206F,U+20A0-20C0,U+2100-214F,U+2190-2199,U+2212,U+2022,U+25CF,U+2713,U+2715"
for w, name in [(400, 'Regular'), (700, 'Bold')]:
    f = TTFont(src)
    inst = instancer.instantiateVariableFont(f, {"wght": w, "wdth": 100}, updateFontNames=True)
    p = f"{out}/NotoSans-{name}.full.ttf"
    inst.save(p)
    opts = subset.Options(); opts.layout_features = ['kern', 'liga', 'ccmp', 'mark', 'mkmk']; opts.name_IDs = ['*']; opts.notdef_outline = True; opts.hinting = False
    ft = subset.load_font(p, opts)
    s = subset.Subsetter(opts); s.populate(unicodes=subset.parse_unicodes(RANGES)); s.subset(ft)
    subset.save_font(ft, f"{out}/NotoSans-{name}.ttf", opts)
    os.remove(p)
