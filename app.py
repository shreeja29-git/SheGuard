import os
import random
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from database import get_db_connection, init_db

# Load environment variables from .env
load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "sheguard_college_demo_2026")

# Initialize database on startup
init_db()

# Configure Gemini Client safely
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
gemini_client = None

if GEMINI_API_KEY and GEMINI_API_KEY != "your_actual_gemini_api_key_here":
    try:
        from google import genai
        gemini_client = genai.Client(api_key=GEMINI_API_KEY)
    except Exception as e:
        print(f"Warning: Could not initialize Gemini client: {e}")

SYSTEM_INSTRUCTION = """
You are SheGuard AI, a supportive, accurate, and accessible Legal Awareness & Women's Safety Assistant in India.
Guidelines:
1. Language: Respond in the language requested by the user (English or Kannada). If the user writes in Kannada or selects Kannada mode, reply clearly in Kannada script.
2. Verified Indian Law: Base your explanations on verified Indian laws such as the Constitution of India (Articles 14, 15, 21), Bharatiya Nyaya Sanhita (BNS) / IPC women's protection provisions, Protection of Women from Domestic Violence Act (PWDVA) 2005, POSH Act 2013, Information Technology Act 2000 (cyber harassment/privacy), Zero FIR rights, and Free Legal Aid under NALSA (Section 12(c), Legal Services Authorities Act 1987).
3. Official Helplines: Mention relevant Indian helplines when helpful: 112 (National Emergency), 181 (Women Helpline), 1930 / cybercrime.gov.in (Cyber Crime), 15100 (Free Legal Aid / NALSA), and Sakhi One Stop Centres.
4. Simple & Structured: Explain legal rights in simple, everyday words using short bullet points so anyone can understand them quickly.
5. Mandatory Disclaimer: Clearly state at the end that this information is for legal awareness and educational purposes only, and does not constitute formal professional legal advice.
"""


def offline_legal_fallback(user_message, language="en"):
    """Reliable offline knowledge base if API key is missing or seminar hall Wi-Fi drops."""
    msg = user_message.lower()

    if language == "kn" or any("\u0c80" <= ch <= "\u0cff" for ch in user_message):
        return (
            "ನಮಸ್ಕಾರ! ನಾನು SheGuard ಕಾನೂನು ಅರಿವು ಸಹಾಯಕ. ಪ್ರಸ್ತುತ ಆಫ್‌ಲೈನ್ ಮೋಡ್‌ನಲ್ಲಿ ಪ್ರಮುಖ ಮಾಹಿತಿ ಇಲ್ಲಿದೆ:\n\n"
            "• ತುರ್ತು ಸಹಾಯವಾಣಿ: 112 (ಪೊಲೀಸ್ / ತುರ್ತು ಸೇವೆ)\n"
            "• ಮಹಿಳಾ ಸಹಾಯವಾಣಿ: 181 (24x7 ಮಹಿಳಾ ಸುರಕ್ಷತೆ ಮತ್ತು ಸಖಿ ಒನ್ ಸ್ಟಾಪ್ ಸೆಂಟರ್)\n"
            "• ಸೈಬರ್ ಕ್ರೈಮ್ ದೂರು: 1930 ಅಥವಾ cybercrime.gov.in\n"
            "• ಉಚಿತ ಕಾನೂನು ನೆರವು (NALSA): 15100 (ಪ್ರತಿಯೊಬ್ಬ ಮಹಿಳೆಗೂ ಉಚಿತ ಕಾನೂನು ನೆರವು ಪಡೆಯುವ ಹಕ್ಕಿದೆ)\n"
            "• Zero FIR: ಭಾರತದ ಯಾವುದೇ ಪೊಲೀಸ್ ಠಾಣೆಯಲ್ಲಿ ಪ್ರಕರಣ ದಾಖಲಿಸುವ ಹಕ್ಕು ಮಹಿಳೆಯರಿಗಿದೆ.\n\n"
            "ಸೂಚನೆ: ಈ ಮಾಹಿತಿಯು ಕೇವಲ ಶೈಕ್ಷಣಿಕ ಮತ್ತು ಕಾನೂನು ಅರಿವಿಗಾಗಿ ಮಾತ್ರ; ಇದು ವೃತ್ತಿಪರ ವಕೀಲರ ಸಲಹೆಯಲ್ಲ."
        )

    if any(k in msg for k in ["cyber", "online", "photo", "morph", "stalk", "blackmail", "social media"]):
        reply = (
            "Here is key Indian legal information regarding **Cyber Harassment & Online Safety**:\n\n"
            "• **Relevant Laws:** Under the IT Act, 2000 (Sections 66E, 67, 67A) and Bharatiya Nyaya Sanhita (BNS), online stalking, non-consensual image sharing, morphing, and cyberbullying are punishable offences.\n"
            "• **Preserve Evidence:** Take clear screenshots of profiles, URLs, messages, and timestamps without deleting anything.\n"
            "• **How to Report:** Dial **1930** immediately or file an online complaint (including anonymous complaints for crimes against women) at **cybercrime.gov.in**."
        )
    elif any(k in msg for k in ["work", "office", "posh", "boss", "colleague", "harass"]):
        reply = (
            "Here is key Indian legal information regarding **Workplace Rights (POSH Act, 2013)**:\n\n"
            "• **Internal Complaints Committee (ICC):** Every workplace with **10 or more employees** must have an ICC to address sexual harassment complaints.\n"
            "• **Filing Timeline:** A written complaint can be filed with the ICC within **3 months** of the incident (extendable up to 6 months).\n"
            "• **SHe-Box Portal:** You can also lodge a complaint directly through the Government of India's **SHe-Box** online portal or call **181**."
        )
    elif any(k in msg for k in ["domestic", "husband", "in-law", "dowry", "home", "abuse", "violence"]):
        reply = (
            "Here is key Indian legal information regarding **Protection Against Domestic Violence (PWDVA, 2005)**:\n\n"
            "• **Broad Protection:** Covers physical, sexual, verbal, emotional, and economic abuse within a domestic relationship.\n"
            "• **Right to Reside:** A woman has the legal right to reside in the shared household and can seek protection orders, residence orders, and monetary relief.\n"
            "• **Immediate Support:** Call **181** (Women Helpline), **112**, or visit your nearest **Sakhi One Stop Centre** for medical, shelter, and legal aid."
        )
    elif any(k in msg for k in ["fir", "police", "arrest", "complaint", "legal aid", "lawyer", "free"]):
        reply = (
            "Here are your key **Legal Complaint & Free Legal Aid Rights** in India:\n\n"
            "• **Zero FIR:** You can register an FIR at **any police station** in India regardless of where the incident occurred.\n"
            "• **Arrest Rules:** Under Indian criminal procedure, a woman cannot be arrested after sunset and before sunrise without prior permission from a Judicial Magistrate.\n"
            "• **Free Legal Aid:** Under Section 12(c) of the Legal Services Authorities Act, **every woman is entitled to free legal representation** regardless of income—call **15100** (NALSA)."
        )
    else:
        reply = (
            "Welcome to **SheGuard Legal Awareness Assistant**! Here are essential Indian legal rights and emergency resources:\n\n"
            "• **National Emergency:** Call **112** | **Women Helpline:** Call **181**\n"
            "• **Cyber Crime Portal:** Call **1930** or visit **cybercrime.gov.in**\n"
            "• **Free Legal Aid (NALSA):** Call **15100** (Available free to all women under Section 12(c))\n"
            "• **Ask me specifically about:** *Cyber harassment, Workplace POSH rights, Domestic violence, Zero FIR, or Constitutional rights* (in English or Kannada)."
        )

    return reply + "\n\n*Disclaimer: This information is for legal awareness and educational purposes only, not professional legal advice.*"


# ---------------- ROUTES ---------------- #

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    user_message = (data.get("message") or "").strip()
    language = data.get("language", "en")

    if not user_message:
        return jsonify({"error": "Please enter or speak a question."}), 400

    lang_note = "Respond in Kannada (ಕನ್ನಡ)." if language == "kn" else "Respond in English."
    full_prompt = f"{SYSTEM_INSTRUCTION}\n\nLanguage Instruction: {lang_note}\n\nUser Question: {user_message}"

    if gemini_client:
        try:
            response = gemini_client.models.generate_content(
                model="gemini-2.5-flash",
                contents=full_prompt,
            )
            if response and response.text:
                return jsonify({"reply": response.text, "source": "gemini"})
        except Exception as e:
            print(f"Gemini API fallback triggered: {e}")

    # Seamless fallback if API key is not configured or internet is offline
    fallback_reply = offline_legal_fallback(user_message, language)
    return jsonify({"reply": fallback_reply, "source": "offline_verified"})


@app.route("/api/contacts", methods=["GET"])
def get_contacts():
    conn = get_db_connection()
    contacts = conn.execute("SELECT * FROM trusted_contacts ORDER BY id DESC").fetchall()
    conn.close()
    return jsonify([dict(row) for row in contacts])


@app.route("/api/contacts", methods=["POST"])
def add_contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    phone = (data.get("phone") or "").strip()
    relation = (data.get("relation") or "Trusted Contact").strip()

    if not name or not phone:
        return jsonify({"error": "Name and phone number are required."}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO trusted_contacts (name, phone, relation) VALUES (?, ?, ?)",
        (name, phone, relation)
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return jsonify({"id": new_id, "name": name, "phone": phone, "relation": relation}), 201


@app.route("/api/contacts/<int:contact_id>", methods=["DELETE"])
def delete_contact(contact_id):
    conn = get_db_connection()
    conn.execute("DELETE FROM trusted_contacts WHERE id = ?", (contact_id,))
    conn.commit()
    conn.close()
    return jsonify({"status": "deleted"})


@app.route("/api/notifications", methods=["GET"])
def get_notifications():
    conn = get_db_connection()
    items = conn.execute("SELECT * FROM notifications ORDER BY id ASC").fetchall()
    conn.close()
    return jsonify([dict(row) for row in items])


@app.route("/api/quiz", methods=["GET"])
def get_quiz():
    conn = get_db_connection()
    rows = conn.execute("SELECT * FROM quiz_questions").fetchall()
    history = conn.execute(
        "SELECT score, total, taken_at FROM quiz_results ORDER BY id DESC LIMIT 5"
    ).fetchall()
    conn.close()

    questions = [dict(r) for r in rows]
    random.shuffle(questions)
    return jsonify({
        "questions": questions,
        "history": [dict(h) for h in history]
    })
@app.route("/api/quiz/submit", methods=["POST"])
def submit_quiz():
    data = request.get_json(silent=True) or {}
    score = int(data.get("score", 0))
    total = int(data.get("total", 0))

    if total <= 0:
        return jsonify({"error": "Invalid quiz submission."}), 400

    conn = get_db_connection()
    conn.execute(
        "INSERT INTO quiz_results (score, total) VALUES (?, ?)",
        (score, total)
    )
    conn.commit()
    history = conn.execute(
        "SELECT score, total, taken_at FROM quiz_results ORDER BY id DESC LIMIT 5"
    ).fetchall()
    conn.close()

    return jsonify({"status": "saved", "history": [dict(h) for h in history]})


if __name__ == "__main__":
    print("Starting SheGuard server at http://127.0.0.1:5000 ...")
    app.run(debug=True, host="127.0.0.1", port=5000)


