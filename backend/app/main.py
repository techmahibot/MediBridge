from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.controllers.reports import router as reports_router


app = FastAPI(title="MediBridge")
app.include_router(reports_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
)


@app.get("/api/v1/health")
def health() -> dict[str, bool]:
    return {"ok": True}
