import io, json, os, re, sys, urllib.parse, urllib.request, zipfile
from pathlib import Path

if os.environ.get("UAJMS_QR_TOOLS"):
    sys.path.insert(0, os.environ["UAJMS_QR_TOOLS"])
import pymupdf
import zxingcpp
from PIL import Image

root = Path(os.environ["UAJMS_E2E_OUTPUT"])
host = os.environ.get("UAJMS_E2E_URL", "http://localhost:8080")
expected = json.loads((root / "expected.json").read_text(encoding="utf-8"))
tokens = set()
links = {}

def check(data, certificate, demo=False):
    with pymupdf.open(stream=data, filetype="pdf") as pdf:
        assert len(pdf) == 1
        page = pdf[0]
        assert abs(page.rect.width * 25.4 / 72 - 297) < .01
        assert abs(page.rect.height * 25.4 / 72 - 210) < .01
        text = page.get_text()
        assert certificate["participantName"] in text
        assert certificate["folio"] in text
        assert "SIN VALIDEZ OFICIAL" in text
        if demo:
            assert "PRUEBA · SIN VALIDEZ OFICIAL" in text
        pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), colorspace=pymupdf.csGRAY)
        qr = zxingcpp.read_barcodes(Image.frombytes("L", (pix.width, pix.height), pix.samples))
    assert len(qr) == 1
    url = urllib.parse.urlsplit(qr[0].text)
    assert url.scheme == "http"
    assert url.netloc == urllib.parse.urlsplit(host).netloc
    assert url.path == "/verificar-certificado"
    token = url.fragment
    assert re.fullmatch(r"[A-Za-z0-9_-]{43}", token)
    assert token not in tokens
    tokens.add(token)
    request = urllib.request.Request(
        f"{host}/api/certificate-studio/verify",
        data=json.dumps({"token": token}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=5) as response:
        assert response.status == 200
        assert response.headers["Cache-Control"] == "no-store"
        actual = json.load(response)
    keys = {"participantName", "folio", "status", "issuedAt", "name"}
    assert set(actual) == (keys | {"isDemo"} if demo else keys)
    assert actual.get("isDemo", False) == demo
    assert actual["participantName"] == certificate["participantName"]
    assert actual["folio"] == certificate["folio"]
    status = "revoked" if certificate["folio"] == expected["revoked"] else "issued"
    assert actual["status"] == status
    links["demo" if demo else status] = qr[0].text

with zipfile.ZipFile(root / "certificados.zip") as bundle:
    assert len(bundle.namelist()) == 10
    for certificate in expected["certificates"]:
        check(bundle.read(certificate["folio"] + ".pdf"), certificate)
check((root / "individual.pdf").read_bytes(), expected["individual"])
assert len(tokens) == 11
if "demo" in expected:
    check((root / "demostracion.pdf").read_bytes(), expected["demo"], demo=True)
(root / "verified-urls.json").write_text(json.dumps(links), encoding="utf-8")
print(f"OK: {len(tokens)} PDF A4, QR únicos y estados confirmados.")
