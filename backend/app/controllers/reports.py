from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile

from app.store import current_user
from app.services.history import extract_rows

from app.services.pdf_service import extract_pages

router = APIRouter(prefix="/api/v1/reports", tags=["Reports"], dependencies=[Depends(current_user)])
MAX_BYTES = 10 * 1024 * 1024


@router.post("/upload")
def upload_report(file: UploadFile, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if file.size is not None and file.size > MAX_BYTES:
        raise HTTPException(413, "Choose a PDF of 10 MB or less.")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Choose a PDF of 10 MB or less.")
    if not data:
        raise HTTPException(400, "The file is empty. Choose another PDF.")
    if file.content_type != "application/pdf" or not data.startswith(b"%PDF-"):
        raise HTTPException(415, "Choose a valid PDF file.")
    try:
        pages = extract_pages(data)
        return {"pages": pages, "rows": extract_rows(pages)}
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
