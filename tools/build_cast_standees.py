"""Render noir cinema graphic-novel cutout standees (RGBA WebP) for 《樂天，女孩》 via headless Chrome + Pillow."""
import pathlib
import subprocess
import tempfile
import numpy as np
from PIL import Image

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
ASSETS = pathlib.Path(__file__).resolve().parent.parent / 'deck' / 'assets'

# 1. 可可 (林可芯) — 640x1280
SVG_COCO = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 1280" width="640" height="1280">
<defs>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#2a1c1e"/><stop offset="45%" stop-color="#140e12"/><stop offset="100%" stop-color="#09070a"/>
  </linearGradient>
  <linearGradient id="skin" x1="0.1" y1="0" x2="0.9" y2="1">
    <stop offset="0%" stop-color="#f2d4be"/><stop offset="55%" stop-color="#d8ad92"/><stop offset="100%" stop-color="#9e725c"/>
  </linearGradient>
  <linearGradient id="skinDark" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#d2a58b"/><stop offset="100%" stop-color="#875d4a"/>
  </linearGradient>
  <linearGradient id="jersey" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f0683c"/><stop offset="55%" stop-color="#c93e24"/><stop offset="100%" stop-color="#691a12"/>
  </linearGradient>
  <linearGradient id="skirt" x1="0.2" y1="0" x2="0.8" y2="1">
    <stop offset="0%" stop-color="#241c24"/><stop offset="60%" stop-color="#141017"/><stop offset="100%" stop-color="#09070c"/>
  </linearGradient>
  <linearGradient id="rimWarm" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ffdcb0" stop-opacity="0.9"/><stop offset="100%" stop-color="#ff8c4a" stop-opacity="0.35"/>
  </linearGradient>
  <linearGradient id="rimCyan" x1="1" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#6ed8f5" stop-opacity="0.75"/><stop offset="100%" stop-color="#2a7ca0" stop-opacity="0.1"/>
  </linearGradient>
  <filter id="soft"><feGaussianBlur stdDeviation="2.5"/></filter>
</defs>

<!-- Back hair flow -->
<path d="M250,115 C190,150 165,255 182,360 C192,415 215,430 245,420 L405,418 C448,405 462,330 452,240 C442,155 405,105 330,96 Z" fill="url(#hair)"/>
<!-- High ponytail swoop -->
<path d="M368,125 C435,108 492,165 496,250 C499,320 468,388 438,415 C454,345 450,255 420,200 C402,168 380,158 358,152 Z" fill="url(#hair)"/>
<path d="M378,126 C440,114 488,166 492,246" fill="none" stroke="url(#rimCyan)" stroke-width="4" stroke-linecap="round"/>

<!-- Legs -->
<!-- Left leg (viewer left, slightly bent pose) -->
<path d="M242,740 L226,955 L218,1135 L268,1135 L278,960 L298,745 Z" fill="url(#skin)"/>
<!-- Right leg (viewer right, weight-bearing, signature kinesiology tape on knee!) -->
<path d="M332,745 L344,955 L350,1135 L402,1135 L398,950 L396,740 Z" fill="url(#skinDark)"/>
<!-- Knee anatomy shadow -->
<ellipse cx="256" cy="952" rx="22" ry="18" fill="#a8765f" opacity="0.32"/>
<ellipse cx="372" cy="948" rx="24" ry="20" fill="#8b5b47" opacity="0.35"/>

<!-- Signature beige kinesiology tape (右膝肌內效貼布 + faint red irritation rim) -->
<ellipse cx="372" cy="948" rx="34" ry="44" fill="#c94436" opacity="0.22" filter="url(#soft)"/>
<g transform="translate(372,948)">
  <rect x="-28" y="-12" width="56" height="16" rx="4" transform="rotate(-24)" fill="#e7c7a5" stroke="#b9936f" stroke-width="2"/>
  <rect x="-28" y="-4" width="56" height="16" rx="4" transform="rotate(24)" fill="#dfbc96" stroke="#b38c68" stroke-width="2"/>
  <rect x="-26" y="18" width="52" height="13" rx="4" fill="#e9caa8" stroke="#ba9470" stroke-width="1.8"/>
</g>
<!-- Heel blister adhesive strip on right ankle -->
<rect x="382" y="1114" width="22" height="14" rx="4" fill="#eed2b5" stroke="#b89472" stroke-width="1.5"/>

<!-- High-top athletic sneakers & socks -->
<path d="M216,1095 L270,1095 L272,1148 L212,1148 Z" fill="#efe9df"/>
<path d="M348,1095 L404,1095 L408,1148 L346,1148 Z" fill="#e0d9ce"/>
<path d="M210,1142 L274,1142 L282,1222 C282,1235 270,1244 252,1244 L196,1244 C180,1244 176,1232 184,1218 Z" fill="#18161d" stroke="#d84d2c" stroke-width="3"/>
<rect x="180" y="1226" width="102" height="18" rx="6" fill="#f0eae0"/>
<path d="M344,1142 L410,1142 L438,1218 C446,1232 440,1244 424,1244 L362,1244 C346,1244 338,1235 340,1220 Z" fill="#141219" stroke="#d84d2c" stroke-width="3"/>
<rect x="338" y="1226" width="106" height="18" rx="6" fill="#dfd8cd"/>

<!-- Pleated cheerleader mini-skirt -->
<path d="M242,578 L398,578 L452,756 C380,774 260,774 190,756 Z" fill="url(#skirt)" stroke="#09070a" stroke-width="3"/>
<!-- Skirt pleats & burnt-orange racing hem stripe -->
<path d="M266,580 L234,760 M302,580 L286,766 M338,580 L350,766 M374,580 L404,760" stroke="#362c38" stroke-width="3" opacity="0.7"/>
<path d="M196,734 C264,752 378,752 446,734" fill="none" stroke="#e45732" stroke-width="11"/>
<path d="M202,718 C268,735 374,735 440,718" fill="none" stroke="#f5eee4" stroke-width="4" opacity="0.85"/>

<!-- Exposed midriff & waist -->
<path d="M256,515 L384,515 L396,582 L244,582 Z" fill="url(#skin)"/>
<path d="M318,548 L322,562" stroke="#a6745d" stroke-width="2.5" stroke-linecap="round"/>

<!-- Arms -->
<!-- Left arm resting on hip (confident stage posture) -->
<path d="M240,368 C194,390 154,460 158,520 C162,562 208,582 248,578 L252,550 C220,548 194,536 194,512 C194,474 220,425 256,406 Z" fill="url(#skin)"/>
<!-- Right arm raised near cheek/collarbone -->
<path d="M402,368 C450,395 478,465 466,522 C456,562 424,578 392,570 L390,542 C416,545 432,532 434,508 C438,470 418,425 388,408 Z" fill="url(#skinDark)"/>

<!-- Cropped baseball cheer top with #23 -->
<path d="M244,352 C276,338 364,338 396,352 L408,426 L388,522 L252,522 L232,426 Z" fill="url(#jersey)" stroke="#54140d" stroke-width="3"/>
<!-- White baseball raglan piping & V-neck -->
<path d="M278,342 L320,404 L362,342" fill="url(#skin)" stroke="#f6f0e4" stroke-width="5" stroke-linejoin="round"/>
<path d="M254,514 L386,514" stroke="#f6f0e4" stroke-width="5"/>
<!-- #23 jersey print -->
<text x="320" y="476" text-anchor="middle" fill="#fbf3e4" font-family="Georgia, serif" font-weight="900" font-size="68" letter-spacing="2">23</text>
<text x="320" y="424" text-anchor="middle" fill="#ffd9b2" font-family="sans-serif" font-weight="700" font-size="16" letter-spacing="5">CHEER</text>
<!-- Subtle collarbone sweat highlight -->
<path d="M294,362 Q320,374 346,362" fill="none" stroke="#fff2e2" stroke-width="2.5" opacity="0.65"/>

<!-- Neck & sculpted head -->
<path d="M296,295 L344,295 L348,354 C332,368 308,368 292,354 Z" fill="url(#skinDark)"/>
<ellipse cx="320" cy="238" rx="64" ry="78" fill="url(#skin)"/>
<!-- Subtle noir shadow across upper brow/eyes -->
<path d="M258,214 C274,185 366,185 382,214 L380,248 C350,240 290,240 260,248 Z" fill="#2e181a" opacity="0.28"/>
<!-- Front bangs & framing hair strands -->
<path d="M252,218 C258,150 296,120 342,126 C380,132 396,174 390,235 C382,196 364,174 338,168 C318,184 290,192 252,218 Z" fill="url(#hair)"/>
<path d="M254,210 C244,255 248,315 266,358 C258,312 260,262 268,225 Z" fill="url(#hair)"/>
<path d="M386,210 C396,258 392,315 372,356 C380,310 380,262 372,226 Z" fill="url(#hair)"/>

<!-- Sharp practiced eyes & signature 8-tooth smile -->
<path d="M276,226 Q292,216 308,225" fill="none" stroke="#181014" stroke-width="4.5" stroke-linecap="round"/>
<path d="M332,225 Q348,216 364,226" fill="none" stroke="#181014" stroke-width="4.5" stroke-linecap="round"/>
<ellipse cx="292" cy="229" rx="7" ry="5" fill="#181014"/>
<ellipse cx="348" cy="229" rx="7" ry="5" fill="#181014"/>
<circle cx="295" cy="227" r="2" fill="#fff"/>
<circle cx="351" cy="227" r="2" fill="#fff"/>
<!-- Practiced 8-tooth bright smile -->
<path d="M294,274 Q320,296 346,274 Q320,280 294,274 Z" fill="#fff8f2" stroke="#b8382c" stroke-width="3.5" stroke-linejoin="round"/>

<!-- Dramatic warm amber left rim light & cool cyan right rim light -->
<path d="M244,352 L232,426 L252,522 M242,578 L190,756 M242,740 L226,955 L218,1135" fill="none" stroke="url(#rimWarm)" stroke-width="4" stroke-linecap="round"/>
<path d="M396,352 L408,426 L388,522 M398,578 L452,756 M396,740 L398,950 L402,1135" fill="none" stroke="url(#rimCyan)" stroke-width="3.5" stroke-linecap="round"/>
</svg>"""

# 2. K 大（持 400mm 重砲版）— 768x1280
SVG_KDA_CAM = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1280" width="768" height="1280">
<defs>
  <linearGradient id="jacket" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#2a2d36"/><stop offset="50%" stop-color="#171920"/><stop offset="100%" stop-color="#0a0b0f"/>
  </linearGradient>
  <linearGradient id="pants" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#1b1c22"/><stop offset="100%" stop-color="#090a0d"/>
  </linearGradient>
  <linearGradient id="barrel" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#f5f2eb"/><stop offset="45%" stop-color="#dcd6ca"/><stop offset="82%" stop-color="#9e988d"/><stop offset="100%" stop-color="#6b665e"/>
  </linearGradient>
  <linearGradient id="pale" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#d8cdc4"/><stop offset="100%" stop-color="#8b807a"/>
  </linearGradient>
  <linearGradient id="rimCyan" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#7ae0ff" stop-opacity="0.9"/><stop offset="100%" stop-color="#2880a8" stop-opacity="0.15"/>
  </linearGradient>
  <linearGradient id="rimOrg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ff8c52" stop-opacity="0.7"/><stop offset="100%" stop-color="#c43820" stop-opacity="0.15"/>
  </linearGradient>
</defs>

<!-- Seated / braced legs -->
<path d="M270,740 L256,1180 L330,1180 L356,790 Z" fill="url(#pants)"/>
<path d="M385,790 L410,1180 L488,1180 L476,740 Z" fill="url(#pants)"/>
<!-- Boots -->
<path d="M244,1176 L336,1176 L342,1240 L226,1240 C222,1216 232,1194 244,1176 Z" fill="#0d0d11" stroke="#2c303a" stroke-width="2.5"/>
<path d="M406,1176 L496,1176 L516,1240 L398,1240 Z" fill="#0b0b0f" stroke="#2c303a" stroke-width="2.5"/>

<!-- Lean rigid torso in dark windbreaker -->
<path d="M236,348 C275,318 455,316 496,348 L528,530 L494,768 L254,768 L218,530 Z" fill="url(#jacket)" stroke="#07080b" stroke-width="3"/>
<!-- Jacket center seam & collar -->
<path d="M372,340 L372,764" stroke="#2d313d" stroke-width="3" opacity="0.6"/>
<path d="M312,326 L372,386 L432,326" fill="#0d0e13" stroke="#3d4352" stroke-width="3"/>

<!-- Head & pale jawline -->
<path d="M342,265 L402,265 L406,336 L338,336 Z" fill="url(#pale)"/>
<ellipse cx="372" cy="212" rx="64" ry="76" fill="url(#pale)"/>
<!-- Flat neat dark hair -->
<path d="M304,210 C304,132 342,112 384,114 C424,118 442,155 438,214 C424,174 398,162 362,162 C338,162 318,180 304,210 Z" fill="#121318"/>
<!-- Thin wire-frame glasses with cold cyan PT4C glare -->
<g>
  <rect x="318" y="196" width="46" height="28" rx="4" fill="#182b36" stroke="#c8d6e0" stroke-width="2.8"/>
  <rect x="380" y="196" width="46" height="28" rx="4" fill="#182b36" stroke="#c8d6e0" stroke-width="2.8"/>
  <line x1="364" y1="208" x2="380" y2="208" stroke="#c8d6e0" stroke-width="2.8"/>
  <!-- Diagonal cold reflection -->
  <polygon points="324,198 344,198 332,222 320,222" fill="#8ce8ff" opacity="0.68"/>
  <polygon points="386,198 406,198 394,222 382,222" fill="#8ce8ff" opacity="0.68"/>
  <!-- Unblinking pinpoint pupils -->
  <circle cx="342" cy="210" r="3" fill="#05070a"/>
  <circle cx="402" cy="210" r="3" fill="#05070a"/>
</g>
<!-- Tight flat mouth -->
<line x1="354" y1="258" x2="390" y2="256" stroke="#5c4f4c" stroke-width="3" stroke-linecap="round"/>

<!-- Supporting arms raised gripping 400mm heavy telephoto cannon -->
<path d="M236,365 C195,415 202,485 248,506 L362,482 L352,436 L278,452 L286,386 Z" fill="url(#jacket)"/>
<path d="M496,365 C548,410 558,475 516,502 L438,484 L446,436 L494,446 L464,390 Z" fill="url(#jacket)"/>

<!-- Camera body & massive white 400mm telephoto lens aimed forward-right -->
<g transform="translate(340,350) rotate(-6)">
  <!-- Pro camera body -->
  <rect x="-12" y="18" width="118" height="104" rx="10" fill="#14151a" stroke="#363945" stroke-width="3"/>
  <rect x="20" y="2" width="52" height="22" rx="5" fill="#1c1e26"/>
  <!-- Glowing red REC tally LED -->
  <circle cx="14" cy="36" r="6" fill="#ff3628"/>
  <!-- 400mm White telephoto barrel -->
  <path d="M98,28 L345,10 L368,128 L98,112 Z" fill="url(#barrel)" stroke="#55524b" stroke-width="3"/>
  <!-- Black rubber focus/zoom grip rings -->
  <rect x="132" y="23" width="44" height="92" fill="#1b1c20"/>
  <line x1="142" y1="24" x2="142" y2="114" stroke="#33363f" stroke-width="2"/>
  <line x1="154" y1="24" x2="154" y2="114" stroke="#33363f" stroke-width="2"/>
  <line x1="166" y1="24" x2="166" y2="114" stroke="#33363f" stroke-width="2"/>
  <!-- Iconic Crimson L-series ring -->
  <rect x="272" y="15" width="14" height="108" fill="#d93226"/>
  <!-- K.Studio stencil on lens hood -->
  <text x="224" y="76" text-anchor="middle" fill="#2c2a28" font-family="monospace" font-weight="700" font-size="16" letter-spacing="1">K.STUDIO</text>
  <!-- Deep front optical glass -->
  <ellipse cx="358" cy="69" rx="22" ry="59" fill="#0d1822" stroke="#24262e" stroke-width="5"/>
  <ellipse cx="358" cy="69" rx="15" ry="44" fill="#1a445c" opacity="0.85"/>
  <ellipse cx="353" cy="54" rx="5" ry="15" fill="#8ee6ff" opacity="0.72"/>
  <!-- Support hand underneath barrel -->
  <rect x="155" y="106" width="58" height="36" rx="14" fill="url(#pale)" stroke="#5e5550" stroke-width="2"/>
</g>

<!-- Rim lighting -->
<path d="M236,348 L218,530 L254,768 L256,1180" fill="none" stroke="url(#rimOrg)" stroke-width="4" stroke-linecap="round"/>
<path d="M496,348 L528,530 L494,768 L488,1180" fill="none" stroke="url(#rimCyan)" stroke-width="4" stroke-linecap="round"/>
</svg>"""

# 3. K 大（騎樓暗柱窺視版）— 640x1280
SVG_KDA = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 1280" width="640" height="1280">
<defs>
  <linearGradient id="coat" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#22252e"/><stop offset="45%" stop-color="#111318"/><stop offset="100%" stop-color="#07080b"/>
  </linearGradient>
  <linearGradient id="face" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#c2b8b0"/><stop offset="100%" stop-color="#5e5856"/>
  </linearGradient>
  <linearGradient id="cyanRim" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#70dcff" stop-opacity="0.9"/><stop offset="100%" stop-color="#1b6e8c" stop-opacity="0.15"/>
  </linearGradient>
</defs>

<!-- Rigid standing legs -->
<path d="M230,760 L218,1210 L292,1210 L312,780 Z" fill="#0d0e12"/>
<path d="M332,780 L348,1210 L422,1210 L410,760 Z" fill="#090a0e"/>
<rect x="208" y="1204" width="94" height="40" rx="8" fill="#08080b"/>
<rect x="342" y="1204" width="94" height="40" rx="8" fill="#08080b"/>

<!-- Tall dark coat silhouette -->
<path d="M196,348 C240,315 400,315 444,348 L466,785 L174,785 Z" fill="url(#coat)" stroke="#050608" stroke-width="3"/>
<!-- Coat lapel & upright collar -->
<path d="M262,324 L320,418 L378,324" fill="#090a0e" stroke="#343b4a" stroke-width="3"/>
<!-- Arms rigid at sides, right hand holding faint glowing phone -->
<path d="M196,358 L164,660 L204,668 L224,420 Z" fill="#14161d"/>
<path d="M444,358 L476,650 L432,662 L416,420 Z" fill="#0f1117"/>
<!-- Faint phone screen glow in left hand -->
<rect x="164" y="612" width="44" height="72" rx="6" transform="rotate(-10 186 648)" fill="#2a5a74" stroke="#8ae6ff" stroke-width="2"/>
<ellipse cx="188" cy="645" rx="34" ry="42" fill="#4cc8ee" opacity="0.24"/>

<!-- Head mostly veiled in shadow, piercing cold glasses glare -->
<path d="M292,272 L348,272 L352,336 L288,336 Z" fill="url(#face)"/>
<ellipse cx="320" cy="212" rx="60" ry="74" fill="url(#face)"/>
<!-- Heavy top shadow over forehead/eyes -->
<path d="M258,205 C260,128 296,112 332,114 C370,116 386,154 382,212 C360,180 282,180 258,205 Z" fill="#0e0f14"/>
<rect x="268" y="198" width="44" height="25" rx="3" fill="#10222e" stroke="#cfe8f5" stroke-width="2.6"/>
<rect x="328" y="198" width="44" height="25" rx="3" fill="#10222e" stroke="#cfe8f5" stroke-width="2.6"/>
<line x1="312" y1="210" x2="328" y2="210" stroke="#cfe8f5" stroke-width="2.6"/>
<polygon points="274,200 296,200 284,221 270,221" fill="#a8f0ff" opacity="0.82"/>
<polygon points="334,200 356,200 344,221 330,221" fill="#a8f0ff" opacity="0.82"/>

<!-- Cold cyan convenience-store rim light down left silhouette -->
<path d="M196,348 L164,660 M174,785 L218,1210" fill="none" stroke="url(#cyanRim)" stroke-width="4.5" stroke-linecap="round"/>
</svg>"""

# 4. 2 公尺黑風衣吉祥物軀幹 — 840x1280
SVG_MASCOT_BODY = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 1280" width="840" height="1280">
<defs>
  <linearGradient id="windbreaker" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#282630"/><stop offset="35%" stop-color="#15141b"/><stop offset="75%" stop-color="#0c0b10"/><stop offset="100%" stop-color="#060508"/>
  </linearGradient>
  <linearGradient id="glove" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#242228"/><stop offset="100%" stop-color="#070709"/>
  </linearGradient>
  <linearGradient id="warmRim" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ffdcb2" stop-opacity="0.75"/><stop offset="100%" stop-color="#ff8a4c" stop-opacity="0.12"/>
  </linearGradient>
  <linearGradient id="coolRim" x1="1" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#68d6f5" stop-opacity="0.65"/><stop offset="100%" stop-color="#246e8c" stop-opacity="0.1"/>
  </linearGradient>
</defs>

<!-- Cement-pillar heavy trousers & boots -->
<path d="M248,790 L236,1205 L368,1205 L388,820 Z" fill="#0d0c11" stroke="#1d1b24" stroke-width="3"/>
<path d="M452,820 L472,1205 L604,1205 L592,790 Z" fill="#0a090e" stroke="#1a1820" stroke-width="3"/>
<path d="M214,1194 L374,1194 L382,1254 L204,1254 Z" fill="#070609"/>
<path d="M466,1194 L626,1194 L636,1254 L458,1254 Z" fill="#070609"/>

<!-- Oversized broad-shouldered black work windbreaker -->
<path d="M132,128 C210,58 630,58 708,128 L774,590 L706,620 L664,340 L646,858 C535,882 305,882 194,858 L176,340 L134,620 L66,590 Z" fill="url(#windbreaker)" stroke="#050407" stroke-width="4"/>

<!-- Heavy vertical windbreaker folds & storm zipper flap -->
<path d="M420,90 L420,868" stroke="#2c2a35" stroke-width="5"/>
<path d="M402,96 L402,866" stroke="#08070b" stroke-width="4"/>
<path d="M268,165 C255,390 250,620 264,852" fill="none" stroke="#23212c" stroke-width="4" opacity="0.7"/>
<path d="M572,165 C585,390 590,620 576,852" fill="none" stroke="#1d1b24" stroke-width="4" opacity="0.7"/>
<!-- Pocket flaps & collar Velcro -->
<rect x="242" y="540" width="112" height="22" rx="4" fill="#1c1b23" stroke="#2d2b36" stroke-width="2"/>
<rect x="486" y="540" width="112" height="22" rx="4" fill="#1c1b23" stroke="#2d2b36" stroke-width="2"/>
<path d="M310,72 Q420,120 530,72 L510,145 Q420,175 330,145 Z" fill="#0a090d" stroke="#302d38" stroke-width="3"/>

<!-- Heavy black rubberized work gloves hanging still -->
<path d="M72,588 L138,598 L142,695 C140,724 114,740 86,736 C58,732 48,708 54,678 Z" fill="url(#glove)" stroke="#2e2c36" stroke-width="3"/>
<path d="M768,588 L702,598 L698,695 C700,724 726,740 754,736 C782,732 792,708 786,678 Z" fill="url(#glove)" stroke="#2e2c36" stroke-width="3"/>

<!-- Dramatic warm & cool shoulder rim highlights -->
<path d="M132,128 C170,92 248,72 328,68" fill="none" stroke="url(#warmRim)" stroke-width="6" stroke-linecap="round"/>
<path d="M132,128 L66,590" fill="none" stroke="url(#warmRim)" stroke-width="4.5" stroke-linecap="round"/>
<path d="M708,128 C670,92 592,72 512,68" fill="none" stroke="url(#coolRim)" stroke-width="5.5" stroke-linecap="round"/>
<path d="M708,128 L774,590" fill="none" stroke="url(#coolRim)" stroke-width="4" stroke-linecap="round"/>
</svg>"""

# 5. 吉祥物僵硬塑膠裂嘴大頭套 — 880x880
SVG_MASCOT_HEAD = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 880" width="880" height="880">
<defs>
  <radialGradient id="shell" cx="0.38" cy="0.30" r="0.70">
    <stop offset="0%" stop-color="#f2eadb"/><stop offset="48%" stop-color="#d5c6ae"/><stop offset="82%" stop-color="#9a8974"/><stop offset="100%" stop-color="#4e4238"/>
  </radialGradient>
  <radialGradient id="ear" cx="0.35" cy="0.30" r="0.72">
    <stop offset="0%" stop-color="#e8683e"/><stop offset="55%" stop-color="#b83a1e"/><stop offset="100%" stop-color="#52150c"/>
  </radialGradient>
  <radialGradient id="cheek" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0%" stop-color="#e04632" stop-opacity="0.78"/><stop offset="100%" stop-color="#d63a28" stop-opacity="0"/>
  </radialGradient>
  <pattern id="hexmesh" width="24" height="20.8" patternUnits="userSpaceOnUse">
    <path d="M12,0 L24,6 L24,14.8 L12,20.8 L0,14.8 L0,6 Z" fill="none" stroke="#2c2830" stroke-width="3.2"/>
  </pattern>
  <clipPath id="mouthClip">
    <path d="M214,478 Q440,545 666,478 C646,668 558,742 440,742 C322,742 234,668 214,478 Z"/>
  </clipPath>
</defs>

<!-- Oversized burnt-orange rounded mascot ears -->
<circle cx="176" cy="204" r="120" fill="url(#ear)" stroke="#2d100a" stroke-width="6"/>
<circle cx="176" cy="204" r="68" fill="#7a2414" opacity="0.65"/>
<circle cx="704" cy="204" r="120" fill="url(#ear)" stroke="#2d100a" stroke-width="6"/>
<circle cx="704" cy="204" r="68" fill="#7a2414" opacity="0.65"/>

<!-- Hard fiberglass mascot helmet head -->
<ellipse cx="440" cy="466" rx="348" ry="332" fill="url(#shell)" stroke="#2c241e" stroke-width="7"/>
<!-- Plastic sheen & subtle wear scuffs -->
<path d="M215,248 C295,168 475,148 595,198" fill="none" stroke="#fff9ec" stroke-width="14" stroke-linecap="round" opacity="0.45"/>
<path d="M114,466 C114,282 256,144 440,144" fill="none" stroke="#ffe2ba" stroke-width="5" opacity="0.5"/>
<path d="M766,466 C766,290 640,160 475,146" fill="none" stroke="#6ed6f5" stroke-width="4.5" opacity="0.45"/>

<!-- Painted dead-happy arched eyes -->
<path d="M210,368 C232,298 326,298 348,368" fill="none" stroke="#141116" stroke-width="26" stroke-linecap="round"/>
<path d="M532,368 C554,298 648,298 670,368" fill="none" stroke="#141116" stroke-width="26" stroke-linecap="round"/>
<!-- Rosy plastic cheeks -->
<ellipse cx="195" cy="468" rx="76" ry="52" fill="url(#cheek)"/>
<ellipse cx="685" cy="468" rx="76" ry="52" fill="url(#cheek)"/>

<!-- Wide gaping dark grinning mouth opening -->
<path d="M214,478 Q440,545 666,478 C646,668 558,742 440,742 C322,742 234,668 214,478 Z" fill="#050407"/>

<!-- Inside the mouth cavity: K 大's fogged wire-frame glasses + menacing red glint behind black honeycomb mesh! -->
<g clip-path="url(#mouthClip)">
  <!-- Faint fogged glasses gleaming inside darkness -->
  <g opacity="0.52">
    <rect x="330" y="544" width="88" height="52" rx="8" fill="#182a34" stroke="#b6d6e6" stroke-width="4"/>
    <rect x="462" y="544" width="88" height="52" rx="8" fill="#182a34" stroke="#b6d6e6" stroke-width="4"/>
    <line x1="418" y1="566" x2="462" y2="566" stroke="#b6d6e6" stroke-width="4"/>
    <polygon points="344,548 378,548 360,592 336,592" fill="#9ae8ff" opacity="0.55"/>
    <polygon points="476,548 510,548 492,592 468,592" fill="#9ae8ff" opacity="0.55"/>
  </g>
  <!-- Red surveillance glint -->
  <circle cx="446" cy="576" r="14" fill="#ff2e22" opacity="0.35"/>
  <circle cx="446" cy="576" r="6" fill="#ff4838"/>
  <!-- Hexagonal breathable black mesh over mouth opening -->
  <rect x="200" y="460" width="480" height="300" fill="url(#hexmesh)" opacity="0.88"/>
</g>
<!-- Hard glossy lip rim around mouth -->
<path d="M214,478 Q440,545 666,478 C646,668 558,742 440,742 C322,742 234,668 214,478 Z" fill="none" stroke="#2c1614" stroke-width="14" stroke-linejoin="round"/>
<path d="M222,482 Q440,546 658,482" fill="none" stroke="#d8462c" stroke-width="6" opacity="0.8"/>
</svg>"""

# 6. 咖啡漬手作應援娃娃（缺 #23 胸章）— 640x854
SVG_DOLL = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 854" width="640" height="854">
<defs>
  <radialGradient id="cloth" cx="0.4" cy="0.35" r="0.7">
    <stop offset="0%" stop-color="#ebd5ba"/><stop offset="65%" stop-color="#c9a884"/><stop offset="100%" stop-color="#876649"/>
  </radialGradient>
  <linearGradient id="dress" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ea6c36"/><stop offset="60%" stop-color="#bd411e"/><stop offset="100%" stop-color="#5c2112"/>
  </linearGradient>
  <radialGradient id="coffee" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0%" stop-color="#3b2010" stop-opacity="0.88"/><stop offset="55%" stop-color="#4e2b16" stop-opacity="0.68"/><stop offset="100%" stop-color="#61371c" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="obsidian" cx="0.35" cy="0.32" r="0.68">
    <stop offset="0%" stop-color="#4e5466"/><stop offset="45%" stop-color="#14151c"/><stop offset="100%" stop-color="#050507"/>
  </radialGradient>
</defs>

<!-- Yarn pigtails -->
<ellipse cx="148" cy="240" rx="54" ry="86" transform="rotate(-18 148 240)" fill="#2a1916" stroke="#120a09" stroke-width="4"/>
<ellipse cx="492" cy="240" rx="54" ry="86" transform="rotate(18 492 240)" fill="#2a1916" stroke="#120a09" stroke-width="4"/>

<!-- Stubby cloth legs -->
<path d="M232,635 L220,785 C220,806 286,806 288,785 L292,635 Z" fill="url(#cloth)" stroke="#5c422c" stroke-width="4"/>
<path d="M348,635 L352,785 C354,806 420,806 420,785 L408,635 Z" fill="url(#cloth)" stroke="#5c422c" stroke-width="4"/>

<!-- Cloth arms -->
<ellipse cx="164" cy="495" rx="40" ry="86" transform="rotate(24 164 495)" fill="url(#cloth)" stroke="#5c422c" stroke-width="4"/>
<ellipse cx="476" cy="495" rx="40" ry="86" transform="rotate(-24 476 495)" fill="url(#cloth)" stroke="#5c422c" stroke-width="4"/>

<!-- Hand-sewn miniature orange cheer dress -->
<path d="M220,388 L420,388 L478,668 C395,692 245,692 162,668 Z" fill="url(#dress)" stroke="#48180c" stroke-width="5"/>
<!-- Hand-stitch dashed hem & subtle dark-red K embroidery -->
<path d="M174,648 C252,668 388,668 466,648" fill="none" stroke="#f2dec4" stroke-width="4" stroke-dasharray="14,10"/>
<text x="415" y="628" fill="#80120c" font-family="Georgia, serif" font-weight="900" font-size="34" transform="rotate(-6 415 628)">K</text>

<!-- Empty torn pin-hole where #23 magnetic badge was ripped off! -->
<g transform="translate(320,478)">
  <circle cx="0" cy="0" r="44" fill="#702312" opacity="0.6" stroke="#f0c89a" stroke-width="2.5" stroke-dasharray="8,6"/>
  <circle cx="-8" cy="-4" r="5" fill="#180a08"/>
  <circle cx="10" cy="6" r="4" fill="#180a08"/>
  <path d="M-12,12 L16,-10" stroke="#240e0a" stroke-width="3" stroke-linecap="round"/>
</g>

<!-- Cloth doll head -->
<ellipse cx="320" cy="242" rx="158" ry="152" fill="url(#cloth)" stroke="#5c422c" stroke-width="5"/>
<!-- Yarn bangs -->
<path d="M168,215 C180,104 252,80 320,82 C388,80 460,104 472,215 C428,158 378,148 320,162 C262,148 212,158 168,215 Z" fill="#241513"/>

<!-- Signature glossy black obsidian button left eye (viewer left) + stitched right eye -->
<g transform="translate(256,246)">
  <circle cx="0" cy="0" r="34" fill="url(#obsidian)" stroke="#08080c" stroke-width="4"/>
  <ellipse cx="-10" cy="-12" rx="10" ry="6" transform="rotate(-25 -10 -12)" fill="#e8f2ff" opacity="0.72"/>
  <!-- Cross thread holes -->
  <line x1="-10" y1="-10" x2="10" y2="10" stroke="#8a7c70" stroke-width="4" stroke-linecap="round"/>
  <line x1="10" y1="-10" x2="-10" y2="10" stroke="#8a7c70" stroke-width="4" stroke-linecap="round"/>
</g>
<g transform="translate(384,246)">
  <circle cx="0" cy="0" r="24" fill="#2b201c" stroke="#120c0a" stroke-width="3"/>
  <circle cx="-6" cy="-7" r="4" fill="#c8beb4" opacity="0.5"/>
</g>
<!-- Stitched curved doll smile -->
<path d="M276,320 Q320,350 364,320" fill="none" stroke="#3c2218" stroke-width="6" stroke-linecap="round"/>
<path d="M294,328 L292,340 M320,334 L320,348 M346,328 L348,340" stroke="#3c2218" stroke-width="4" stroke-linecap="round"/>

<!-- Heavy dried dark-brown iced Americano coffee stains soaking face & skirt -->
<ellipse cx="388" cy="276" rx="110" ry="125" fill="url(#coffee)"/>
<ellipse cx="268" cy="560" rx="135" ry="110" fill="url(#coffee)"/>
<ellipse cx="378" cy="610" rx="95" ry="75" fill="url(#coffee)"/>
<circle cx="430" cy="342" r="18" fill="#3a1e0e" opacity="0.65"/>
<circle cx="215" cy="495" r="14" fill="#3a1e0e" opacity="0.6"/>
</svg>"""


def render_svg_to_webp(name: str, svg: str, w: int, h: int, seed: int):
    with tempfile.TemporaryDirectory(prefix='standee_') as td:
        html_p = pathlib.Path(td) / f'{name}.html'
        png_p = pathlib.Path(td) / f'{name}.png'
        html_p.write_text(
            f'<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:transparent">{svg}</body></html>',
            encoding='utf-8',
        )
        subprocess.run([
            CHROME,
            '--headless=new',
            '--disable-gpu',
            '--hide-scrollbars',
            '--force-device-scale-factor=1',
            '--default-background-color=00000000',
            f'--window-size={w},{h}',
            f'--screenshot={png_p}',
            html_p.as_uri(),
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        im = Image.open(png_p).convert('RGBA')
        if im.size != (w, h):
            im = im.resize((w, h), Image.Resampling.LANCZOS)
        arr = np.array(im, dtype=np.float32)
        # Subtle 35mm paper/film grain inside opaque pixels only
        mask = (arr[:, :, 3] > 20).astype(np.float32)[..., None]
        rng = np.random.default_rng(seed)
        noise = rng.normal(0.0, 4.2, size=(h, w, 1)).astype(np.float32)
        arr[:, :, :3] = np.clip(arr[:, :, :3] + noise * mask, 0, 255)
        out_p = ASSETS / f'{name}.webp'
        Image.fromarray(arr.astype(np.uint8), 'RGBA').save(out_p, 'WEBP', quality=90, method=6)
        print(f'wrote {out_p.name:24s} {w}x{h}  {out_p.stat().st_size} bytes')


if __name__ == '__main__':
    render_svg_to_webp('cast_coco', SVG_COCO, 640, 1280, 101)
    render_svg_to_webp('cast_kda_cam', SVG_KDA_CAM, 768, 1280, 102)
    render_svg_to_webp('cast_kda', SVG_KDA, 640, 1280, 103)
    render_svg_to_webp('cast_mascot_body', SVG_MASCOT_BODY, 840, 1280, 104)
    render_svg_to_webp('cast_mascot_head', SVG_MASCOT_HEAD, 880, 880, 105)
    render_svg_to_webp('prop_doll', SVG_DOLL, 640, 854, 106)
    print('ALL_CAST_STANDEES_READY')
