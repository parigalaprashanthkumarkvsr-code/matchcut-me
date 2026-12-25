"""Run from the repository root with python -m unittest discover -s tests."""
from pathlib import Path
import json
import tempfile
import unittest
import wave
from scripts.build import build, normalise, ROOT


class StudioTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base=Path(self.tmp.name).resolve()
        self.spec={"name":"Independent edit","scenes":[{"layout":"type","title":"Hello","seconds":1.01}]}

    def test_examples(self):
        for f in ("air-mail","espresso"):
            build(ROOT/"examples"/(f+".json"),self.base/(f+".html"))

    def test_audio_and_escape(self):
        with wave.open(str(self.base/"test.wav"),"wb") as fp:
            fp.setparams((1,2,16000,0,"NONE",""))
            fp.writeframes(bytes(32000))
        self.spec["audio"]={"voice":"test.wav"}
        self.spec["scenes"][0]["line"]="</script><script>alert(1)</script>"
        data=normalise(self.spec,self.base)
        self.assertEqual(data["frames"],30)
        self.assertTrue(data["audio"]["voice"].startswith("data:audio/wav;base64,"))
        src=self.base/"source.json"
        src.write_text(json.dumps(self.spec),encoding="utf-8")
        out=self.base/"film.html"
        build(src,out)
        html=out.read_text(encoding="utf-8")
        self.assertNotIn("<script>alert(1)",html)
        self.assertNotIn("url(assets/",html)
        self.assertNotIn(str(self.base),html)
        with self.assertRaises(ValueError):
            build(src,out)

    def test_invalid_assets(self):
        for value in ("../missing.png",str(ROOT/"assets/art/objects.webp"),"bad.svg", [["#001122","<svg>"]]):
            self.spec["assets"]={"custom":value}
            self.spec["scenes"][0]["art"]=["custom"]
            with self.assertRaises(ValueError):
                normalise(self.spec,self.base)

    def test_invalid_scene(self):
        for change in ({"seconds":0},{"title":""},{"art":["unknown"]},{"layout":"cover"},
                       {"transition":"missing"},{"pause":4},{"ease":"invalid"},{"seconds":float("nan")}):
            with self.assertRaises(ValueError):
                normalise({**self.spec,"scenes":[{**self.spec["scenes"][0],**change}]},self.base)


if __name__=="__main__":
    unittest.main()
