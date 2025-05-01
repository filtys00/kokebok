from flask import Flask, render_template, g, request, jsonify, session #, redirect, url_for
from dotenv import load_dotenv
load_dotenv()
import os
import datetime
from db import check_credentials, create_db_connection
from parser import register


app = Flask(__name__)
app.permanent_session_lifetime = datetime.timedelta(days=30)
app.secret_key = os.getenv('SECRET_KEY')

@app.before_request
def before_request():
    g.conn = create_db_connection()

@app.route('/', methods=['GET'])
def routeIndex():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def routeLogin():
    if request.method == 'GET':
        return render_template('login.html')
    else:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        matchingCredentials = check_credentials(g.conn, username, password)
        print(matchingCredentials)

        # Assuming `connection` is available and `login` function from db.py is imported
        if matchingCredentials:
            session['username'] = username
            return jsonify(success=True), 200
        else:
            return jsonify(success=False, message='Invalid username or password'), 200

@app.route('/logout', methods=['POST'])
def routeLogout():
    session.pop('username', None)
    return jsonify(success=True)

@app.route('/register', methods=['GET', 'POST'])
def routeRegister():
    if request.method == 'GET':
        return render_template('register.html')
    else:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        response = register(g.conn, username, password)
        
        return response

if __name__ == "__main__":
    app.run(debug=True)

