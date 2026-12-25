"""Build the uploadable skill ZIP from a fixed list, leaving local projects out."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
FILES = """SKILL.md LICENSE package.json package-lock.json
references/art-direction.md references/project-format.md
examples/air-mail.json examples/air-mail.mp3 examples/espresso.json
scripts/build.py scripts/render.cjs tests/check.cjs
assets/mark.svg assets/art/objects.webp assets/art/scenery.webp
assets/fonts/anton-OFL.txt assets/fonts/anton-latin-400-normal.woff2
assets/fonts/public-sans-OFL.txt assets/fonts/public-sans-latin-wght-normal.woff2
assets/fonts/instrument-serif-OFL.txt assets/fonts/instrument-serif-latin-400-normal.woff2
assets/fonts/instrument-serif-latin-400-italic.woff2 assets/fonts/jetbrains-mono-OFL.txt
assets/fonts/jetbrains-mono-latin-wght-normal.woff2
assets/studio/index.html assets/studio/fonts.css assets/studio/studio.css
assets/studio/icons.js assets/studio/lucide-LICENSE.txt assets/studio/mp4-muxer.js
assets/studio/muxer-LICENSE.txt assets/studio/project.js assets/studio/film.js
assets/studio/console.js assets/studio/live-panels.js assets/studio/studio.js
assets/studio/export.js""".split()


def package():
    dest = ROOT / "dist" / "MatchCut-Studio.zip"
    dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest, "w") as z:
        for f in FILES:
            source = ROOT / f
            if not source.resolve().is_relative_to(ROOT) or source.is_symlink():
                raise ValueError(f)
            info = ZipInfo("matchcut-studio/" + f)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED)
    print(f"Created {dest.name} with {len(FILES)} files")


if __name__ == "__main__":
    package()
