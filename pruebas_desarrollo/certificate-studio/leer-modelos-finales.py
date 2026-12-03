"""Comprueba texto, marcas de prueba y QR de los PDF del ensayo aislado."""

import json
import os
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

if os.environ.get("UAJMS_QR_TOOLS"):
    sys.path.insert(0, os.environ["UAJMS_QR_TOOLS"])
import pymupdf
import zxingcpp
from PIL import Image

base = Path(os.environ["UAJMS_E2E_OUTPUT"])
captures = base / "capturas"
captures.mkdir(exist_ok=True)
items = json.loads((base / "certificados.json").read_text(encoding="utf-8"))
tokens = set()
host = "http://localhost:8081"


def flat(value):
    return " ".join(unicodedata.normalize("NFC", value).split())


for entry in items:
    with pymupdf.open(base / entry["name"]) as doc:
        assert len(doc) == 1
        page = doc[0]
        assert abs(page.rect.width * 25.4 / 72 - 297) < .01
        assert len(page.get_images()) == 2
        text = flat(page.get_text())
        for value in [entry["folio"], entry["code"], "SIN VALIDEZ OFICIAL", *entry["participant"].values()]:
            if value:
                assert flat(value) in text, (entry["name"], value)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), colorspace=pymupdf.csGRAY)
        barcodes = zxingcpp.read_barcodes(Image.frombytes("L", (pix.width, pix.height), pix.samples))
        assert len(barcodes) == 1
        url = urllib.parse.urlsplit(barcodes[0].text)
        assert (url.scheme, url.netloc, url.path) == ("http", "localhost:8081", "/verificar-certificado")
        token = url.fragment
        assert re.fullmatch(r"[A-Za-z0-9_-]{43}", token)
        assert token not in tokens
        tokens.add(token)
        req = urllib.request.Request(
            host + "/api/certificate-studio/verify",
            data=json.dumps({"token": token}).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=6) as response:
            actual = json.load(response)
        assert (actual["folio"], actual["participantName"], actual["isDemo"]) == (entry["folio"], entry["participant"]["nombre"], True)
        if entry["name"].endswith("-1.pdf"):
            page.get_pixmap(matrix=pymupdf.Matrix(1.7, 1.7)).save(captures / (Path(entry["name"]).stem + ".png"))

assert len(tokens) == 12
print("12 PDF con dos logos, QR únicos, texto Unicode, código impreso y verificación pública.")
