import datetime
import os
from typing import Any

from dotenv import load_dotenv
load_dotenv()
from flask import Flask, g, request, session, jsonify, redirect, render_template, send_from_directory, url_for
import simplejson

from db import Ingredients, Recipe, Step, create_db_connection, get_recipe, get_recipe_names, get_user_id, update_recipe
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

        user_id = get_user_id(g.conn, username, password)
        print(user_id)

        # Assuming `connection` is available and `login` function from db.py is imported
        if user_id == None:
            return jsonify(success=False, message='Invalid username or password'), 200
        else:
            session['user_id'] = user_id
            return jsonify(success=True), 200

@app.route('/logout', methods=['POST'])
def routeLogout():
    session.pop('user_id', None)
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
    if not 'user_id' in session:
        return redirect(url_for('routeLogin'))
    return render_template('recipes.html')

@app.route('/api/image/<string:file_name>', methods=['GET'])
def api_image(file_name: str):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    return send_from_directory('user_images', f"u{user_id}_{file_name}", download_name = file_name)

def encode_set(o: Any) -> Any:
    if isinstance(o, set): return list(o) # type: ignore
    raise Exception(f'Type of value is not supported: {o}')

@app.route('/api/recipe/<int:id>', methods=['GET'])
def api_recipe_get(id: int):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    recipe = get_recipe(g.conn, id, user_id)
    if recipe == None:
        return 'Recipe not found', 404
    return simplejson.dumps(recipe, namedtuple_as_object = True, default = encode_set), 200, { 'Content-Type': 'application/json' }

@app.route('/api/recipe/<int:id>', methods=['POST'])
def api_recipe_update(id: int):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    content = request.get_json()
    if not content['id'] == id:
        return 'Wrong id', 400
    recipe = Recipe(
        id = id,
        user_id = user_id,
        name = content['name'],
        note = content['note'],
        tags = set(content['tags']),
        image_file_names = content['image_file_names'],
        ingredients = list(map(
            lambda ingredients: Ingredients(ingredients['group_name'], ingredients['text']),
            content['ingredients'],
        )),
        steps = list(map(
            lambda step: Step(step['text'], step['tip'], step['image_file_name']),
            content['steps']
        )),
        time_created = content['time_created'],
        time_changed = content['time_changed'],
    )
    update_recipe(g.conn, recipe)
    return simplejson.dumps(recipe, default=encode_set)

@app.route('/api/recipes', methods=['GET'])
def api_recipes():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    recipe_names = get_recipe_names(g.conn, user_id)
    return simplejson.dumps(recipe_names, namedtuple_as_object = True, default = encode_set), 200, { 'Content-Type': 'application/json' }

if __name__ == "__main__":
    app.run(debug=True)

