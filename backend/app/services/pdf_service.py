from pathlib import Path
from threading import Lock
from typing import Literal

import pymupdf
from pydantic import BaseModel
from tesserocr import OEM, PSM, PyTessBaseAPI


class ReportPage(BaseModel):
    page: int
    text: str
    source: Literal["native", "ocr", "unreadable"] = "native"


# PyMuPDF must not process documents concurrently in different threads.
_pdf_lock = Lock()
_TESSDATA = Path(__file__).resolve().parents[1] / "tessdata"
_MAX_OCR_PAGES = 5
_MAX_EDGE_PIXELS = 2600


def _recognize(page: pymupdf.Page, engine: PyTessBaseAPI) -> str:
    scale = min(3.0, _MAX_EDGE_PIXELS / max(page.rect.width, page.rect.height))
    image = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), colorspace=pymupdf.csGRAY)
    pixels = image.samples
    engine.SetImageBytes(pixels, image.width, image.height, 1, image.stride)
    engine.SetSourceResolution(216)
    if not engine.Recognize(timeout=3000):
        return ""
    return engine.GetUTF8Text().strip()


def extract_pages(data: bytes) -> list[ReportPage]:
    try:
        with _pdf_lock, pymupdf.open(stream=data, filetype="pdf") as document:
            if document.needs_pass:
                raise ValueError("Choose a PDF without password protection.")
            pages = [
                ReportPage(page=number, text=page.get_text("text", sort=True))
                for number, page in enumerate(document, start=1)
            ]
            scanned = [page for page in pages if not page.text.strip()]
            if len(scanned) > _MAX_OCR_PAGES:
                raise ValueError("OCR supports up to five scanned pages per upload. Split the PDF into smaller files.")
            if scanned:
                with PyTessBaseAPI(path=str(_TESSDATA), lang="eng", oem=OEM.LSTM_ONLY, psm=PSM.AUTO) as engine:
                    for page in scanned:
                        page.text = _recognize(document[page.page - 1], engine)
                        page.source = "ocr" if page.text else "unreadable"
    except (pymupdf.FileDataError, RuntimeError) as error:
        raise ValueError("This PDF could not be read. Try a new copy.") from error

    if not any(page.text.strip() for page in pages):
        raise ValueError("No readable text found. Try a clearer scan or a text-based PDF.")
    return pages
