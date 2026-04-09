"""
BMI Calculator — Flask Backend
================================
Author : Vincent Habayimana
Stack  : Python 3 · Flask
Run    : python app.py  →  open http://127.0.0.1:5000
"""

from flask import Flask, render_template, request, jsonify, session
from datetime import datetime
import json
import os

app = Flask(__name__)
# Secret key for session (change this in production!)
app.secret_key = os.environ.get("SECRET_KEY", "vh-bmi-secret-2025")


# ──────────────────────────────────────────────
# BMI Calculation Logic
# ──────────────────────────────────────────────

def calculate_bmi(weight_kg: float, height_m: float) -> float:
    """Return BMI rounded to 1 decimal place."""
    return round(weight_kg / (height_m ** 2), 1)


def get_category(bmi: float) -> dict:
    """
    Return category name, colour key, emoji, and health message
    based on WHO BMI classification.
    """
    if bmi < 18.5:
        return {
            "label":   "Underweight",
            "color":   "blue",
            "emoji":   "🔵",
            "range":   "Below 18.5",
            "risk":    "Low (but other clinical risks)",
            "message": (
                "Your BMI suggests you may be underweight. "
                "Focus on nutrient-dense foods and consult a healthcare provider."
            ),
            "tips": [
                "Eat calorie-rich, nutrient-dense foods (nuts, avocado, whole grains).",
                "Include protein in every meal (eggs, legumes, meat, dairy).",
                "Do light strength training to build healthy muscle mass.",
                "Avoid skipping meals — try 5–6 smaller meals per day.",
                "Consult a doctor or dietitian for a personalised plan.",
            ],
        }
    elif bmi < 25.0:
        return {
            "label":   "Normal Weight",
            "color":   "green",
            "emoji":   "🟢",
            "range":   "18.5 – 24.9",
            "risk":    "Low",
            "message": (
                "Great work! Your BMI is in the healthy range. "
                "Keep up your balanced lifestyle."
            ),
            "tips": [
                "Maintain a balanced diet — fruits, vegetables, lean proteins.",
                "Aim for at least 150 minutes of moderate exercise per week.",
                "Stay hydrated — drink 8+ glasses of water daily.",
                "Get 7–9 hours of quality sleep each night.",
                "Have regular health check-ups to stay on track.",
            ],
        }
    elif bmi < 30.0:
        return {
            "label":   "Overweight",
            "color":   "yellow",
            "emoji":   "🟡",
            "range":   "25.0 – 29.9",
            "risk":    "Increased",
            "message": (
                "Your BMI is slightly above the healthy range. "
                "Small, consistent changes to diet and activity can make a big difference."
            ),
            "tips": [
                "Reduce portion sizes and avoid ultra-processed foods.",
                "Increase daily steps — aim for 8,000–10,000 steps/day.",
                "Cut sugary drinks and replace with water or herbal tea.",
                "Include both cardio and strength training in your routine.",
                "Track your meals — awareness is the first step to change.",
            ],
        }
    else:
        return {
            "label":   "Obese",
            "color":   "red",
            "emoji":   "🔴",
            "range":   "30.0 and above",
            "risk":    "High",
            "message": (
                "Your BMI indicates obesity, which can increase health risks. "
                "Please consult a healthcare professional for personalised guidance."
            ),
            "tips": [
                "See a doctor before starting any new exercise or diet programme.",
                "Start with low-impact exercise: walking, swimming, cycling.",
                "Follow a calorie-controlled diet rich in vegetables and fibre.",
                "Avoid crash diets — sustainable, gradual weight loss is healthier.",
                "Consider joining a support group or working with a dietitian.",
            ],
        }


def get_ideal_weight_range(height_m: float) -> dict:
    """Calculate healthy weight range (BMI 18.5–24.9) for a given height."""
    min_w = round(18.5 * height_m ** 2, 1)
    max_w = round(24.9 * height_m ** 2, 1)
    return {"min": min_w, "max": max_w}


# ──────────────────────────────────────────────
# Unit Conversion Helpers
# ──────────────────────────────────────────────

def lbs_to_kg(lbs: float) -> float:
    return round(lbs * 0.453592, 2)

def inches_to_m(total_inches: float) -> float:
    return round(total_inches * 0.0254, 4)

def feet_inches_to_m(feet: float, inches: float) -> float:
    return inches_to_m(feet * 12 + inches)


# ──────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────

@app.route("/")
def index():
    """Serve the main page. Pass any saved history to the template."""
    history = session.get("bmi_history", [])
    return render_template("index.html", history=history)


@app.route("/calculate", methods=["POST"])
def calculate():
    """
    Accept JSON from frontend, validate, compute BMI, and return result.
    Expected JSON body:
      {
        "unit":   "metric" | "imperial",
        "weight": <number>,            # kg  or lbs
        "height": <number>,            # cm  or total inches
        "feet":   <number>,            # only when unit = imperial
        "inches_part": <number>        # only when unit = imperial
      }
    """
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"error": "Invalid request. No data received."}), 400

    unit   = data.get("unit", "metric")
    errors = []

    # ── Validate & convert weight ──
    try:
        weight_raw = float(data["weight"])
        if weight_raw <= 0:
            errors.append("Weight must be a positive number.")
        elif unit == "imperial" and weight_raw > 1400:
            errors.append("Weight seems too high. Please check your input.")
        elif unit == "metric" and weight_raw > 635:
            errors.append("Weight seems too high. Please check your input.")
    except (KeyError, TypeError, ValueError):
        errors.append("Please enter a valid weight.")
        weight_raw = None

    # ── Validate & convert height ──
    try:
        if unit == "metric":
            height_cm = float(data["height"])
            if height_cm <= 0:
                errors.append("Height must be a positive number.")
            elif height_cm < 50 or height_cm > 272:
                errors.append("Height must be between 50 cm and 272 cm.")
            height_m = round(height_cm / 100, 4)
        else:
            feet        = float(data.get("feet", 0))
            inches_part = float(data.get("inches_part", 0))
            total_in    = feet * 12 + inches_part
            if total_in <= 0:
                errors.append("Height must be a positive number.")
            elif total_in < 20 or total_in > 107:
                errors.append("Height must be between 1′8″ and 8′11″.")
            height_m = inches_to_m(total_in)
    except (KeyError, TypeError, ValueError):
        errors.append("Please enter a valid height.")
        height_m = None

    if errors:
        return jsonify({"errors": errors}), 422

    # ── Convert imperial weight to kg if needed ──
    weight_kg = lbs_to_kg(weight_raw) if unit == "imperial" else weight_raw

    # ── Compute BMI ──
    bmi      = calculate_bmi(weight_kg, height_m)
    category = get_category(bmi)
    ideal    = get_ideal_weight_range(height_m)

    # ── Save to session history (max 10 entries) ──
    entry = {
        "bmi":      bmi,
        "category": category["label"],
        "color":    category["color"],
        "weight":   weight_raw,
        "weight_unit": "kg" if unit == "metric" else "lbs",
        "height":   data.get("height") if unit == "metric" else f"{int(data.get('feet',0))}′{int(data.get('inches_part',0))}″",
        "height_unit": "cm" if unit == "metric" else "ft/in",
        "date":     datetime.now().strftime("%d %b %Y, %H:%M"),
    }
    history = session.get("bmi_history", [])
    history.insert(0, entry)
    session["bmi_history"] = history[:10]   # keep last 10

    return jsonify({
        "bmi":        bmi,
        "category":   category,
        "ideal":      ideal,
        "weight_kg":  weight_kg,
        "height_m":   height_m,
    })


@app.route("/clear-history", methods=["POST"])
def clear_history():
    """Remove all saved BMI history from the session."""
    session.pop("bmi_history", None)
    return jsonify({"status": "cleared"})


# ──────────────────────────────────────────────
# Run
# ──────────────────────────────────────────────

if __name__ == "__main__":
    # debug=True for development — set to False in production
    app.run(debug=True, host="0.0.0.0", port=5000)
