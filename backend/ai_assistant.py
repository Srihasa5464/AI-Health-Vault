
import os
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

# Load environment variables
load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY is missing from .env file")

# Initialize Gemini client
client = genai.Client(api_key=API_KEY)

MODEL_NAME = "gemini-3.5-flash-lite"


def ask_health_assistant(question, report_text="", language="English"):

    # Clean report text
    report_text = " ".join(report_text.split())

    # Limit report text to reduce processing time
    report_text = report_text[:6000]

    # AI prompt
    prompt = f"""
You are an AI Health Assistant in a healthcare management system.

Instructions:
1. Explain medical information in simple language.
2. Answer the patient's question directly.
3. Use the provided medical report when available.
4. Never diagnose diseases.
5. Never prescribe medicines or change medication doses.
6. Never invent medical values or reference ranges.
7. Encourage patients to consult qualified doctors.
8. If information is insufficient, clearly mention it.
9. Keep answers simple, clear and concise.
10. Answer in {language}.

Patient Question:
{question}

Medical Report:
{report_text if report_text else "No medical report provided."}

Provide a helpful answer.
"""

    # Generate response with automatic retry
    for attempt in range(2):

        try:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.3,
                    max_output_tokens=500
                )
            )

            if not response.text:
                raise RuntimeError("Gemini returned an empty response.")

            return response.text

        except Exception as error:

            error_message = str(error)

            print(
                f"Gemini attempt {attempt + 1} failed: "
                f"{error_message}"
            )

            # Retry temporary server overload once
            if "503" in error_message and attempt == 0:

                print("Retrying Gemini request in 2 seconds...")

                time.sleep(2)

                continue

            # Return a user-friendly error
            raise RuntimeError(
                "Gemini AI is temporarily unavailable. Please try again."
            ) from error

    raise RuntimeError(
        "Gemini AI failed after multiple attempts."
    )
