"""Pydantic models for the PDF Outline Maker API."""

from pydantic import BaseModel
from typing import Optional


class BookmarkItem(BaseModel):
    """A single bookmark/outline entry."""
    title: str
    page: int
    level: int = 1


class GenerateRequest(BaseModel):
    """Request to generate a PDF with bookmarks."""
    file_id: str
    bookmarks: list[BookmarkItem]
    page_offset: int = 0  # Added to each bookmark page number


class ParseTextRequest(BaseModel):
    """Request to parse TOC text using AI."""
    text: str
    model: str = "kimi"


class UploadResponse(BaseModel):
    """Response after uploading a PDF."""
    file_id: str
    filename: str
    page_count: int


class ParseTextResponse(BaseModel):
    """Response after parsing TOC text."""
    bookmarks: list[BookmarkItem]


class ExistingOutline(BaseModel):
    """An existing outline entry from the PDF."""
    title: str
    page: int
    level: int


class PageNumberRequest(BaseModel):
    """Request to add page numbers to a PDF."""
    file_id: str
    position: str = "bottom-right"  # top-left, top-right, bottom-left, bottom-right


class SplitPdfRequest(BaseModel):
    """Request to split a PDF by page interval."""
    file_id: str
    interval: int = 100


class SplitPdfBySizeRequest(BaseModel):
    """Request to split a PDF by approximate file size in MB."""
    file_id: str
    max_size_mb: float = 10.0


class SplitPart(BaseModel):
    """A single part of a split PDF."""
    part: int
    start: int
    end: int
    filename: str


class SplitPdfResponse(BaseModel):
    """Response after splitting a PDF."""
    parts: list[SplitPart]
    total_pages: int


class DriveUploadRequest(BaseModel):
    """Request to download a PDF from a Google Drive URL."""
    url: str
