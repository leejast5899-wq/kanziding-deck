"""Contact sheet of all PNGs in a folder → <folder>/s.jpg (2 columns). Usage: python -I tools/sheet.py <dir> [cols]"""
import sys, glob, os
from PIL import Image
d = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 2
fs = sorted(glob.glob(os.path.join(d, '*.png'))); ims = [Image.open(f).convert('RGB').resize((960, 540)) for f in fs]
if not ims: sys.exit('no pngs')
W = Image.new('RGB', (960 * cols, 540 * ((len(ims) + cols - 1) // cols)))
for i, im in enumerate(ims): W.paste(im, ((i % cols) * 960, (i // cols) * 540))
W.save(os.path.join(d, 's.jpg'), quality=86); print([os.path.basename(f) for f in fs])
