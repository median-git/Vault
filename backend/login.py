from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
from werkzeug.security import check_password_hash, generate_password_hash

db = "../databases/login.db"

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
      return jsonify({
        "logged_in":True,
        "user":username,
        "message":f"Welcome back {username}!"
      })
    else:
      return jsonify({
        "logged_in":False,
        "message":"Invalid Credintials",
      })

if __name__ == "__main__":
  init_db()
  app.run(host="127.0.0.1", port=5000, debug=True)
  