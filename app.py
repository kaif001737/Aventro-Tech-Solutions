import os
import re
import json
import smtplib
from datetime import datetime
from html import escape
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr, formatdate, make_msgid
from flask import Flask, render_template, request, jsonify, send_from_directory

app = Flask(__name__, static_folder='static', template_folder='templates')

# File storage for persistent inquiries
INQUIRIES_FILE = os.path.join(os.path.dirname(__file__), 'inquiries.json')

# Gmail SMTP configuration (environment variables override these defaults if set)
SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
SMTP_SECURE = os.environ.get('SMTP_SECURE', 'tls').lower()  # 'tls', 'ssl', or 'none'
SMTP_USER = os.environ.get('SMTP_USER', 'aventrotechsolutions@gmail.com')
SMTP_PASS = os.environ.get('SMTP_PASS', 'fwtvckrbnymjtykj').replace(' ', '')
CONTACT_TO_EMAIL = os.environ.get('CONTACT_TO_EMAIL', 'aventrotechsolutions@gmail.com')
MAIL_FROM = os.environ.get('MAIL_FROM', 'aventrotechsolutions@gmail.com')

COMPANY_NAME = 'AVENTRO TECH SOLUTIONS'
COMPANY_PHONE = '+91 79042 53256'

# Must match the options in the contact form (templates/index.html)
INQUIRY_TYPES = {
    'Website Development', 'AI Software Development', 'ERP / CRM', 'Custom Software',
    'Mobile Application', 'MVP Development', 'Research Services',
    'Education / Workshop', 'General Inquiry',
}


def validate_email(email_str):
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return bool(re.fullmatch(pattern, email_str.strip()))


def save_inquiry_to_disk(inquiry_data):
    try:
        inquiries = []
        if os.path.exists(INQUIRIES_FILE):
            with open(INQUIRIES_FILE, 'r', encoding='utf-8') as f:
                try:
                    inquiries = json.load(f)
                except Exception:
                    inquiries = []
        inquiries.append(inquiry_data)
        with open(INQUIRIES_FILE, 'w', encoding='utf-8') as f:
            json.dump(inquiries, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        print(f"[Error saving inquiry]: {e}")
        return False


def build_email(to_addr, subject, heading, intro, rows, text_body, html_extra='', reply_to=None):
    """Build a branded email with plain-text and HTML versions."""
    msg = MIMEMultipart('alternative')
    msg['Subject'] = ' '.join(subject.split())
    msg['From'] = formataddr((COMPANY_NAME, MAIL_FROM))
    msg['To'] = to_addr
    msg['Reply-To'] = reply_to or CONTACT_TO_EMAIL
    msg['Date'] = formatdate()
    msg['Message-ID'] = make_msgid(domain=MAIL_FROM.split('@')[-1])

    # Everything visitors type is escaped so it cannot inject HTML into the email
    rows_html = ''.join(
        f"""<tr>
          <td style="padding:10px 12px 10px 0;border-bottom:1px solid #f1f5f9;font-weight:bold;width:130px;color:#475569;vertical-align:top;">{escape(label)}</td>
          <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;color:#0f172a;">{escape(value)}</td>
        </tr>"""
        for label, value in rows
    )
    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1e293b;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="background:#0F172A;padding:24px 32px;">
      <div style="color:#ffffff;font-size:18px;font-weight:bold;letter-spacing:1px;">{COMPANY_NAME}</div>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 16px 0;color:#0F172A;font-size:20px;">{escape(heading)}</h2>
      <div style="white-space:pre-line;margin-bottom:20px;">{escape(intro)}</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;font-size:14px;">{rows_html}</table>
      {html_extra}
    </div>
    <div style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      {COMPANY_NAME} | Royapettah, Chennai, Tamil Nadu, India<br>
      {COMPANY_PHONE} | {CONTACT_TO_EMAIL}
    </div>
  </div>
</body>
</html>"""
    msg.attach(MIMEText(text_body, 'plain', 'utf-8'))
    msg.attach(MIMEText(html_body, 'html', 'utf-8'))
    return msg


def build_admin_email(inquiry):
    """Full inquiry details for the admin. Replying goes straight to the visitor."""
    rows = [
        ('Inquiry ID', inquiry['inquiry_id']),
        ('Full Name', inquiry['name']),
        ('Email', inquiry['email']),
        ('Phone', inquiry['phone'] or 'Not provided'),
        ('Organization', inquiry['organization'] or 'Not provided'),
        ('Inquiry Type', inquiry['inquiry_type']),
        ('Received', inquiry['timestamp']),
    ]
    intro = 'A visitor submitted the website contact form. Reply to this email to respond to them directly.'
    text = intro + '\n\n' + '\n'.join(f'{k}: {v}' for k, v in rows) + f"\n\nMessage:\n{inquiry['message']}\n"
    message_html = f"""<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:18px;">
        <div style="font-weight:bold;color:#475569;margin-bottom:8px;">Message</div>
        <div style="white-space:pre-wrap;">{escape(inquiry['message'])}</div>
      </div>"""
    return build_email(
        CONTACT_TO_EMAIL, f"New Inquiry: {inquiry['inquiry_type']} | {inquiry['name']}",
        'New Website Inquiry', intro, rows, text, message_html, reply_to=inquiry['email'])


def build_user_email(inquiry):
    """Confirmation for the visitor.

    The message text is deliberately not echoed back: anyone can type any address
    into the form, so echoing it would let spammers send their text from our account.
    """
    name = inquiry['name']
    greeting = 'Hello' if re.search(r'[/@:]|\w\.\w', name) else f'Dear {name}'
    intro = (
        f"{greeting},\n\n"
        f"Thank you for contacting {COMPANY_NAME}. We have received your inquiry, and our team "
        "will review it and get back to you within 24 hours.\n\n"
        "Please keep the reference number below for future communication."
    )
    rows = [
        ('Reference No.', inquiry['inquiry_id']),
        ('Inquiry Type', inquiry['inquiry_type']),
        ('Received', inquiry['timestamp']),
    ]
    closing = f'To add more details, simply reply to this email or call us at {COMPANY_PHONE}.'
    text = (
        intro + '\n\n' + '\n'.join(f'{k}: {v}' for k, v in rows)
        + f'\n\n{closing}\n\nWarm regards,\nTeam {COMPANY_NAME}\n'
    )
    closing_html = f'<p>{closing}</p><p style="margin-bottom:0;">Warm regards,<br><strong>Team {COMPANY_NAME}</strong></p>'
    return build_email(
        inquiry['email'], f"We received your inquiry | {COMPANY_NAME} [{inquiry['inquiry_id']}]",
        'Thank you for reaching out', intro, rows, text, closing_html)


def send_inquiry_emails(inquiry):
    """Send the admin notification, then the visitor confirmation.

    Returns (admin_sent, user_sent). A failed confirmation never affects the admin email.
    """
    admin_sent = user_sent = False
    if not SMTP_HOST or not SMTP_USER or not SMTP_PASS:
        print(f"[SMTP Error] SMTP not configured. Inquiry not emailed: {inquiry['inquiry_id']}")
        return admin_sent, user_sent

    try:
        smtp_class = smtplib.SMTP_SSL if SMTP_SECURE == 'ssl' else smtplib.SMTP
        with smtp_class(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            if SMTP_SECURE == 'tls':
                server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(build_admin_email(inquiry))
            admin_sent = True
            server.send_message(build_user_email(inquiry))
            user_sent = True
    except Exception as e:
        stage = 'closing connection' if user_sent else 'user confirmation' if admin_sent else 'admin notification'
        print(f"[SMTP Error] {stage} ({inquiry['inquiry_id']}): {e}")
    return admin_sent, user_sent


@app.route('/')
def home():
    return render_template('index.html')


@app.route('/favicon.ico')
def favicon():
    return send_from_directory(
        os.path.join(app.root_path, 'static', 'images'),
        'favicon.png',
        mimetype='image/png'
    )


@app.route('/api/contact', methods=['POST'])
def contact_api():
    try:
        data = request.get_json(silent=True) or request.form.to_dict()
        if not data:
            return jsonify({'success': False, 'message': 'Invalid request payload.'}), 400

        # Anti-spam Honeypot Check
        honeypot = data.get('website_url', '').strip()
        if honeypot:
            # Silently accept to trap bots without revealing defense
            return jsonify({'success': True, 'message': 'Thank you! Your inquiry has been received.'}), 200

        # Required fields validation
        name = ' '.join(str(data.get('name', '')).split())
        email = str(data.get('email', '')).strip()
        message = str(data.get('message', '')).strip()
        inquiry_type = str(data.get('inquiry_type', '')).strip()
        if inquiry_type not in INQUIRY_TYPES:
            inquiry_type = 'General Inquiry'
        phone = ' '.join(str(data.get('phone', '')).split())[:150]
        organization = ' '.join(str(data.get('organization', '')).split())[:150]

        if not name:
            return jsonify({'success': False, 'message': 'Full name is required.'}), 400
        if len(name) < 2 or len(name) > 100:
            return jsonify({'success': False, 'message': 'Name must be between 2 and 100 characters.'}), 400

        if not email or not validate_email(email):
            return jsonify({'success': False, 'message': 'Please provide a valid email address.'}), 400

        if not message:
            return jsonify({'success': False, 'message': 'Please provide your project message or inquiry details.'}), 400
        if len(message) < 10 or len(message) > 5000:
            return jsonify({'success': False, 'message': 'Message must be between 10 and 5000 characters.'}), 400

        inquiry_id = f"AVN-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}"
        timestamp = datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')

        inquiry_record = {
            'inquiry_id': inquiry_id,
            'name': name,
            'email': email,
            'phone': phone,
            'organization': organization,
            'inquiry_type': inquiry_type,
            'message': message,
            'timestamp': timestamp,
            'ip_address': request.remote_addr,
            'user_agent': request.headers.get('User-Agent', '')[:200]
        }

        # 1. Email the admin and send the visitor a confirmation
        admin_sent, user_sent = send_inquiry_emails(inquiry_record)
        inquiry_record['admin_email_sent'] = admin_sent
        inquiry_record['user_email_sent'] = user_sent

        # 2. Keep a local copy, including whether the emails went out
        save_inquiry_to_disk(inquiry_record)

        if not admin_sent:
            return jsonify({
                'success': False,
                'message': f'Sorry, we could not send your inquiry right now. Please email us directly at {CONTACT_TO_EMAIL}'
            }), 502

        message = f'Thank you for reaching out to {COMPANY_NAME}! Our team will get in touch within 24 hours.'
        if user_sent:
            message += f' A confirmation email is on its way to {email}.'
        return jsonify({'success': True, 'inquiry_id': inquiry_id, 'message': message}), 200

    except Exception as e:
        print(f"[API Contact Error]: {e}")
        return jsonify({'success': False, 'message': 'An unexpected error occurred. Please try again or reach out directly via aventrotechsolutions@gmail.com'}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    debug = os.environ.get('FLASK_DEBUG', 'True').lower() == 'true'
    print(f"Starting AVENTRO TECH SOLUTIONS Flask Server on http://127.0.0.1:{port}")
    app.run(host='0.0.0.0', port=port, debug=debug)
