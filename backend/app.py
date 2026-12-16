from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import time
from werkzeug.security import check_password_hash, generate_password_hash

db = "../databases/app.db"

failed_attempts = {}
MAX_ATTEMPTS = 5
BLOCK_TIME = 60  # seconds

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
    conn.commit()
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
    conn.commit()

app = Flask(__name__)
CORS(app)

@app.route("/api/signup", methods=["POST"])
def signup():
  data = request.get_json(silent=True) or {}
  username = (data.get("username") or "").strip()
  password = data.get("password") or ""
  if not username or not password:
    return jsonify({"error": "username and password are required"}), 400
  passwd = generate_password_hash(password)
  try:
    with get_conn() as conn:
      conn.execute(
        """
        INSERT INTO users (username, password)
        VALUES (?, ?)
        """,
        (username, passwd)
      )
      conn.commit()
    return jsonify({"message":f"{username} signed up"})
  except sqlite3.IntegrityError:
    return jsonify({"message":f"{username} already exists"})

@app.route("/api/login", methods=["POST"])
def login():
  client_ip = request.remote_addr
  record = failed_attempts.get(client_ip)

  if record and record["count"] >= MAX_ATTEMPTS:
    elapsed = time.time() - record["last_try"]
    if elapsed < BLOCK_TIME:
      remaining = int(BLOCK_TIME - elapsed)
      return jsonify({
        "logged_in": False,
        "message": f"Too many attempts. Try again in {remaining}s"
      }), 429
    else:
      failed_attempts.pop(client_ip, None)

  data = request.get_json(silent=True) or {}
  username = (data.get("username") or "").strip()
  password = data.get("password") or ""
  if not username or not password:
    return jsonify({"error": "username and password are required"}), 400

  with get_conn() as conn:
    loginfo = conn.execute(
      """
      SELECT username, password FROM users WHERE username = ?
      """,
      (username,)
      ).fetchone()
    conn.commit()
    if loginfo and check_password_hash(loginfo["password"], password):
      failed_attempts.pop(client_ip, None)
      return jsonify({
        "logged_in":True,
        "user":username,
        "message":f"Welcome back {username}!"
      })
    else:
      current_count = failed_attempts.get(client_ip, {"count": 0})["count"] + 1
      failed_attempts[client_ip] = {"count": current_count, "last_try": time.time()}
      return jsonify({
        "logged_in":False,
        "message":"Invalid Credintials",
      })

@app.route("/api/secrets", methods=["POST"])
def add_secret():
  data = request.get_json(silent=True) or {}
  username = (data.get("username") or "").strip()
  title = (data.get("title") or "").strip()
  content = data.get("content") or ""

  if not username or not title or not content:
    return jsonify({"error": "username, title, and content are required"}), 400

  with get_conn() as conn:
    user = conn.execute(
      "SELECT id FROM users WHERE username = ?",
      (username,)
    ).fetchone()

    if not user:
      return jsonify({"error": "user not found"}), 404

    conn.execute(
      """
      INSERT INTO secrets (user_id, title, content)
      VALUES (?, ?, ?)
      """,
      (user["id"], title, content)
    )
    conn.commit()

  return jsonify({"message": "secret saved", "user_id": user["id"]}), 201

@app.route("/api/secrets", methods=["GET"])
def get_secrets():
  username = (request.args.get("username") or "").strip()

  if not username:
    return jsonify({"error": "username is required"}), 400

  with get_conn() as conn:
    user = conn.execute(
      "SELECT id FROM users WHERE username = ?",
      (username,)
    ).fetchone()

    if not user:
      return jsonify({"error": "user not found"}), 404

    rows = conn.execute(
      """
      SELECT id, title, content FROM secrets WHERE user_id = ?
      """,
      (user["id"],)
    ).fetchall()

  secrets = [
    {"id": row["id"], "title": row["title"], "content": row["content"]}
    for row in rows
  ]
  return jsonify({"secrets": secrets}), 200

if __name__ == "__main__":
  init_db()
  app.run(host="127.0.0.1", port=5000, debug=True)
