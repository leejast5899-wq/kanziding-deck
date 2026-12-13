# Fonts

The build subsets and embeds three SIL OFL 1.1 families:

- Noto Sans TC (weights 300, 400, 500, 700, 900) — Google Fonts, https://github.com/google/fonts/tree/main/ofl/notosanstc
- Noto Serif TC (500, 700, 900) — https://github.com/google/fonts/tree/main/ofl/notoseriftc
- JetBrains Mono (400, 600) — https://github.com/google/fonts/tree/main/ofl/jetbrainsmono

The TTFs are static instances made from the variable fonts with `engine/tools/make-fonts.py` (see its header for where to put the variable fonts); they are not committed.
