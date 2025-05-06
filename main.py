import datetime
import os
from typing import Any

from dotenv import load_dotenv
load_dotenv()
from flask import Flask, g, request, session, jsonify, redirect, render_template, send_from_directory, url_for
import simplejson

from db import check_credentials, create_db_connection, get_recipe, get_recipe_names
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

@app.route('/recipes', methods=['GET'])
def route_recipes():
    if not 'username' in session:
        return redirect(url_for('routeLogin'))
    return render_template('recipes.html')

@app.route('/images/<string:file_name>', methods=['GET'])
def route_images(file_name: str):
    return send_from_directory('user_images', file_name)

def encode_set(o: Any) -> Any:
    if isinstance(o, set): return list(o) # type: ignore
    raise Exception(f'Type of value is not supported: {o}')

@app.route('/api/recipe/<int:id>', methods=['GET'])
def api_recipe(id: int):
    if not 'username' in session:
        return 'Not logged in', 401
    username = session['username']
    recipe = get_recipe(g.conn, username, id)
    if recipe == None:
        return 'Recipe not found', 404
    return simplejson.dumps(recipe, namedtuple_as_object = True, default = encode_set), 200, { 'Content-Type': 'application/json' }

@app.route('/api/recipes', methods=['GET'])
def api_recipes():
    if not 'username' in session:
        return 'Not logged in', 401
    username = session['username']
    recipe_names = get_recipe_names(g.conn, username)
    return simplejson.dumps(recipe_names, namedtuple_as_object = True, default = encode_set), 200, { 'Content-Type': 'application/json' }

if __name__ == "__main__":
    app.run(debug=True)

