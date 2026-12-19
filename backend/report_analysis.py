import re


# Supported medical report parameters
PARAMETERS = {
    "Thyroid": [
        "TSH",
        "Free T4",
        "Free T3"
    ],

    "Kidney": [
        "Serum creatinine",
        "Blood urea",
        "eGFR"
    ],

    "Diabetes": [
        "Fasting Blood Sugar",
        "Postprandial Blood Sugar",
        "HbA1c"
    ],

    "Heart": [
        "Total Cholesterol",
        "LDL",
        "HDL",
        "Triglycerides"
    ],

    "Liver": [
        "ALT",
        "AST",
        "ALP",
        "Total Bilirubin",
        "Albumin"
    ]
}


def analyze_report_text(report_text):

    results = []
    lines = report_text.splitlines()

    for category, parameter_list in PARAMETERS.items():

        for parameter in parameter_list:

            for i, line in enumerate(lines):

                if line.strip().lower() == parameter.lower():

                    if i + 2 >= len(lines):
                        break

                    value_line = lines[i + 1].strip()
                    range_line = lines[i + 2].strip()

                    value_match = re.search(
                        r"\d+(?:\.\d+)?",
                        value_line
                    )

                    range_match = re.search(
                        r"(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)",
                        range_line
                    )

                    egfr_match = re.search(
                        r"(?:usually\s*)?(\d+(?:\.\d+)?)\s+or\s+above",
                        range_line,
                        re.IGNORECASE
                    )

                    less_than_match = re.search(
                        r"(?:less than|below|<)\s*(\d+(?:\.\d+)?)",
                        range_line,
                        re.IGNORECASE
                    )

                    if value_match:

                        value = float(value_match.group())

                        if range_match:

                            minimum = float(range_match.group(1))
                            maximum = float(range_match.group(2))

                            if value < minimum:
                                status = "LOW"

                            elif value > maximum:
                                status = "HIGH"

                            else:
                                status = "NORMAL"

                        elif egfr_match:

                            minimum = float(egfr_match.group(1))

                            status = (
                                "NORMAL" if value >= minimum else "LOW"
                            )

                        elif less_than_match:

                            maximum = float(less_than_match.group(1))

                            status = (
                                "NORMAL" if value < maximum else "HIGH"
                            )

                        else:
                            break

                        results.append({
                            "category": category,
                            "parameter": parameter,
                            "value": value_line,
                            "reference_range": range_line,
                            "status": status
                        })

                    break

    return {
        "analysis": results,
        "note": (
            "Demonstration analysis only. Reference ranges are illustrative "
            "and must not be used for medical decisions. "
            "Consult a qualified doctor."
        )
    }


if __name__ == "__main__":

    sample_text = """

    ==============================
             THYROID REPORT
    ==============================

    TSH
    2.1 mIU/L
    0.4-4.0 mIU/L

    Free T4
    1.2 ng/dL
    0.8-1.8 ng/dL

    Free T3
    3.1 pg/mL
    2.3-4.2 pg/mL


    ==============================
              KIDNEY REPORT
    ==============================

    Serum creatinine
    0.9 mg/dL
    0.6-1.2 mg/dL

    Blood urea
    28 mg/dL
    15-40 mg/dL

    eGFR
    105 mL/min/1.73m²
    Usually 90 or above


    ==============================
             DIABETES REPORT
    ==============================

    Fasting Blood Sugar
    95 mg/dL
    70-99 mg/dL

    Postprandial Blood Sugar
    125 mg/dL
    Less than 140 mg/dL

    HbA1c
    5.4 %
    Less than 5.7 %


    ==============================
               HEART REPORT
    ==============================

    Total Cholesterol
    180 mg/dL
    125-200 mg/dL

    LDL
    100 mg/dL
    0-130 mg/dL

    HDL
    55 mg/dL
    40-60 mg/dL

    Triglycerides
    120 mg/dL
    0-150 mg/dL


    ==============================
               LIVER REPORT
    ==============================

    ALT
    25 U/L
    7-56 U/L

    AST
    22 U/L
    10-40 U/L

    ALP
    80 U/L
    44-147 U/L

    Total Bilirubin
    0.8 mg/dL
    0.1-1.2 mg/dL

    Albumin
    4.2 g/dL
    3.5-5.0 g/dL

    """

    result = analyze_report_text(sample_text)

    print("\n========== COMPLETE REPORT ANALYSIS ==========\n")

    for category in PARAMETERS:

        print("\n==========", category.upper(), "==========")

        category_results = [
            item for item in result["analysis"]
            if item["category"] == category
        ]

        for item in category_results:

            print("Parameter:", item["parameter"])
            print("Value:", item["value"])
            print("Reference Range:", item["reference_range"])
            print("Status:", item["status"])
            print("--------------------------------")

        if not category_results:
            print("No parameters detected.")

    print("\nTotal parameters analysed:", len(result["analysis"]))

    print("\nNOTE:", result["note"])