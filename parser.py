from sqlite3 import Connection, IntegrityError
from db import add_user
from flask import jsonify
from flask.wrappers import Response

def register(conn: Connection, username: str, password: str) -> tuple[Response, int]:
    if check_valid_password(password):
        try:
            add_user(conn, username, password)
            return jsonify(success=True), 200
        except IntegrityError:
            return jsonify(success=False, message="Username already exists"), 422

    return jsonify(success=False, message="Password doesn't meet requirements"), 422

def check_valid_password(password: str) -> bool:
    if len(password) < 8:
        return False
    if not any(char.isdigit() for char in password):
        return False
    if not any(char.islower() for char in password):
        return False
    if not any(char.isupper() for char in password):
        return False
    return True