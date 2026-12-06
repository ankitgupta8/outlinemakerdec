"""PDF processing service using PyMuPDF (fitz) for all PDF operations."""

import fitz  # PyMuPDF
import os
from pathlib import Path


def get_metadata(filepath: str) -> tuple[int, list[dict]]:
    """
    Get page count and existing bookmarks from PDF.
    Returns: (page_count, bookmarks list)
    """
    try:
        doc = fitz.open(filepath)
        page_count = len(doc)
        
        # PyMuPDF get_toc() returns list of [level, title, page]
        toc = doc.get_toc()
        bookmarks = []
        for item in toc:
            level, title, page = item
            bookmarks.append({
                "level": level,
                "title": title,
                "page": page
            })
            
        doc.close()
        return page_count, bookmarks
    except Exception as e:
        raise RuntimeError(f"PyMuPDF error reading metadata: {e}")


def generate_pdf_with_outlines(filepath: str, bookmarks: list[dict], page_offset: int, output_path: str):
    """
    Generate a new PDF with bookmarks.
    Writes result to output_path.
    """
    try:
        doc = fitz.open(filepath)
        
        # Build PyMuPDF TOC format: [level, title, page_number]
        # page_number in fitz is 1-indexed for TOC
        new_toc = []
        for bm in bookmarks:
            page = bm["page"] + page_offset
            if page < 1:
                page = 1
            new_toc.append([bm["level"], bm["title"], page])
            
        doc.set_toc(new_toc)
        doc.save(output_path)
        doc.close()
    except Exception as e:
        raise RuntimeError(f"PyMuPDF error writing bookmarks: {e}")


def add_page_numbers(filepath: str, position: str, output_path: str, font_size: int = 36):
    """
    Add page numbers to every page of a PDF.
    position: 'top-left', 'top-right', 'bottom-left', 'bottom-right'
    Writes result to output_path.
    """
    try:
        doc = fitz.open(filepath)

        for page_num in range(len(doc)):
            page = doc[page_num]
            rect = page.rect
            text = f"page {page_num + 1}"

            margin_x = 40
            margin_y = 50

            if position == "top-left":
                point = fitz.Point(margin_x, margin_y + font_size)
            elif position == "top-right":
                text_width = len(text) * font_size * 0.5
                point = fitz.Point(rect.width - margin_x - text_width, margin_y + font_size)
            elif position == "bottom-left":
                point = fitz.Point(margin_x, rect.height - margin_y)
            else:  # bottom-right (default)
                text_width = len(text) * font_size * 0.5
                point = fitz.Point(rect.width - margin_x - text_width, rect.height - margin_y)

            page.insert_text(
                point,
                text,
                fontsize=font_size,
                fontname="helv",
                color=(0, 0, 0),
            )

        doc.save(output_path)
        doc.close()
    except Exception as e:
        raise RuntimeError(f"PyMuPDF error adding page numbers: {e}")


def split_pdf(filepath: str, interval: int, output_dir: str) -> list[dict]:
    """
    Split a PDF into chunks of `interval` pages.
    Returns: List of dicts with 'part', 'start', 'end', 'filename' keys.
    """
    try:
        doc = fitz.open(filepath)
        total_pages = len(doc)
        
        parts = []
        part_num = 1
        start = 0  # 0-indexed for fitz

        while start < total_pages:
            end = min(start + interval - 1, total_pages - 1)
            
            output_name = f"part_{part_num}_pages_{start + 1}-{end + 1}.pdf"
            output_path = os.path.join(output_dir, output_name)
            
            # Create a new empty PDF and insert the page range
            new_doc = fitz.open()
            new_doc.insert_pdf(doc, from_page=start, to_page=end)
            new_doc.save(output_path)
            new_doc.close()
            
            parts.append({
                "part": part_num,
                "start": start + 1,
                "end": end + 1,
                "filename": output_name,
            })
            
            start = end + 1
            part_num += 1

        doc.close()
        return parts
    except Exception as e:
        raise RuntimeError(f"PyMuPDF error splitting PDF: {e}")


def split_pdf_by_size(filepath: str, max_size_mb: float, output_dir: str) -> list[dict]:
    """
    Split a PDF tracking approximate file size in MB.
    """
    try:
        doc = fitz.open(filepath)
        total_pages = len(doc)
        doc.close()

        total_size_bytes = os.path.getsize(filepath)
        max_size_bytes = max_size_mb * 1024 * 1024

        if total_size_bytes <= max_size_bytes:
            return split_pdf(filepath, interval=total_pages, output_dir=output_dir)
        
        avg_page_size = total_size_bytes / total_pages
        interval = max(1, int(max_size_bytes / avg_page_size))
        
        return split_pdf(filepath, interval=interval, output_dir=output_dir)
    except Exception as e:
         raise RuntimeError(f"Error in size calculation: {e}")
