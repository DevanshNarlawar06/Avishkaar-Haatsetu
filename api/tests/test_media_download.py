from fastapi.testclient import TestClient

from app.main import app
from app.services.marketing import media


def test_download_asks_the_browser_to_save(tmp_path, monkeypatch):
    file = tmp_path / "reel.mp4"
    file.write_bytes(b"video")
    monkeypatch.setattr(media, "local_file", lambda path: file)
    client = TestClient(app)

    assert "content-disposition" not in client.get("/media/kits/a.mp4").headers
    saved = client.get("/media/kits/a.mp4?download=1").headers["content-disposition"]
    assert saved.startswith("attachment") and "haatsetu.mp4" in saved
