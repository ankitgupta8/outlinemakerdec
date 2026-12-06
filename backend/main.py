"""FastAPI application for PDF Outline Maker (Stateless with Backblaze B2)."""

import os
import uuid
import tempfile
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from contextlib import asynccontextmanager
from typing import Optional
from pydantic import BaseModel

from models import (
    BookmarkItem, GenerateRequest, ParseTextRequest,
    UploadResponse, ParseTextResponse, ExistingOutline,
    PageNumberRequest, SplitPdfRequest, SplitPdfResponse,
    SplitPdfBySizeRequest, SplitPart, DriveUploadRequest
)
from services import pdf_service, ai_service, storage_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[*] PDF Outline Maker API starting (Stateless B2 Mode)...")
    yield
    print("[*] Shutting down...")


app = FastAPI(
    title="PDF Outline Maker",
    description="Stateless PDF tool using PyMuPDF and Backblaze B2",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Pydantic Models extensions ──────────────────────────────────────────────

class PresignedUrlResponse(BaseModel):
    uploadUrl: str
    fileId: str

class DownloadUrlResponse(BaseModel):
    downloadUrl: str


# ─── Temp Management ─────────────────────────────────────────────────────────

def get_tmp_path(file_id: str) -> str:
    """Get a temporary path for processing, ensuring dir exists."""
    tmp_dir = Path(tempfile.gettempdir()) / "pdf_outline_maker"
    tmp_dir.mkdir(exist_ok=True)
    return str(tmp_dir / file_id)

def cleanup_local_file(filepath: str):
    """Clean up a local tmp file."""
    try:
        if os.path.exists(filepath):
            if os.path.isdir(filepath):
                import shutil
                shutil.rmtree(filepath)
            else:
                os.remove(filepath)
    except Exception as e:
        print(f"Cleanup error: {e}")


# ─── Routes ─────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "PDF Outline Maker (Stateless)"}


@app.get("/api/presigned-url", response_model=PresignedUrlResponse)
async def get_presigned_url():
    """Get a URL to directly upload a PDF to B2 from the browser."""
    file_id = f"{uuid.uuid4().hex}.pdf"
    try:
        url = storage_service.generate_presigned_upload_url(file_id)
        return PresignedUrlResponse(uploadUrl=url, fileId=file_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/upload-drive")
async def upload_drive(request: DriveUploadRequest):
    """Download a file from Google Drive and upload to B2."""
    import gdown
    file_id = f"{uuid.uuid4().hex}.pdf"
    local_path = get_tmp_path(file_id)
    try:
        # Download from Google Drive
        output = gdown.download(request.url, local_path, fuzzy=True, quiet=True)
        if not output:
             raise HTTPException(status_code=400, detail="Failed to download from Google Drive. Ensure the link is public.")
             
        # Upload to B2
        storage_service.upload_file(local_path, file_id)
        
        # Get metadata
        page_count, outlines = pdf_service.get_metadata(local_path)
        
        return {
            "file_id": file_id,
            "filename": "Google_Drive_Document.pdf",
            "page_count": page_count,
            "outlines": outlines
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cleanup_local_file(local_path)


@app.get("/api/outlines/{file_id}")
async def get_existing_outlines(file_id: str):
    """Download the file from B2, get metadata, and return it."""
    local_path = get_tmp_path(file_id)
    try:
        # 1. Download
        storage_service.download_file(file_id, local_path)
        # 2. Extract
        page_count, outlines = pdf_service.get_metadata(local_path)
        return {"outlines": outlines, "page_count": page_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cleanup_local_file(local_path)


@app.post("/api/parse-text", response_model=ParseTextResponse)
async def parse_toc_text(request: ParseTextRequest):
    """Parse TOC text into structured bookmarks using AI."""
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    try:
        bookmarks = ai_service.parse_toc_with_ai(request.text, request.model)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")

    return ParseTextResponse(
        bookmarks=[BookmarkItem(**bm) for bm in bookmarks]
    )


@app.post("/api/parse-csv", response_model=ParseTextResponse)
async def parse_csv_text(request: ParseTextRequest):
    """Parse CSV text directly into structured bookmarks (no AI)."""
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    try:
        bookmarks = ai_service.parse_csv_text(request.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CSV error: {str(e)}")

    if not bookmarks:
        raise HTTPException(status_code=400, detail="Invalid CSV format.")
    return ParseTextResponse(
        bookmarks=[BookmarkItem(**bm) for bm in bookmarks]
    )


@app.post("/api/generate", response_model=DownloadUrlResponse)
async def generate_pdf(request: GenerateRequest):
    """Generate outlined PDF and return B2 download URL."""
    if not request.bookmarks:
        raise HTTPException(status_code=400, detail="No bookmarks provided")

    local_path = get_tmp_path(request.file_id)
    output_id = f"outlined_{uuid.uuid4().hex}.pdf"
    output_path = get_tmp_path(output_id)

    try:
        storage_service.download_file(request.file_id, local_path)
        
        bookmark_dicts = [{"title": bm.title, "page": bm.page, "level": bm.level} for bm in request.bookmarks]
        pdf_service.generate_pdf_with_outlines(local_path, bookmark_dicts, request.page_offset, output_path)
        
        storage_service.upload_file(output_path, output_id)
        download_url = storage_service.generate_presigned_download_url(output_id, filename="outlined.pdf")
        return DownloadUrlResponse(downloadUrl=download_url)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cleanup_local_file(local_path)
        cleanup_local_file(output_path)


@app.post("/api/page-numbers", response_model=DownloadUrlResponse)
async def add_page_numbers(request: PageNumberRequest):
    """Add page numbers and return B2 download URL."""
    valid_positions = ["top-left", "top-right", "bottom-left", "bottom-right"]
    if request.position not in valid_positions:
        raise HTTPException(status_code=400, detail="Invalid position")

    local_path = get_tmp_path(request.file_id)
    output_id = f"numbered_{uuid.uuid4().hex}.pdf"
    output_path = get_tmp_path(output_id)

    try:
        storage_service.download_file(request.file_id, local_path)
        pdf_service.add_page_numbers(local_path, request.position, output_path)
        
        storage_service.upload_file(output_path, output_id)
        download_url = storage_service.generate_presigned_download_url(output_id, filename="numbered.pdf")
        return DownloadUrlResponse(downloadUrl=download_url)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cleanup_local_file(local_path)
        cleanup_local_file(output_path)


def _process_split(file_id: str, split_func) -> SplitPdfResponse:
    local_path = get_tmp_path(file_id)
    split_group_id = uuid.uuid4().hex
    output_dir = get_tmp_path(split_group_id)
    os.makedirs(output_dir, exist_ok=True)

    try:
        storage_service.download_file(file_id, local_path)
        page_count, _ = pdf_service.get_metadata(local_path)
        
        # Split functionally
        parts_data = split_func(local_path, output_dir)
        
        # Upload parts to B2
        response_parts = []
        for p in parts_data:
            local_part_path = os.path.join(output_dir, p["filename"])
            b2_part_id = f"split_{split_group_id}_{p['filename']}"
            
            storage_service.upload_file(local_part_path, b2_part_id)
            
            # Use the B2 part ID as filename mapping essentially
            response_parts.append(SplitPart(
                part=p["part"],
                start=p["start"],
                end=p["end"],
                filename=b2_part_id  # Frontend will request download via this id
            ))
            
        return SplitPdfResponse(parts=response_parts, total_pages=page_count)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cleanup_local_file(local_path)
        cleanup_local_file(output_dir)


@app.post("/api/split", response_model=SplitPdfResponse)
async def split_pdf(request: SplitPdfRequest):
    if request.interval < 1:
        raise HTTPException(status_code=400, detail="Interval must be > 0")
    return _process_split(
        request.file_id, 
        lambda p, d: pdf_service.split_pdf(p, request.interval, d)
    )

@app.post("/api/split-by-size", response_model=SplitPdfResponse)
async def split_pdf_by_size(request: SplitPdfBySizeRequest):
    if request.max_size_mb <= 0:
        raise HTTPException(status_code=400, detail="Max size must be > 0")
    return _process_split(
        request.file_id, 
        lambda p, d: pdf_service.split_pdf_by_size(p, request.max_size_mb, d)
    )

@app.get("/api/download-split/{file_id}")
async def download_split(file_id: str):
    """Get a presigned redirect to download a chunk."""
    try:
        # Extract the original filename string (e.g. part_1_pages_1-5.pdf) for the download
        friendly_name = file_id.split("_", 2)[-1] if "split_" in file_id else file_id
        url = storage_service.generate_presigned_download_url(file_id, filename=friendly_name)
        return {"downloadUrl": url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/system-prompt")
async def get_system_prompt():
    return {"prompt": ai_service.get_system_prompt()}

@app.get("/api/models")
async def get_models():
    return {"models": ai_service.get_available_models()}

@app.get("/api/cron/cleanup")
async def cron_cleanup():
    """Vercel cron job endpoint to clean up old files."""
    try:
        deleted_count = storage_service.cleanup_old_files(max_age_minutes=10)
        return {"status": "success", "deleted": deleted_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/cleanup-all")
async def cleanup_all_files():
    """Immediately delete ALL files from Backblaze B2 bucket."""
    try:
        deleted_count = storage_service.cleanup_old_files(max_age_minutes=0)
        return {"status": "success", "deleted": deleted_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
