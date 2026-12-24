"""Generate a readable PDF for demo manuals from indexed sample text."""

import pymupdf


def build_sample_manual_pdf(filename: str, chunks) -> bytes:
    """Build a readable sample PDF from indexed demo-manual text.

    Demo manuals intentionally have no uploaded original file. Generating
    the PDF from their cited chunks lets users open the sample instead of
    hitting a missing-file error.
    """
    document = pymupdf.open()
    if not chunks:
        chunks = []
    pages = chunks or [None]
    for chunk in pages:
        text = chunk.text if chunk is not None else "No sample manual text is available."
        page_number = chunk.page_number if chunk is not None else None
        # Keep each generated page readable even if a future sample chunk grows.
        parts = [text[index:index + 2200] for index in range(0, len(text), 2200)] or [text]
        for part_index, part in enumerate(parts):
            page = document.new_page(width=595, height=842)  # A4
            page.insert_text((48, 52), filename, fontsize=15, fontname="hebo")
            subtitle = "Sample manual generated from indexed demo text"
            if page_number:
                subtitle += f" · Original manual page {page_number}"
            if len(parts) > 1:
                subtitle += f" · Part {part_index + 1} of {len(parts)}"
            page.insert_text((48, 76), subtitle, fontsize=9.5, fontname="heit")
            page.draw_line((48, 92), (547, 92), color=(0.75, 0.78, 0.76), width=0.7)
            page.insert_textbox(
                pymupdf.Rect(48, 112, 547, 790),
                part,
                fontsize=11.5,
                fontname="helv",
                lineheight=1.45,
            )
    pdf_bytes = document.tobytes()
    document.close()
    return pdf_bytes


