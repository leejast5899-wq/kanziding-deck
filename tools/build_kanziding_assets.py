"""Generate cohesive hand-cut paper-diorama assets (keyart, 7 RGBA standees, 4 16:9 diorama cards)
for 《凌晨兩點的崁仔頂》 using Headless Chrome + Pillow + NumPy, and update deck/scenes/lib/cast.js."""
import json
import pathlib
import subprocess
import tempfile
import numpy as np
from PIL import Image, ImageFilter

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'deck' / 'assets'
ASSETS.mkdir(parents=True, exist_ok=True)

COMMON_DEFS = """
<defs>
  <filter id="paperGrain" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="17" result="noise"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 0.08 0" in="noise" result="tint"/>
    <feComposite in="tint" in2="SourceGraphic" operator="atop"/>
  </filter>
  <filter id="cutShadow" x="-15%" y="-15%" width="130%" height="130%">
    <feDropShadow dx="3" dy="6" stdDeviation="5" flood-color="#05070d" flood-opacity="0.55"/>
  </filter>
  <filter id="lampGlow" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="18" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <linearGradient id="skinWarm" x1="0.1" y1="0" x2="0.9" y2="1">
    <stop offset="0%" stop-color="#f2cfb3"/><stop offset="55%" stop-color="#d7a683"/><stop offset="100%" stop-color="#a57254"/>
  </linearGradient>
  <linearGradient id="apronNavy" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#2c445c"/><stop offset="55%" stop-color="#1c2d3f"/><stop offset="100%" stop-color="#101a26"/>
  </linearGradient>
  <linearGradient id="bootDark" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#253140"/><stop offset="50%" stop-color="#141b24"/><stop offset="100%" stop-color="#0b1017"/>
  </linearGradient>
  <linearGradient id="shirtCream" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f3eadb"/><stop offset="65%" stop-color="#dfd1bc"/><stop offset="100%" stop-color="#baa890"/>
  </linearGradient>
  <linearGradient id="jacketNavy" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#355270"/><stop offset="55%" stop-color="#21354a"/><stop offset="100%" stop-color="#13202e"/>
  </linearGradient>
  <linearGradient id="amberLight" x1="0.5" y1="0" x2="0.5" y2="1">
    <stop offset="0%" stop-color="#ffe7a8" stop-opacity="0.95"/>
    <stop offset="35%" stop-color="#ffae42" stop-opacity="0.34"/>
    <stop offset="100%" stop-color="#ff9429" stop-opacity="0.0"/>
  </linearGradient>
  <pattern id="stripedTowel" width="24" height="24" patternUnits="userSpaceOnUse">
    <rect width="24" height="24" fill="#f7f2e8"/>
    <rect x="0" y="0" width="7" height="24" fill="#d44235"/>
    <rect x="12" y="0" width="4" height="24" fill="#d44235"/>
  </pattern>
  <pattern id="brickPat" width="64" height="32" patternUnits="userSpaceOnUse">
    <rect width="64" height="32" fill="#5e2a22"/>
    <rect x="1" y="1" width="30" height="14" rx="1" fill="#8b3d30"/>
    <rect x="33" y="1" width="30" height="14" rx="1" fill="#7c3428"/>
    <rect x="17" y="17" width="30" height="14" rx="1" fill="#944335"/>
    <rect x="-15" y="17" width="30" height="14" rx="1" fill="#773126"/>
    <rect x="49" y="17" width="30" height="14" rx="1" fill="#85392c"/>
  </pattern>
</defs>
"""

def auctioneer_svg(inspect=False):
    arm_r = (
        '<path d="M365,285 L435,385 L412,402 L348,312 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>'
        '<circle cx="430" cy="398" r="15" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="1.5"/>'
        if inspect else
        '<path d="M362,272 L448,148 L472,164 L382,298 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>'
        '<path d="M446,146 L456,112 L465,114 L460,144 L470,110 L479,113 L471,145 L482,118 L490,122 L478,154 L468,166 L446,156 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="1.5"/>'
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <!-- Trousers & Rain Boots -->
  <path d="M235,690 L225,900 L282,900 L292,695 Z" fill="#2d3036"/>
  <path d="M308,695 L318,900 L375,900 L365,690 Z" fill="#23262b"/>
  <path d="M220,885 L286,885 L290,1115 C290,1132 276,1140 256,1140 L196,1140 C180,1140 176,1126 186,1110 L216,1082 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M314,885 L380,885 L392,1112 C396,1130 384,1140 364,1140 L318,1140 C304,1140 302,1128 306,1112 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <rect x="182" y="1126" width="108" height="14" rx="5" fill="#46515e"/>
  <rect x="304" y="1126" width="90" height="14" rx="5" fill="#46515e"/>

  <!-- Cream Collared Shirt -->
  <path d="M210,248 L390,248 L412,350 L372,362 L362,315 L365,540 L235,540 L238,315 L228,362 L188,350 Z" fill="url(#shirtCream)" stroke="#e8c98a" stroke-width="2"/>
  <polygon points="265,248 300,295 335,248 318,240 300,268 282,240" fill="#e5d7c3" stroke="#b9a78e" stroke-width="1.5"/>

  <!-- Dark Navy Waterproof Market Apron -->
  <path d="M242,272 L358,272 L378,735 L222,735 Z" fill="url(#apronNavy)" stroke="#e8c98a" stroke-width="2.2"/>
  <path d="M254,248 L266,248 L266,282 L254,282 Z M334,248 L346,248 L346,282 L334,282 Z" fill="#172536"/>
  <path d="M236,445 L364,445 L364,458 L236,458 Z" fill="#111c29"/>
  <path d="M245,480 L355,545 L240,635 Z" fill="#263c52" opacity="0.45"/>

  <!-- Right Arm (Auction Gesture or Inspecting Fish) -->
  {arm_r}

  <!-- Left Arm + Signature Red-and-White Striped Auction Towel -->
  <path d="M225,288 L195,412 L272,428 L276,402 L226,390 L246,302 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <ellipse cx="282" cy="416" rx="18" ry="13" fill="url(#skinWarm)"/>
  <!-- Red-and-white striped towel draped over left forearm -->
  <path d="M212,388 L272,384 L284,548 L254,554 L244,544 L222,552 Z" fill="url(#stripedTowel)" stroke="#d8b068" stroke-width="2"/>
  <path d="M244,386 L248,546" stroke="#c8bdb0" stroke-width="2"/>

  <!-- Neck & Head (Veteran Taiwanese Auctioneer) -->
  <rect x="278" y="212" width="44" height="44" rx="12" fill="url(#skinWarm)"/>
  <path d="M252,135 C252,96 348,96 348,135 L346,192 C346,222 324,238 300,238 C276,238 254,222 254,192 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <!-- Silver-grey hair -->
  <path d="M250,145 C246,98 354,95 350,145 C342,122 318,116 296,118 C274,120 258,128 250,145 Z" fill="#cfd4dc" stroke="#e8c98a" stroke-width="1.5"/>
  <!-- Brows, eyes, calling mouth -->
  <path d="M268,154 L290,150 M310,150 L332,154" stroke="#5a4638" stroke-width="4" stroke-linecap="round"/>
  <circle cx="280" cy="164" r="3.5" fill="#1e1815"/><circle cx="320" cy="164" r="3.5" fill="#1e1815"/>
  <path d="M298,162 L294,186 L306,186" fill="none" stroke="#9e6d50" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="300" cy="208" rx="13" ry="9" fill="#6b2c28" stroke="#9e6d50" stroke-width="2"/>
</g>
</svg>"""

def buyer_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <!-- Trousers & Boots -->
  <path d="M235,685 L228,905 L284,905 L292,690 Z" fill="#23272e"/>
  <path d="M308,690 L316,905 L372,905 L365,685 Z" fill="#1b1e24"/>
  <path d="M224,890 L286,890 L290,1120 C290,1134 276,1140 256,1140 L198,1140 C184,1140 180,1128 190,1112 L220,1085 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M314,890 L376,890 L388,1115 C392,1130 380,1140 362,1140 L318,1140 C306,1140 304,1128 308,1112 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>

  <!-- Navy Utility Work Jacket -->
  <path d="M204,252 L396,252 L416,565 L368,565 L365,692 L235,692 L232,565 L184,565 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="2.2"/>
  <rect x="282" y="252" width="36" height="310" fill="#18222e"/>
  <rect x="242" y="340" width="44" height="52" rx="4" fill="#263d54" stroke="#e8c98a" stroke-width="1.2"/>
  <rect x="314" y="340" width="44" height="52" rx="4" fill="#263d54" stroke="#e8c98a" stroke-width="1.2"/>

  <!-- Right Arm: Subtle Two-Finger Bidding Gesture -->
  <path d="M388,278 L442,368 L474,312 L494,322 L454,405 L430,402 L372,315 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M472,312 L468,274 L478,273 L483,308 L494,275 L503,279 L492,316 L474,322 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="1.5"/>

  <!-- Left Arm Holding Waterproof Ledger -->
  <path d="M210,278 L182,402 L262,425 L268,398 L214,382 L234,295 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="2"/>
  <polygon points="245,382 325,365 340,425 260,442" fill="#d8cfc0" stroke="#e8c98a" stroke-width="2"/>
  <line x1="255" y1="395" x2="318" y2="381" stroke="#4a5568" stroke-width="3"/>
  <line x1="260" y1="410" x2="312" y2="398" stroke="#4a5568" stroke-width="3"/>

  <!-- Head + Dark Charcoal Baseball Cap -->
  <rect x="278" y="214" width="44" height="42" rx="10" fill="url(#skinWarm)"/>
  <path d="M254,142 C254,104 346,104 346,142 L344,195 C344,222 322,236 300,236 C278,236 256,222 256,195 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M248,142 C248,96 352,96 352,142 Z" fill="#22262e" stroke="#e8c98a" stroke-width="2"/>
  <path d="M246,140 L376,148 C372,158 340,158 248,148 Z" fill="#161920" stroke="#e8c98a" stroke-width="1.5"/>
  <path d="M270,162 L292,160 M310,160 L332,162" stroke="#2d231c" stroke-width="4" stroke-linecap="round"/>
  <circle cx="282" cy="172" r="3.5" fill="#181412"/><circle cx="320" cy="172" r="3.5" fill="#181412"/>
  <line x1="286" y1="208" x2="316" y2="208" stroke="#8c5b43" stroke-width="3" stroke-linecap="round"/>
</g>
</svg>"""

def apprentice_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <path d="M238,690 L228,905 L284,905 L292,695 Z" fill="#262a30"/>
  <path d="M308,695 L316,905 L372,905 L362,690 Z" fill="#1d2026"/>
  <path d="M224,890 L286,890 L290,1120 C290,1134 276,1140 256,1140 L198,1140 C184,1140 180,1128 190,1112 L220,1085 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M314,890 L376,890 L388,1115 C392,1130 380,1140 362,1140 L318,1140 C306,1140 304,1128 308,1112 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>

  <!-- Olive-grey T-shirt -->
  <path d="M208,250 L392,250 L414,358 L372,368 L364,316 L364,540 L236,540 L236,316 L228,368 L186,358 Z" fill="#7c8275" stroke="#e8c98a" stroke-width="2"/>
  <!-- Navy Apron + Towel tucked at waist -->
  <path d="M244,274 L356,274 L374,730 L226,730 Z" fill="url(#apronNavy)" stroke="#e8c98a" stroke-width="2.2"/>
  <path d="M322,452 L368,452 L376,580 L330,584 Z" fill="url(#stripedTowel)" stroke="#d8b068" stroke-width="1.8"/>

  <!-- Right Arm holding Metal Fish Hook -->
  <path d="M372,316 L402,435 L380,442 L352,330 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="1.8"/>
  <rect x="372" y="432" width="34" height="14" rx="5" fill="#8b5a2b"/>
  <path d="M388,446 L388,492 C388,522 350,522 350,492 C350,480 358,472 365,470" fill="none" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/>

  <!-- Left Arm pointing toward crate -->
  <path d="M226,316 L165,412 L184,424 L244,335 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="1.8"/>

  <!-- Young Head -->
  <rect x="280" y="212" width="40" height="42" rx="10" fill="url(#skinWarm)"/>
  <path d="M256,140 C256,102 344,102 344,140 L342,192 C342,218 322,232 300,232 C278,232 258,218 258,192 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M252,148 C248,96 352,96 348,148 L338,128 L322,138 L304,124 L284,138 L266,126 Z" fill="#1c1f24" stroke="#e8c98a" stroke-width="1.5"/>
  <circle cx="282" cy="168" r="3.5" fill="#181412"/><circle cx="318" cy="168" r="3.5" fill="#181412"/>
  <path d="M288,204 Q300,212 312,204" fill="none" stroke="#8c5b43" stroke-width="2.8" stroke-linecap="round"/>
</g>
</svg>"""

def dp_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <!-- Backpack silhouette behind shoulders -->
  <rect x="202" y="255" width="76" height="230" rx="22" fill="#181c22" stroke="#e8c98a" stroke-width="2"/>
  <!-- Dark Trousers & Sneakers -->
  <path d="M238,680 L230,1085 L282,1085 L292,685 Z" fill="#22252b"/>
  <path d="M308,685 L318,1085 L370,1085 L362,680 Z" fill="#191c21"/>
  <path d="M214,1080 L286,1080 L292,1132 L192,1132 C182,1132 182,1116 196,1104 Z" fill="#2a303a" stroke="#e8c98a" stroke-width="2"/>
  <path d="M314,1080 L386,1080 L404,1104 C418,1116 418,1132 406,1132 L310,1132 Z" fill="#2a303a" stroke="#e8c98a" stroke-width="2"/>

  <!-- Navy Windbreaker Jacket -->
  <path d="M206,250 L394,250 L414,570 L368,570 L365,685 L235,685 L232,570 L186,570 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="2.2"/>
  <line x1="300" y1="250" x2="300" y2="570" stroke="#e8c98a" stroke-width="1.5"/>

  <!-- Monopod Pole (Floor to Camera) -->
  <rect x="424" y="340" width="12" height="792" rx="4" fill="#1e242b" stroke="#e8c98a" stroke-width="1.5"/>
  <rect x="420" y="540" width="20" height="16" rx="3" fill="#3b4452"/>
  <rect x="420" y="760" width="20" height="16" rx="3" fill="#3b4452"/>

  <!-- Sony ZV-E1 Compact Cinema Camera + Lens + Shotgun Mic -->
  <rect x="386" y="274" width="76" height="52" rx="8" fill="#181b20" stroke="#e8c98a" stroke-width="2"/>
  <rect x="462" y="282" width="46" height="36" rx="5" fill="#262c36" stroke="#e8c98a" stroke-width="1.8"/>
  <circle cx="508" cy="300" r="14" fill="#0f172a" stroke="#58c0e6" stroke-width="2"/>
  <rect x="396" y="250" width="68" height="16" rx="8" fill="#333942" stroke="#e8c98a" stroke-width="1.2"/>

  <!-- Arms holding camera & monopod -->
  <path d="M376,282 L416,326 L402,344 L360,305 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="1.8"/>
  <path d="M222,285 L268,385 L418,378 L418,356 L284,360 L244,280 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="1.8"/>

  <!-- Head -->
  <rect x="280" y="210" width="40" height="42" rx="10" fill="url(#skinWarm)"/>
  <path d="M256,138 C256,100 344,100 344,138 L342,190 C342,216 322,230 300,230 C278,230 258,216 258,190 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M252,146 C248,94 352,94 348,146 L334,124 L312,132 L292,122 L270,134 Z" fill="#181b20" stroke="#e8c98a" stroke-width="1.5"/>
  <circle cx="284" cy="166" r="3.5" fill="#181412"/><circle cx="320" cy="166" r="3.5" fill="#181412"/>
</g>
</svg>"""

def sound_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <path d="M238,680 L230,1085 L282,1085 L292,685 Z" fill="#22252b"/>
  <path d="M308,685 L318,1085 L370,1085 L362,680 Z" fill="#191c21"/>
  <path d="M214,1080 L286,1080 L292,1132 L192,1132 C182,1132 182,1116 196,1104 Z" fill="#2a303a" stroke="#e8c98a" stroke-width="2"/>
  <path d="M314,1080 L386,1080 L404,1104 C418,1116 418,1132 406,1132 L310,1132 Z" fill="#2a303a" stroke="#e8c98a" stroke-width="2"/>

  <!-- Grey Long-sleeve + Charcoal Utility Vest -->
  <path d="M206,250 L394,250 L414,565 L368,565 L365,685 L235,685 L232,565 L186,565 Z" fill="#6b7280" stroke="#e8c98a" stroke-width="2"/>
  <path d="M232,250 L368,250 L374,565 L226,565 Z" fill="#2d333b" stroke="#e8c98a" stroke-width="2"/>
  <rect x="242" y="340" width="44" height="58" rx="4" fill="#3b424c" stroke="#e8c98a" stroke-width="1.2"/>
  <rect x="314" y="340" width="44" height="58" rx="4" fill="#3b424c" stroke="#e8c98a" stroke-width="1.2"/>

  <!-- Field Recorder at Hip + Coiled Cable -->
  <rect x="320" y="455" width="78" height="56" rx="6" fill="#1e242c" stroke="#58c0e6" stroke-width="2"/>
  <rect x="332" y="466" width="34" height="20" rx="2" fill="#fef3c7"/>
  <path d="M320,490 Q240,560 185,435" fill="none" stroke="#111827" stroke-width="5"/>

  <!-- Directional Shotgun Mic with Windjammer -->
  <path d="M222,285 L178,415 L202,424 L242,302 Z" fill="#6b7280" stroke="#e8c98a" stroke-width="1.8"/>
  <rect x="172" y="395" width="16" height="44" rx="5" fill="#1f2937"/>
  <rect x="112" y="342" width="96" height="32" rx="16" transform="rotate(-24 160 358)" fill="#4b5563" stroke="#e8c98a" stroke-width="1.8"/>

  <!-- Head + Over-Ear Monitoring Headphones around Neck -->
  <rect x="280" y="210" width="40" height="42" rx="10" fill="url(#skinWarm)"/>
  <ellipse cx="264" cy="248" rx="18" ry="22" fill="#1f2937" stroke="#e8c98a" stroke-width="2"/>
  <ellipse cx="336" cy="248" rx="18" ry="22" fill="#1f2937" stroke="#e8c98a" stroke-width="2"/>
  <path d="M256,138 C256,100 344,100 344,138 L342,190 C342,216 322,230 300,230 C278,230 258,216 258,190 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M252,146 C248,94 352,94 348,146 L332,126 L300,122 L268,128 Z" fill="#181b20" stroke="#e8c98a" stroke-width="1.5"/>
  <circle cx="282" cy="166" r="3.5" fill="#181412"/><circle cx="318" cy="166" r="3.5" fill="#181412"/>
</g>
</svg>"""

def guide_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1200" width="600" height="1200">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <path d="M242,680 L236,905 L286,905 L294,685 Z" fill="#232a36"/>
  <path d="M306,685 L314,905 L364,905 L358,680 Z" fill="#1b212b"/>
  <path d="M230,890 L288,890 L292,1120 C292,1134 278,1140 258,1140 L212,1140 C198,1140 194,1128 204,1112 L226,1085 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M312,890 L370,890 L380,1115 C384,1130 372,1140 356,1140 L318,1140 C306,1140 304,1128 308,1112 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>

  <!-- Cream Shirt + Warm Terracotta Cardigan -->
  <path d="M214,252 L386,252 L404,585 L200,585 Z" fill="#b86b35" stroke="#e8c98a" stroke-width="2.2"/>
  <polygon points="266,252 334,252 324,585 276,585" fill="url(#shirtCream)"/>

  <!-- Right Arm pointing -->
  <path d="M222,285 L154,232 L168,214 L238,266 Z" fill="#b86b35" stroke="#e8c98a" stroke-width="1.8"/>
  <!-- Left Arm holding Illustrated Marine Fish Booklet -->
  <path d="M376,285 L392,408 L314,424 L310,398 L364,386 L354,295 Z" fill="#b86b35" stroke="#e8c98a" stroke-width="1.8"/>
  <polygon points="242,374 302,386 302,446 242,434" fill="#3a6b8c" stroke="#e8c98a" stroke-width="1.8"/>
  <polygon points="302,386 362,374 362,434 302,446" fill="#4b82a6" stroke="#e8c98a" stroke-width="1.8"/>
  <ellipse cx="272" cy="410" rx="16" ry="7" fill="#e2e8f0"/>
  <ellipse cx="332" cy="410" rx="16" ry="7" fill="#e2e8f0"/>

  <!-- Head + Ponytail -->
  <path d="M332,165 C365,175 378,215 362,248 C346,232 336,208 328,185 Z" fill="#1e2024"/>
  <rect x="282" y="212" width="36" height="42" rx="10" fill="url(#skinWarm)"/>
  <path d="M258,140 C258,104 342,104 342,140 L340,192 C340,216 320,230 300,230 C280,230 260,216 260,192 Z" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M254,154 C252,98 348,98 346,154 C336,128 312,124 294,132 C276,138 262,144 254,154 Z" fill="#1e2024" stroke="#e8c98a" stroke-width="1.5"/>
  <circle cx="284" cy="168" r="3.3" fill="#181412"/><circle cx="318" cy="168" r="3.3" fill="#181412"/>
  <path d="M288,202 Q300,211 312,202" fill="none" stroke="#9e5b48" stroke-width="2.6" stroke-linecap="round"/>
</g>
</svg>"""

def market_diorama_svg(daytime=False):
    sky_top = "#6e8299" if daytime else "#070c18"
    sky_bot = "#b4c3d1" if daytime else "#132238"
    street_col = "#8b929a" if daytime else "#141c28"
    lamps = ""
    if not daytime:
        for lx, ly, sc in [(980, 290, 1.0), (1240, 320, 0.85), (1460, 345, 0.72), (1650, 365, 0.6)]:
            lamps += f"""
            <polygon points="{lx-20*sc},{ly} {lx+20*sc},{ly} {lx+240*sc},{ly+560*sc} {lx-240*sc},{ly+560*sc}" fill="url(#amberLight)"/>
            <line x1="{lx}" y1="120" x2="{lx}" y2="{ly-24*sc}" stroke="#1e242b" stroke-width="{5*sc}"/>
            <path d="M{lx-46*sc},{ly} Q{lx},{ly-38*sc} {lx+46*sc},{ly} Z" fill="#3a332e" stroke="#e8c98a" stroke-width="1.5"/>
            <circle cx="{lx}" cy="{ly+6*sc}" r="{14*sc}" fill="#fff3c4" filter="url(#lampGlow)"/>
            """
    else:
        for lx, ly, sc in [(980, 290, 1.0), (1240, 320, 0.85), (1460, 345, 0.72)]:
            lamps += f"""
            <line x1="{lx}" y1="120" x2="{lx}" y2="{ly-24*sc}" stroke="#4b5563" stroke-width="{5*sc}"/>
            <path d="M{lx-46*sc},{ly} Q{lx},{ly-38*sc} {lx+46*sc},{ly} Z" fill="#6b7280" stroke="#d1d5db" stroke-width="1.2"/>
            <circle cx="{lx}" cy="{ly+6*sc}" r="{11*sc}" fill="#d1d5db"/>
            """

    shutters_or_crates = ""
    if daytime:
        # Closed corrugated metal shutters
        for sx, sw in [(1060, 260), (1360, 220), (1610, 180)]:
            shutters_or_crates += f"""
            <rect x="{sx}" y="350" width="{sw}" height="430" fill="#7c8794" stroke="#475569" stroke-width="3"/>
            <path d="M{sx},400 H{sx+sw} M{sx},450 H{sx+sw} M{sx},500 H{sx+sw} M{sx},550 H{sx+sw} M{sx},600 H{sx+sw} M{sx},650 H{sx+sw} M{sx},700 H{sx+sw}" stroke="#526070" stroke-width="3"/>
            """
    else:
        # Glowing styrofoam crates, crushed ice, silver fish & wet reflections
        for bx, by, bw, bh in [(820, 740, 230, 115), (1090, 710, 200, 100), (1330, 685, 175, 88), (1530, 755, 220, 110)]:
            shutters_or_crates += f"""
            <g filter="url(#cutShadow)">
              <rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="6" fill="#e6ecf2" stroke="#94a3b8" stroke-width="2"/>
              <polygon points="{bx+12},{by} {bx+bw-12},{by} {bx+bw-22},{by-24} {bx+22},{by-24}" fill="#bae6fd" opacity="0.85"/>
              <ellipse cx="{bx+bw*0.38}" cy="{by-12}" rx="{bw*0.24}" ry="13" transform="rotate(-8 {bx+bw*0.38} {by-12})" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.5"/>
              <ellipse cx="{bx+bw*0.65}" cy="{by-16}" rx="{bw*0.22}" ry="11" transform="rotate(6 {bx+bw*0.65} {by-16})" fill="#cbd5e1" stroke="#f8fafc" stroke-width="1.5"/>
            </g>
            """
        # Wet asphalt reflections
        shutters_or_crates += """
        <ellipse cx="1020" cy="935" rx="180" ry="26" fill="#ffbe55" opacity="0.28"/>
        <ellipse cx="1320" cy="895" rx="140" ry="20" fill="#7dd3fc" opacity="0.22"/>
        """

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
{COMMON_DEFS}
<linearGradient id="harborSky" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0%" stop-color="{sky_top}"/><stop offset="100%" stop-color="{sky_bot}"/>
</linearGradient>
<g filter="url(#paperGrain)">
  <!-- Left third: Calm Keelung Harbor paper waves & distant cranes (room for title typography) -->
  <rect x="0" y="0" width="1920" height="1080" fill="url(#harborSky)"/>
  <path d="M0,440 Q180,390 360,430 T740,410 L740,720 L0,720 Z" fill="#1b2d45" opacity="0.85"/>
  <path d="M0,510 Q210,475 420,515 T760,495 L760,760 L0,760 Z" fill="#243b59"/>
  <!-- Harbor cranes & fishing boat silhouette -->
  <path d="M460,490 L460,360 L560,310 M460,395 L535,395 M590,490 L590,380 L675,335" fill="none" stroke="#334e70" stroke-width="6"/>
  <polygon points="150,620 350,620 325,660 170,660" fill="#152336" stroke="#e8c98a" stroke-width="1.5"/>
  <rect x="210" y="582" width="68" height="38" fill="#1e324d" stroke="#e8c98a" stroke-width="1.2"/>
  <!-- Layered paper sea waves -->
  <path d="M0,665 Q160,645 320,668 T680,660 L680,1080 L0,1080 Z" fill="#142338" stroke="#e8c98a" stroke-width="1.5"/>
  <path d="M0,745 Q190,725 380,750 T720,740 L720,1080 L0,1080 Z" fill="#0e1929" stroke="#e8c98a" stroke-width="1.5"/>
  <path d="M0,835 Q220,812 440,840 T760,830 L760,1080 L0,1080 Z" fill="#09111c" stroke="#e8c98a" stroke-width="1.5"/>

  <!-- Street Ground -->
  <polygon points="640,770 1920,770 1920,1080 520,1080" fill="{street_col}"/>

  <!-- Right two-thirds: Keelung Xiao 1st Road Red-Brick Arcade Diorama -->
  <polygon points="730,110 1920,110 1920,820 730,820" fill="#19161a"/>
  <!-- Brick Arcade Arches & Pillars -->
  <path d="M720,0 H1920 V260 H1840 C1840,150 1660,150 1660,260 H1560 C1560,140 1350,140 1350,260 H1230 C1230,120 960,120 960,260 H850 V860 H720 Z" fill="url(#brickPat)" stroke="#e8c98a" stroke-width="2.5" filter="url(#cutShadow)"/>
  <rect x="708" y="825" width="154" height="65" rx="4" fill="#64748b" stroke="#e8c98a" stroke-width="2"/>
  <rect x="1195" y="250" width="68" height="560" fill="url(#brickPat)" stroke="#e8c98a" stroke-width="2"/>
  <rect x="1535" y="250" width="56" height="530" fill="url(#brickPat)" stroke="#e8c98a" stroke-width="2"/>

  {lamps}
  {shutters_or_crates}

  <!-- Outer dark diorama theatre frame -->
  <path d="M0,0 H1920 V1080 H0 Z M28,28 V1052 H1892 V28 Z" fill="#0b101b" fill-rule="evenodd"/>
</g>
</svg>"""

def towel_bid_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <rect width="1200" height="675" fill="#101826"/>
  <!-- Background brick arch & warm hanging halogen bulb -->
  <path d="M120,0 H1080 V180 C920,80 280,80 120,180 Z" fill="url(#brickPat)" opacity="0.65"/>
  <polygon points="570,95 630,95 860,675 340,675" fill="url(#amberLight)"/>
  <path d="M535,95 Q600,45 665,95 Z" fill="#3a332e" stroke="#e8c98a" stroke-width="2"/>
  <circle cx="600" cy="105" r="20" fill="#fff4cc" filter="url(#lampGlow)"/>

  <!-- Crushed-Ice Styrofoam Crate & Silver Fish -->
  <rect x="210" y="455" width="780" height="220" rx="14" fill="#e6ecf2" stroke="#94a3b8" stroke-width="3" filter="url(#cutShadow)"/>
  <polygon points="235,455 965,455 940,415 260,415" fill="#bae6fd"/>
  <ellipse cx="470" cy="435" rx="135" ry="26" transform="rotate(-6 470 435)" fill="#94a3b8" stroke="#f8fafc" stroke-width="2"/>
  <ellipse cx="730" cy="430" rx="145" ry="28" transform="rotate(5 730 430)" fill="#cbd5e1" stroke="#f8fafc" stroke-width="2"/>

  <!-- Left Sleeve (Buyer) & Right Sleeve (Auctioneer) -->
  <path d="M0,190 L380,310 L355,390 L0,330 Z" fill="url(#jacketNavy)" stroke="#e8c98a" stroke-width="2.5"/>
  <path d="M1200,190 L820,310 L845,390 L1200,330 Z" fill="url(#shirtCream)" stroke="#e8c98a" stroke-width="2.5"/>

  <!-- Clasped Hands under Red-and-White Striped Cotton Towel -->
  <ellipse cx="600" cy="348" rx="115" ry="48" fill="url(#skinWarm)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M415,245 C520,225 680,225 785,245 L825,405 C760,390 715,412 665,395 C615,380 585,405 520,392 C465,382 420,402 375,395 Z" fill="url(#stripedTowel)" stroke="#d8b068" stroke-width="2.5" filter="url(#cutShadow)"/>
</g>
</svg>"""

def bedroom_1am_svg():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
{COMMON_DEFS}
<g filter="url(#paperGrain)">
  <rect width="1200" height="675" fill="#0d1626"/>
  <!-- Midnight window with Keelung hillside lights -->
  <rect x="95" y="105" width="330" height="265" rx="6" fill="#13233c" stroke="#475569" stroke-width="6"/>
  <path d="M95,280 Q210,235 425,275 V370 H95 Z" fill="#091322"/>
  <circle cx="175" cy="315" r="4" fill="#fde68a"/><circle cx="235" cy="302" r="4" fill="#fde68a"/><circle cx="340" cy="322" r="4" fill="#fde68a"/>
  <line x1="260" y1="105" x2="260" y2="370" stroke="#475569" stroke-width="5"/>
  <line x1="95" y1="238" x2="425" y2="238" stroke="#475569" stroke-width="5"/>

  <!-- Floor -->
  <polygon points="0,545 1200,545 1200,675 0,675" fill="#182232"/>

  <!-- Bed -->
  <rect x="110" y="385" width="440" height="175" rx="8" fill="#3b2f2a" stroke="#e8c98a" stroke-width="1.5"/>
  <rect x="125" y="395" width="410" height="115" rx="6" fill="#2c445c"/>
  <rect x="135" y="365" width="115" height="42" rx="10" fill="#cbd5e1"/>

  <!-- Bedside Nightstand with Glowing 00:45 Alarm Clock + Folded Striped Towel -->
  <rect x="585" y="410" width="165" height="150" rx="6" fill="#4a382e" stroke="#e8c98a" stroke-width="1.8" filter="url(#cutShadow)"/>
  <!-- Glowing Alarm Clock -->
  <rect x="605" y="362" width="54" height="48" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="3" filter="url(#lampGlow)"/>
  <line x1="632" y1="386" x2="632" y2="372" stroke="#1e293b" stroke-width="3"/>
  <line x1="632" y1="386" x2="644" y2="392" stroke="#dc2626" stroke-width="3"/>
  <!-- Folded Striped Towel -->
  <rect x="672" y="384" width="64" height="26" rx="5" fill="url(#stripedTowel)" stroke="#d8b068" stroke-width="1.5"/>

  <!-- Bedroom Doorway + Tall Navy Rubber Rain Boots Ready to Go -->
  <rect x="860" y="135" width="225" height="420" fill="#241c18" stroke="#e8c98a" stroke-width="2"/>
  <path d="M815,435 L865,435 L868,582 L796,582 C786,582 786,570 795,560 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
  <path d="M880,435 L930,435 L938,582 L872,582 Z" fill="url(#bootDark)" stroke="#e8c98a" stroke-width="2"/>
</g>
</svg>"""

def render_svg_to_png(svg_text: str, out_png: pathlib.Path, w: int, h: int, bg_color: str = "#ffffff"):
    with tempfile.TemporaryDirectory() as td:
        td_path = pathlib.Path(td)
        html_file = td_path / "render.html"
        html_file.write_text(
            f"<!doctype html><html><body style='margin:0;background:{bg_color};overflow:hidden'>{svg_text}</body></html>",
            encoding="utf-8",
        )
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--no-sandbox",
                "--use-mock-keychain",
                "--hide-scrollbars",
                f"--window-size={w},{h}",
                f"--screenshot={out_png}",
                html_file.as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

def save_standee_webp(png_path: pathlib.Path, out_webp: pathlib.Path, target_h: int = 900):
    im = Image.open(png_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    # White background chroma-key -> smooth alpha mask
    dist_white = np.sqrt(np.sum((255.0 - arr) ** 2, axis=-1))
    alpha = np.clip((dist_white - 18.0) / 36.0, 0.0, 1.0)
    m = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    rgba = im.convert("RGBA")
    rgba.putalpha(m)
    bb = m.point(lambda v: 255 if v > 20 else 0).getbbox()
    if bb:
        rgba = rgba.crop(bb)
    nw = max(1, round(rgba.width * target_h / rgba.height))
    rgba = rgba.resize((nw, target_h), Image.Resampling.LANCZOS)
    rgba.save(out_webp, "WEBP", quality=88, method=6)
    print(f"wrote standee {out_webp.name}: {rgba.size} ({out_webp.stat().st_size/1024:.1f} KB)")

def save_card_webp(png_path: pathlib.Path, out_webp: pathlib.Path, w: int, h: int):
    im = Image.open(png_path).convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
    im.save(out_webp, "WEBP", quality=86, method=6)
    print(f"wrote card {out_webp.name}: {im.size} ({out_webp.stat().st_size/1024:.1f} KB)")

def main():
    with tempfile.TemporaryDirectory() as td:
        tmp = pathlib.Path(td)
        standees = [
            ("cast_auctioneer", auctioneer_svg(inspect=False), 600, 1200),
            ("cast_auctioneer_inspect", auctioneer_svg(inspect=True), 600, 1200),
            ("cast_buyer", buyer_svg(), 600, 1200),
            ("cast_apprentice", apprentice_svg(), 600, 1200),
            ("cast_dp", dp_svg(), 600, 1200),
            ("cast_sound", sound_svg(), 600, 1200),
            ("cast_guide", guide_svg(), 600, 1200),
        ]
        for name, svg, w, h in standees:
            p = tmp / f"{name}.png"
            render_svg_to_png(svg, p, w, h, bg_color="#ffffff")
            save_standee_webp(p, ASSETS / f"{name}.webp", target_h=900)

        cards = [
            ("keyart", market_diorama_svg(daytime=False), 1920, 1080),
            ("card_market_overview", market_diorama_svg(daytime=False), 1200, 675),
            ("card_day_alley", market_diorama_svg(daytime=True), 1200, 675),
            ("card_towel_bid", towel_bid_svg(), 1200, 675),
            ("card_bedroom_1am", bedroom_1am_svg(), 1200, 675),
        ]
        for name, svg, w, h in cards:
            p = tmp / f"{name}.png"
            render_svg_to_png(svg, p, w, h, bg_color="#0b101b")
            save_card_webp(p, ASSETS / f"{name}.webp", w, h)

    # Regenerate deck/scenes/lib/cast.js
    asp = {}
    for f in sorted(ASSETS.glob("*.webp")):
        with Image.open(f) as im:
            asp[f.stem] = round(im.width / im.height, 4)
    cast_js = (
        "// generated by tools/build_kanziding_assets.py: width/height of every asset in deck/assets/\n"
        "export const CAST = {\n"
        + "".join(f"  {k}: {v},\n" for k, v in asp.items())
        + "};\n"
    )
    (ROOT / "deck" / "scenes" / "lib" / "cast.js").write_text(cast_js, encoding="utf-8")
    print("Updated deck/scenes/lib/cast.js with", len(asp), "assets.")

if __name__ == "__main__":
    main()
