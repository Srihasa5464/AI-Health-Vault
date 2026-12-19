import fitz
import os

def extract_text_from_pdf(file_path):

    try:
        if not os.path.exists(file_path):
            return "File not found!"

        document = fitz.open(file_path)

        extracted_text = ""

        for page_number, page in enumerate(document, start=1):
            text = page.get_text()

            extracted_text += f"\n--- Page {page_number} ---\n"
            extracted_text += text

        document.close()

        if not extracted_text.strip():
            return "No readable text found in PDF. OCR is required."

        return extracted_text

    except Exception as error:
        return f"PDF extraction failed: {error}"


if __name__ == "__main__":

    pdf_path = input("Enter PDF file path: ")

    result = extract_text_from_pdf(pdf_path)

    print("\n========== EXTRACTED MEDICAL REPORT TEXT ==========\n")
    print(result)