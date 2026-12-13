"""Make the static font instances the build embeds, from the variable fonts in ../fonts-src/.
Get the variable TTFs from github.com/google/fonts (ofl/notosanstc, ofl/notoseriftc, ofl/jetbrainsmono) and save them as
fonts-src/NotoSansTC.ttf, fonts-src/NotoSerifTC.ttf, fonts-src/JetBrainsMono.ttf. Then: python -I engine/tools/make-fonts.py"""
import pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT.parent / 'fonts-src'; OUT = ROOT / 'vendor' / 'fonts'; OUT.mkdir(parents=True, exist_ok=True)
for name, weights in [('NotoSansTC', [300, 400, 500, 700, 900]), ('NotoSerifTC', [500, 700, 900]), ('JetBrainsMono', [400, 600])]:
    for w in weights:
        f = instancer.instantiateVariableFont(TTFont(SRC / f'{name}.ttf'), {'wght': w})
        f.save(OUT / f'{name}-{w}.ttf'); print('wrote', f'{name}-{w}.ttf')
