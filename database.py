import sqlite3
import os

DB_NAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sheguard.db")

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # 1. Trusted Contacts Table (Stores only names, phone numbers, and relationship - NO GPS data)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS trusted_contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            relation TEXT NOT NULL
        )
    """)

    # 2. Legal Awareness Quiz Questions Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS quiz_questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            question TEXT NOT NULL,
            option_a TEXT NOT NULL,
            option_b TEXT NOT NULL,
            option_c TEXT NOT NULL,
            option_d TEXT NOT NULL,
            correct_option TEXT NOT NULL,
            explanation TEXT NOT NULL
        )
    """)

    # 3. Quiz Progress / Score History Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS quiz_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            score INTEGER NOT NULL,
            total INTEGER NOT NULL,
            taken_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # 4. Awareness Notifications Table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            helpline TEXT
        )
    """)

    # Seed default trusted contacts for demonstration if empty
    cursor.execute("SELECT COUNT(*) FROM trusted_contacts")
    if cursor.fetchone()[0] == 0:
        sample_contacts = [
            ("Emergency Helpline (India)", "112", "National Emergency"),
            ("Women Helpline (All India)", "181", "Women Support"),
            ("Cyber Crime Helpline", "1930", "Cyber Police")
        ]
        cursor.executemany(
            "INSERT INTO trusted_contacts (name, phone, relation) VALUES (?, ?, ?)",
            sample_contacts
        )

    # Seed verified Indian Legal Awareness Quiz Questions if empty
    cursor.execute("SELECT COUNT(*) FROM quiz_questions")
    if cursor.fetchone()[0] == 0:
        questions = [
            (
                "Legal Complaint Procedures",
                "Can a woman file a Zero FIR at any police station regardless of where the crime occurred?",
                "No, only at the station near her home",
                "Yes, at any police station in India regardless of jurisdiction",
                "Only with a lawyer's written permission",
                "Only for financial crimes",
                "B",
                "Under Indian law (BNSS / CrPC), a Zero FIR can be registered at ANY police station irrespective of jurisdiction, and the police must transfer it to the appropriate station."
            ),
            (
                "Workplace Rights",
                "Under the POSH Act 2013, every organization with how many or more employees must form an Internal Complaints Committee (ICC)?",
                "10 or more employees",
                "50 or more employees",
                "100 or more employees",
                "500 or more employees",
                "A",
                "The Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 mandates an Internal Committee (IC) for any workplace with 10 or more employees."
            ),
            (
                "Cyber Safety",
                "What is the national toll-free helpline number in India to report cybercrime and online financial fraud immediately?",
                "108",
                "1930",
                "1098",
                "139",
                "B",
                "1930 is the official National Cyber Crime Helpline operated by the Ministry of Home Affairs, along with the portal cybercrime.gov.in."
            ),
            (
                "Constitutional Rights",
                "Which Article of the Indian Constitution guarantees equality before law and prohibits discrimination on grounds of sex?",
                "Article 14 & Article 15",
                "Article 370",
                "Article 280",
                "Article 356",
                "A",
                "Article 14 guarantees equality before the law, and Article 15(1) explicitly prohibits discrimination on the grounds of religion, race, caste, sex, or place of birth."
            ),
            (
                "Free Legal Aid",
                "Under the Legal Services Authorities Act 1987, are women eligible for free legal aid regardless of their income?",
                "No, only women below the poverty line",
                "Yes, every woman is entitled to free legal aid under Section 12(c)",
                "Only senior citizens",
                "Only in criminal cases",
                "B",
                "Under Section 12(c) of the Legal Services Authorities Act, 1987, every woman is entitled to free legal services through NALSA, SLSA, and DLSA regardless of income."
            ),
            (
                "Domestic Violence",
                "What forms of abuse are covered under the Protection of Women from Domestic Violence Act (PWDVA), 2005?",
                "Only physical violence",
                "Physical, sexual, verbal, emotional, and economic abuse",
                "Only dowry harassment",
                "Only abuse by a spouse",
                "B",
                "PWDVA 2005 defines domestic violence broadly to include physical, sexual, verbal, emotional, and economic abuse within a domestic relationship."
            ),
            (
                "Arrest & Police Procedures",
                "As a general legal rule in India, between what hours can a woman NOT be arrested without prior permission from a Judicial Magistrate?",
                "Between 12:00 PM and 3:00 PM",
                "After sunset and before sunrise",
                "Only on Sundays",
                "Between 9:00 AM and 5:00 PM",
                "B",
                "Under Section 43(5) of BNSS (formerly Section 46(4) CrPC), no woman shall be arrested after sunset and before sunrise except in exceptional circumstances with prior Magistrate permission."
            ),
            (
                "Workplace Rights",
                "Under the Maternity Benefit (Amendment) Act, 2017, how many weeks of paid maternity leave are eligible women entitled to for their first two children?",
                "12 weeks",
                "18 weeks",
                "26 weeks",
                "30 weeks",
                "C",
                "The Maternity Benefit (Amendment) Act, 2017 increased paid maternity leave from 12 weeks to 26 weeks for women working in establishments with 10 or more employees."
            )
        ]
        cursor.executemany(
            """INSERT INTO quiz_questions 
               (category, question, option_a, option_b, option_c, option_d, correct_option, explanation) 
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            questions
        )

    # Seed Awareness Notifications if empty
    cursor.execute("SELECT COUNT(*) FROM notifications")
    if cursor.fetchone()[0] == 0:
        alerts = [
            (
                "Cybersecurity",
                "Report Online Harassment & Morphed Images Immediately",
                "Use the National Cyber Crime Reporting Portal (cybercrime.gov.in) or dial 1930. You can also submit anonymous complaints for cybercrimes against women.",
                "1930"
            ),
            (
                "Legal Awareness",
                "Free Legal Aid Available for Every Woman (NALSA)",
                "Under Section 12(c) of the Legal Services Authorities Act, all women qualify for free legal representation and advice via District Legal Services Authorities (DLSA).",
                "15100"
            ),
            (
                "Workplace Safety",
                "SHe-Box Portal for Workplace Sexual Harassment Complaints",
                "Women in both government and private sectors can file POSH complaints online through the Ministry of Women & Child Development's SHe-Box portal.",
                "181"
            ),
            (
                "Emergency Support",
                "One Stop Centres (Sakhi) & 112 Emergency Response",
                "Sakhi One Stop Centres provide integrated medical, legal, psychological, and temporary shelter support under one roof across districts.",
                "112 / 181"
            )
        ]
        cursor.executemany(
            "INSERT INTO notifications (category, title, summary, helpline) VALUES (?, ?, ?, ?)",
            alerts
        )

    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
    print("SheGuard database initialized successfully!")
