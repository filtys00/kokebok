from flask import Flask, render_template, g, request, jsonify, session #, redirect, url_for
from dotenv import load_dotenv
load_dotenv()
from sqlite3 import Connection
import os
import datetime
from db import check_password


app = Flask(__name__)
app.permanent_session_lifetime = datetime.timedelta(days=30)
app.secret_key = os.getenv('SECRET_KEY')

@app.before_request
def before_request():
    #FIXME: Connect to database
    g.connection = None

@app.route('/', methods=['GET'])
def routeIndex():
    print(session.get('username'))
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def routeLogin():
    if request.method == 'GET':
        return render_template('login.html')
    else:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        matchingCredentials = check_password(g.connection, username, password)

        # Assuming `connection` is available and `login` function from db.py is imported
        if True or matchingCredentials:
            session['username'] = username
            return jsonify(success=True)
        else:
            return jsonify(success=False, message='Invalid username or password'), 422

@app.route('/logout', methods=['POST'])
def routeLogout():
    session.pop('username', None)
    return jsonify(success=True)

if __name__ == "__main__":
    app.run(debug=True)

