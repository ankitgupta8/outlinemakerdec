"""AI service for parsing TOC text into structured bookmarks using NVIDIA NIM API."""

import csv
import io
import re
from openai import OpenAI


# NVIDIA NIM API configuration
NVIDIA_API_KEY = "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"
NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"


# Model configurations
MODEL_CONFIGS = {
    "deepseek": {
        "model": "deepseek-ai/deepseek-v3.2",
        "name": "DeepSeek V3.2",
    },
    "glm": {
        "model": "z-ai/glm4.7",
        "name": "GLM 4.7",
    },
    "kimi": {
        "model": "moonshotai/kimi-k2-instruct-0905",
        "name": "Kimi K2",
    },
    "minimax": {
        "model": "MiniMaxAI/MiniMax-M2.5",
        "name": "MiniMax M2.5",
    },
}

DEFAULT_MODEL = "kimi"

# OpenAI client for NVIDIA NIM
client = OpenAI(
    api_key=NVIDIA_API_KEY,
    base_url=NVIDIA_BASE_URL,
)

SYSTEM_PROMPT = """You are a system that parses table of contents text into structured bookmark data.

Given the text of a book's table of contents, extract each entry and output it as CSV with these columns (in this exact order):
level,page,title

Rules:
- level: 1 for chapters/parts/major sections, 2 for sections, 3 for subsections, 4 for sub-subsections
- page: the page number as an integer
- title: the full title text (no quotes unless the title itself contains commas)
- Output ONLY the CSV rows, no headers, no explanations, no markdown formatting
- Each row on its own line
- If a chapter has no explicit page number, use the page of its first section
- Maintain the order as it appears in the text
- If there are Roman numeral pages (i, ii, iii...), convert them to their integer equivalents

Example output:
1,1,Introduction
2,1,Background
2,5,Related Work
1,10,Methodology
2,10,Data Collection
2,15,Analysis Framework"""


def get_available_models() -> list[dict]:
    """Return list of available AI models."""
    return [
        {"id": key, "name": config["name"]}
        for key, config in MODEL_CONFIGS.items()
    ]


def parse_toc_with_ai(text: str, model_key: str = DEFAULT_MODEL) -> list[dict]:
    """
    Send TOC text to AI and parse response into structured bookmarks.
    
    Args:
        text: Raw table of contents text pasted by user
        model_key: Key of model to use from MODEL_CONFIGS
    
    Returns:
        List of bookmark dicts with 'title', 'page', 'level' keys
    """
    if model_key not in MODEL_CONFIGS:
        model_key = DEFAULT_MODEL

    model_name = MODEL_CONFIGS[model_key]["model"]

    response = client.chat.completions.create(
        model=model_name,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"Parse the following table of contents:\n\n{text}"},
        ],
        temperature=0.1,
        max_tokens=8192,
    )

    ai_output = response.choices[0].message.content.strip()

    # Clean up any markdown formatting the AI might add
    ai_output = re.sub(r'^```(?:csv)?\s*', '', ai_output)
    ai_output = re.sub(r'\s*```$', '', ai_output)

    return parse_csv_text(ai_output)


def parse_csv_text(csv_text: str) -> list[dict]:
    """
    Parse CSV text into bookmark list.
    Expected format: level,page,title (each row)
    """
    bookmarks = []
    reader = csv.reader(io.StringIO(csv_text.strip()))

    for row in reader:
        if not row or len(row) < 3:
            continue

        # Try to detect column order
        # Could be: level,page,title  or  title,page,level
        try:
            # Try level,page,title first
            level = int(row[0].strip())
            page = int(row[1].strip())
            title = ",".join(row[2:]).strip().strip('"')
            
            # Sanity check
            if 1 <= level <= 6 and page >= 0:
                bookmarks.append({
                    "title": title,
                    "page": page,
                    "level": level,
                })
                continue
        except ValueError:
            pass

        try:
            # Try title,page,level
            title = row[0].strip().strip('"')
            page = int(row[1].strip())
            level = int(row[2].strip())

            if 1 <= level <= 6 and page >= 0:
                bookmarks.append({
                    "title": title,
                    "page": page,
                    "level": level,
                })
                continue
        except ValueError:
            pass

    return bookmarks
