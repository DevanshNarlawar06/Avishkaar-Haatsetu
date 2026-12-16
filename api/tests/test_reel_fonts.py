from app.services.reels import render


def test_each_line_gets_a_font_that_has_its_letters(tmp_path, monkeypatch):
    for script in ("", "Devanagari", "Tamil"):
        (tmp_path / f"NotoSans{script}-Regular.ttf").write_bytes(b"")
    monkeypatch.setattr(render, "NOTO", tmp_path)

    def name(text):
        return render._font_for(text, "fallback.ttf").replace("\\", "/").rsplit("/", 1)[-1]

    assert name("Buy yours now ₹1334") == "NotoSans-Regular.ttf"
    assert name("हाथ से बना") == "NotoSansDevanagari-Regular.ttf"
    assert name("கையால்") == "NotoSansTamil-Regular.ttf"
    assert name("ગુજરાતી") == "fallback.ttf"
