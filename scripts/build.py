#!/usr/bin/env python3
"""Build an offline, editable MatchCut Studio HTML file. Python 3.9+, standard library."""
import argparse
import base64
import hashlib
import json
import math
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
UI = ASSETS / "studio"
PROPS = ("letter", "mailbox", "plane", "typewriter", "glider", "stamp", "butterfly", "cloud", "seal")
BUNDLED = (*PROPS, "sky", "desk")
LAYOUTS = ("cover", "card", "orbit", "flight", "poster", "stamp", "window", "type")
TRANSITIONS = ("push", "iris", "pan", "paper", "flash", "rise")
FORMATS = {"png":"image/png", "webp":"image/webp", "jpg":"image/jpeg", "jpeg":"image/jpeg",
           "mp3":"audio/mpeg", "wav":"audio/wav", "m4a":"audio/mp4", "ogg":"audio/ogg"}
COLORS = ["#fff9e7", "#ff4c24", "#14231b", "#0650bc", "#ffef52"]

def require(ok, detail):
    if not ok:
        raise ValueError(detail)

def text_field(value, limit, key, blank=False):
    require(isinstance(value,str) and len(value)<=limit and (blank or value.strip()),
            f"{key} must be a string of up to {limit} characters")
    return value.strip()

def numeric(v, lo, hi, label):
    require(type(v) in (float,int) and math.isfinite(v) and lo <= v <= hi,
            f"{label} must be between {lo} and {hi}")
    return v

def pick(value, choices, label):
    require(value in choices, f"{label} must be one of {', '.join(choices)}")
    return value

def uri(data, mime):
    return f"data:{mime};base64," + base64.b64encode(data).decode("ascii")

def media(base, name, kind):
    """Only embed explicit raster images and sound files under the project folder."""
    require(isinstance(name,str) and name and not Path(name).is_absolute(), "Use relative media paths")
    path=(base/name).resolve()
    require(path.is_relative_to(base) and path.is_file(), f"Missing or outside project: {name}")
    mime=FORMATS.get(path.suffix[1:].lower(), "")
    require(mime.startswith(kind+"/"), f"Unsupported {kind} format: {name}")
    require(0<path.stat().st_size<=30_000_000, f"File must be under 30 MB: {name}")
    data=path.read_bytes()
    signature={"image/jpeg":b"\xff\xd8", "image/png":b"\x89PNG", "image/webp":b"RIFF",
               "audio/ogg":b"OggS","audio/wav":b"RIFF"}.get(mime)
    if signature:
        require(data.startswith(signature), f"Wrong media type: {name}")
    if mime=="audio/mpeg":
        require(data.startswith(b"ID3") or (len(data)>2 and data[0]==255 and data[1]&224==224),f"Wrong MP3 header: {name}")
    if mime=="audio/mp4":
        require(data[4:8]==b"ftyp",f"Wrong M4A header: {name}")
    if mime in ("audio/wav","image/webp"):
        require(data[8:12]==(b"WAVE" if kind=="audio" else b"WEBP"), f"Wrong RIFF format: {name}")
    return uri(data,mime)

def illustration(item, key):
    """An optional inline cutout is a stack of flat colored paths in a 1000px square."""
    require(isinstance(item, list) and 1 <= len(item) <= 100, f"{key} requires 1–100 paths")
    for row in item:
        require(isinstance(row, list) and len(row)==2 and all(isinstance(x,str) for x in row),
                f"{key} requires [color, path] pairs")
        color, path = row
        require(re.fullmatch("#[a-fA-F0-9]{6}",color) and len(path)<=8192 and
                re.fullmatch(r"[Mm][0-9., +LmMhHvVsScCqQtTaAzZ\-]+",path), f"Invalid path or color in {key}")
    return item

def normalise(spec, base):
    require(isinstance(spec,dict), "The project must be a JSON object")
    name=text_field(spec.get("name"),64,"name")
    shots=spec.get("scenes")
    require(isinstance(shots,list) and 1<=len(shots)<=30, "Use 1 to 30 scenes")
    colors=spec.get("colors",COLORS)
    require(isinstance(colors,list) and len(colors)==5 and all(isinstance(c,str) and
            re.fullmatch("#[a-fA-F0-9]{6}",c) for c in colors), "Set exactly five #RRGGBB colors")
    assets=spec.get("assets",{})
    require(isinstance(assets,dict) and len(assets)<=64, "Use an assets object of at most 64 files")
    for key in assets:
        require(re.fullmatch("[a-z][a-z0-9_-]{0,27}",key) and key not in
                (*BUNDLED,"paper","type","art","details","constructor","prototype"),
                f"Reserved or invalid asset ID: {key}")
    images={}
    audio=spec.get("audio",{})
    require(isinstance(audio,dict) and set(audio)<={"voice","music","sfx"}, "Invalid audio track")
    audio={k:media(base,v,"audio") for k,v in audio.items()}
    scenes=[]
    frames=0
    used={}
    for i,row in enumerate(shots):
        label=f"Scene {i+1}"
        require(isinstance(row,dict),f"{label} must be an object")
        duration=numeric(row.get("seconds",2.25),.6,15,label+" seconds")
        start=frames/30
        frames+=round(30*duration)
        end=frames/30
        mode=pick(row.get("layout","cover"), LAYOUTS, label+" layout")
        trans=pick(row.get("transition","push"), TRANSITIONS,label+" transition")
        title=text_field(row.get("title"),38,label+" title")
        require(title.count("\n")<=1 and all(x.strip() for x in title.split("\n")),label+" use one or two headline lines")
        line=text_field(row.get("line",title.replace("\n"," ")),180,label+" line")
        art=row.get("art",[])
        require(isinstance(art,list) and len(art)<=5 and (mode=="type" or art),
                f"{label} requires a hero and up to four supporting assets")
        bg=row.get("background","sky")
        for key in [*art,bg]:
            require(isinstance(key,str) and key in (*BUNDLED,*assets), f"{label} unknown asset {key}")
            used[key]=key.replace("-"," ").replace("_"," ").title()
        require(len(set([*art,bg]))==len(art)+1,f"{label} use distinct art IDs and background")
        rest=numeric(row.get("pause",.1),0,end-start-.3,label+" pause")
        scenes.append(dict(start=start,end=end,hero=art[0] if art else None,
                           name=text_field(row.get("name",title[:15]),32,label+" name"),
                           title=title,line=line,rest=rest,art=art+[bg],background=bg,
                           kicker=text_field(row.get("kicker",""),44,label+" kicker",True),
                           note=text_field(row.get("note",""),55,label+" note",True),
                           emotion=text_field(row.get("emotion","bright"),40,label+" emotion"),
                           ease=pick(row.get("ease","Back"),("Back","Smooth","Expo","Linear"),label+" ease"),
                           layout=mode,transition=trans,motion=mode.title()+" + "+trans,
                           sound=text_field(row.get("sound",trans.title()),40,label+" sound"),
                           x=0,y=0,scale=100,opacity=100,rotation=0,hidden=[]))
    require(frames<=2700,"Keep one edit under 90 seconds")
    vectors={}
    for k in used:
        if k in assets:
            if isinstance(assets[k],str):
                images[k]=media(base,assets[k],"image")
            else:
                vectors[k]=illustration(assets[k],k)
    if set(used).intersection(PROPS):
        images["$objects"]=uri((ASSETS/"art/objects.webp").read_bytes(),"image/webp")
    if set(used).intersection(("sky","desk")):
        images["$scenery"]=uri((ASSETS/"art/scenery.webp").read_bytes(),"image/webp")
    require(sum(map(len, [*images.values(),*audio.values()]))<160_000_000, "Compress source media below 120 MB")
    for k in ("effects","captions"):
        require(type(spec.get(k,True)) is bool, k+" must be a boolean")
    poster=numeric(spec.get("poster",scenes[0]["end"]*.55),0,(frames-1)/30,"poster")
    return dict(name=name,poster=poster,frames=frames,scenes=scenes,colors=colors,library=used,
                images=images,vectors=vectors,audio=audio,effects=spec.get("effects",True),captions=spec.get("captions",False))

def read(name):
    return (UI/name).read_text(encoding="utf-8")

def build(project, output, force=False):
    source=Path(project).resolve()
    output=Path(output).resolve()
    require(output.suffix.lower()==".html" and output!=source,"Choose a separate .html file")
    require(force or not output.exists(),"Destination exists. Choose a new filename or pass --force")
    data=normalise(json.loads(source.read_text(encoding="utf-8-sig")),source.parent)
    data["id"]=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()[:20]
    fonts=re.sub(r"url\(assets/([a-z0-9-]+\.woff2)\)",
                 lambda m:"url("+uri((ASSETS/"fonts"/m[1]).read_bytes(),"font/woff2")+")",read("fonts.css"))
    page=read("index.html").replace('<link rel="stylesheet" href="fonts.css">',"<style>"+fonts+"</style>")
    page=page.replace('<link rel="stylesheet" href="studio.css">',"<style>"+read("studio.css")+"</style>")
    config=json.dumps(data,separators=(",",":"),ensure_ascii=True).replace("<",r"\u003c").replace(">",r"\u003e")
    tags=["<script>const story="+config+"</script>"]
    for script in ("icons","mp4-muxer","project","film","console","live-panels","studio","export"):
        tags.append("<script>"+read(script+".js").replace("</script",r"<\/script")+"</script>")
    require("<!--BUNDLE-->" in page,"Missing dashboard template")
    output.parent.mkdir(parents=True,exist_ok=True)
    notices="\n\n".join(p.read_text(encoding="utf-8") for p in sorted(ASSETS.rglob("*.txt")))
    if (ROOT/"LICENSE").exists():
        notices=(ROOT/"LICENSE").read_text(encoding="utf-8")+"\n\n"+notices
    tags.append("<!-- Licenses\n"+notices.replace("--","- -")+"\n-->")
    output.write_text(page.replace("<!--BUNDLE-->","\n".join(tags)),encoding="utf-8")
    print(f"{output.name} | {len(data['scenes'])} shots | {data['frames']} frames | {data['frames']/30:.2f}s")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--force",action="store_true",help="Replace an existing studio HTML file")
    args=parser.parse_args()
    try:
        build(args.project,args.output,args.force)
    except (OSError,ValueError,TypeError) as e:
        sys.exit(f"MatchCut Studio: {e}")
