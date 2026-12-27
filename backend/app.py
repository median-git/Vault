from flask import Flask, request, jsonify, session
from flask_cors import CORS
import sqlite3
import time
import secrets
from werkzeug.security import check_password_hash, generate_password_hash

db = "../databases/app.db"

MAX_ATTEMPTS = 5
BASE_BLOCK_TIME = 60   # seconds (1 min)
MAX_BLOCK_TIME = 900   # seconds (15 min)

# Dummy hash to reduce timing differences when a username does not exist
DUMMY_HASH = generate_password_hash("dummy-password-for-timing-mitigation")


def get_conn():
  conn = sqlite3.connect(db, timeout=15)
  conn.row_factory = sqlite3.Row
  return conn


def init_db():
  with get_conn() as conn:
    conn.execute(
      """
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
      )
      """
    )
    conn.execute(
      """
      CREATE TABLE IF NOT EXISTS secrets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL
      )
      """
    )
    conn.execute(
      """
      CREATE TABLE IF NOT EXISTS login_attempts (
        ip TEXT NOT NULL,
        username TEXT NOT NULL,
        fail_count INTEGER NOT NULL DEFAULT 0,
        locked_until REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (ip, username)
      )
      """
    )
    conn.commit()


app = Flask(__name__)
app.secret_key = "dev-labvault-secret-key-change-in-prod"
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SECURE"] = False
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024

CORS(
  app,
  supports_credentials=True,
  origins=["http://localhost:5173"],
  methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allow_headers=["Content-Type", "X-CSRF-Token"],
)

def current_user_id():
  return session.get("user_id")


def verify_csrf():
  expected = session.get("csrf_token")
  sent = request.headers.get("X-CSRF-Token")
  if not expected or not sent or not secrets.compare_digest(expected, sent):
    return False
  return True


def get_json_dict():
  data = request.get_json(silent=True)
  return data if isinstance(data, dict) else None


@app.errorhandler(413)
def payload_too_large(_error):
  return jsonify({"error": "payload too large"}), 413


@app.route("/api/signup", methods=["POST"])
def signup():
  data = get_json_dict()
  if data is None:
    return jsonify({"error": "invalid json"}), 400

  username = data.get("username")
  password = data.get("password")
  if not isinstance(username, str) or not isinstance(password, str):
    return jsonify({"error": "username and password must be strings"}), 400

  username = username.strip()
  if not username or not password:
    return jsonify({"error": "username and password are required"}), 400

  passwd = generate_password_hash(password)
  try:
    with get_conn() as conn:
      conn.execute(
        "INSERT INTO users (username, password) VALUES (?, ?)",
        (username, passwd),
      )
      conn.commit()
    return jsonify({"message": f"{username} signed up"}), 201
  except sqlite3.IntegrityError:
    return jsonify({"message": f"{username} already exists"}), 409


@app.route("/api/login", methods=["POST"])
def login():
  data = get_json_dict()
  if data is None:
    return jsonify({"error": "invalid json"}), 400

  username = data.get("username")
  password = data.get("password")
  if not isinstance(username, str) or not isinstance(password, str):
    return jsonify({"error": "username and password must be strings"}), 400

  username = username.strip()
  if not username or not password:
    return jsonify({"error": "username and password are required"}), 400

  client_ip = request.remote_addr or "unknown"
  attempt_user = username.lower()
  now = time.time()

  with get_conn() as conn:
    record = conn.execute(
      "SELECT fail_count, locked_until FROM login_attempts WHERE ip = ? AND username = ?",
      (client_ip, attempt_user),
    ).fetchone()

    if record and record["locked_until"] > now:
      remaining = int(record["locked_until"] - now)
      return jsonify({
        "logged_in": False,
        "message": f"Too many attempts. Try again in {remaining}s",
      }), 429

    user = conn.execute(
      "SELECT id, username, password FROM users WHERE username = ?",
      (username,),
    ).fetchone()

    password_ok = check_password_hash(
      user["password"] if user else DUMMY_HASH,
      password,
    )

    if user and password_ok:
      conn.execute(
        "DELETE FROM login_attempts WHERE ip = ? AND username = ?",
        (client_ip, attempt_user),
      )
      conn.commit()

      session.clear()
      session["user_id"] = user["id"]
      session["username"] = user["username"]
      csrf_token = secrets.token_hex(32)
      session["csrf_token"] = csrf_token
      return jsonify({
        "logged_in": True,
        "user": user["username"],
        "csrf_token": csrf_token,
        "message": f"Welcome back {user['username']}!",
      }), 200

    fail_count = (record["fail_count"] if record else 0) + 1
    locked_until = 0.0
    if fail_count >= MAX_ATTEMPTS:
      exponent = fail_count - MAX_ATTEMPTS
      block_duration = min(BASE_BLOCK_TIME * (2 ** exponent), MAX_BLOCK_TIME)
      locked_until = now + block_duration

    conn.execute(
      """
      INSERT INTO login_attempts (ip, username, fail_count, locked_until)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(ip, username) DO UPDATE SET
        fail_count = excluded.fail_count,
        locked_until = excluded.locked_until
      """,
      (client_ip, attempt_user, fail_count, locked_until),
    )
    conn.commit()

    return jsonify({
      "logged_in": False,
      "message": "Invalid Credentials",
    }), 401


@app.route("/api/logout", methods=["POST"])
def logout():
  if not current_user_id():
    return jsonify({"error": "unauthorized"}), 401
  if not verify_csrf():
    return jsonify({"error": "invalid CSRF token"}), 403
  session.clear()
  return jsonify({"message": "logged out"}), 200


@app.route("/api/secrets", methods=["POST"])
def add_secret():
  uid = current_user_id()
  if not uid:
    return jsonify({"error": "unauthorized"}), 401
  if not verify_csrf():
    return jsonify({"error": "invalid CSRF token"}), 403

  data = get_json_dict()
  if data is None:
    return jsonify({"error": "invalid json"}), 400

  title = data.get("title")
  content = data.get("content")
  if not isinstance(title, str) or not isinstance(content, str):
    return jsonify({"error": "title and content must be strings"}), 400

  title = title.strip()
  if not title or not content:
    return jsonify({"error": "title and content are required"}), 400

  if len(title) > 120 or len(content) > 5000:
    return jsonify({"error": "title or content is too long"}), 400

  with get_conn() as conn:
    conn.execute(
      "INSERT INTO secrets (user_id, title, content) VALUES (?, ?, ?)",
      (uid, title, content),
    )
    conn.commit()

  return jsonify({"message": "secret saved"}), 201


@app.route("/api/secrets", methods=["GET"])
def get_secrets():
  uid = current_user_id()
  if not uid:
    return jsonify({"error": "unauthorized"}), 401

  with get_conn() as conn:
    rows = conn.execute(
      "SELECT id, title, content FROM secrets WHERE user_id = ?",
      (uid,),
    ).fetchall()

  secrets_list = [
    {"id": row["id"], "title": row["title"], "content": row["content"]}
    for row in rows
  ]
  return jsonify({"secrets": secrets_list}), 200


@app.route("/api/secrets/<int:secret_id>", methods=["PUT"])
def update_secret(secret_id):
  uid = current_user_id()
  if not uid:
    return jsonify({"error": "unauthorized"}), 401
  if not verify_csrf():
    return jsonify({"error": "invalid CSRF token"}), 403

  data = get_json_dict()
  if data is None:
    return jsonify({"error": "invalid json"}), 400

  title = data.get("title")
  content = data.get("content")
  if not isinstance(title, str) or not isinstance(content, str):
    return jsonify({"error": "title and content must be strings"}), 400

  title = title.strip()
  if not title or not content:
    return jsonify({"error": "title and content are required"}), 400

  if len(title) > 120 or len(content) > 5000:
    return jsonify({"error": "title or content is too long"}), 400

  with get_conn() as conn:
    cursor = conn.execute(
      "UPDATE secrets SET title = ?, content = ? WHERE id = ? AND user_id = ?",
      (title, content, secret_id, uid),
    )
    conn.commit()
    if cursor.rowcount == 0:
      return jsonify({"error": "secret not found"}), 404

  return jsonify({"message": "secret updated"}), 200


@app.route("/api/secrets/<int:secret_id>", methods=["DELETE"])
def delete_secret(secret_id):
  uid = current_user_id()
  if not uid:
    return jsonify({"error": "unauthorized"}), 401
  if not verify_csrf():
    return jsonify({"error": "invalid CSRF token"}), 403

  with get_conn() as conn:
    cursor = conn.execute(
      "DELETE FROM secrets WHERE id = ? AND user_id = ?",
      (secret_id, uid),
    )
    conn.commit()
    if cursor.rowcount == 0:
      return jsonify({"error": "secret not found"}), 404

  return jsonify({"message": "secret deleted"}), 200


@app.route("/api/account", methods=["DELETE"])
def delete_account():
  uid = current_user_id()
  if not uid:
    return jsonify({"error": "unauthorized"}), 401
  if not verify_csrf():
    return jsonify({"error": "invalid CSRF token"}), 403

  data = get_json_dict()
  if data is None:
    return jsonify({"error": "invalid json"}), 400

  password = data.get("password")
  if not isinstance(password, str) or not password:
    return jsonify({"error": "password is required to delete account"}), 400

  with get_conn() as conn:
    user = conn.execute(
      "SELECT id, password FROM users WHERE id = ?",
      (uid,),
    ).fetchone()
    if not user:
      session.clear()
      return jsonify({"error": "user not found"}), 404

    if not check_password_hash(user["password"], password):
      return jsonify({"error": "invalid password"}), 403

    conn.execute("DELETE FROM secrets WHERE user_id = ?", (uid,))
    conn.execute("DELETE FROM users WHERE id = ?", (uid,))
    conn.commit()

  session.clear()
  return jsonify({"message": "account deleted"}), 200


@app.after_request
def add_security_headers(response):
  response.headers["Content-Security-Policy"] = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "connect-src 'self' http://localhost:5000 http://localhost:5173; "
    "frame-ancestors 'none'"
  )
  response.headers["X-Content-Type-Options"] = "nosniff"
  response.headers["X-Frame-Options"] = "DENY"
  response.headers["Referrer-Policy"] = "no-referrer"
  return response


if __name__ == "__main__":
  init_db()
  app.run(host="localhost", port=5000, debug=True)
