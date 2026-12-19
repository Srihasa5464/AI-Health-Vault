from ai_assistant import ask_health_assistant

response = ask_health_assistant(
    question="What is TSH in a thyroid test?",
    language="English"
)

print("\n========== GEMINI AI RESPONSE ==========\n")
print(response)