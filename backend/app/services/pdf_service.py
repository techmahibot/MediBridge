from threading import Lock

import pymupdf
from pydantic import BaseModel


class ReportPage(BaseModel):
    page: int
    text: str


# PyMuPDF must not process documents concurrently in different threads.
_pdf_lock = Lock()


def extract_pages(data: bytes) -> list[ReportPage]:
    try:
        with _pdf_lock, pymupdf.open(stream=data, filetype="pdf") as document:
            if document.needs_pass:
                raise ValueError("Choose a PDF without password protection.")
            pages = [
                ReportPage(page=number, text=page.get_text("text"))
                for number, page in enumerate(document, start=1)
            ]
    except (pymupdf.FileDataError, RuntimeError) as error:
        raise ValueError("This PDF could not be read. Try a new copy.") from error

    if not any(page.text.strip() for page in pages):
        raise ValueError("No selectable text found. Choose a text-based PDF.")
    return pages
