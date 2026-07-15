import datetime
import json
import os
import requests
from typing import Any

from dotenv import load_dotenv
load_dotenv()
from flask import (
    Response, Flask,
    g, request, session,
    jsonify, redirect, render_template, send_file, send_from_directory, url_for
)

from db import *
from export import export_recipes, export_user_data, import_user_data

app = Flask(__name__)
app.permanent_session_lifetime = datetime.timedelta(days=30)
app.secret_key = os.getenv('SECRET_KEY')

@app.before_request
def before_request():
    session.permanent = True
    if not hasattr(g, 'conn'):
        g.conn = create_db_connection()

@app.route('/', methods=['GET'])
def route_index():
    return render_template('index.html', logged_in='user_id' in session)

@app.route('/login', methods=['GET'])
def route_login():
    return render_template('login.html', logged_in='user_id' in session)

@app.route('/register', methods=['GET'])
def route_register():
    return render_template('register.html', logged_in='user_id' in session)

@app.route('/recipes', methods=['GET'])
def route_recipes():
    if not 'user_id' in session:
        return redirect(url_for('route_login', redirected_from=request.full_path.removesuffix('?')))

    return render_template('recipes.html', logged_in=True)

@app.route('/profile', methods=['GET'])
def route_profile():
    if not 'user_id' in session:
        return redirect(url_for('route_login', redirected_from=request.full_path.removesuffix('?')))

    return render_template('profile.html', logged_in=True)

@app.route('/profile/edit', methods=['GET'])
def route_profile_edit():
    if not 'user_id' in session:
        return redirect(url_for('route_login', redirected_from=request.full_path.removesuffix('?')))

    return render_template('editprofile.html', logged_in=True, username=session['username'])

@app.route('/api/user/session', methods=['POST'])
def api_user_login():
    username = request.form.get('username', type=str)
    password = request.form.get('password', type=str)
    if username is None: return 'Missing username', 400
    if password is None: return 'Missing password', 400

    user_id = get_user_id(g.conn, username, password)

    if user_id == None:
        return jsonify(field='password', message='Feil brukarnamn eller passord'), 422

    session['user_id'] = user_id
    session['username'] = username

    return '', 204

@app.route('/api/user/session', methods=['DELETE'])
def api_user_logout():
    if not 'user_id' in session:
        return 'Not logged in', 401
    session.pop('user_id')
    session.pop('username')
    return '', 204

@app.route('/api/user/new', methods=['POST'])
def api_user_new():
    username = request.form.get('username', type=str)
    password = request.form.get('password', type=str)
    if username is None: return 'Missing username', 400
    if password is None: return 'Missing password', 400

    if len(username) == 0:
        return jsonify(field='username', message='Brukarnamnet kan ikkje væra tomt'), 422
    if len(password) < 10:
        return jsonify(field='password', message='Passordet må ha minst 10 teikn'), 422

    user_id = add_user(g.conn, username, password)
    if user_id is None:
        return jsonify(field='username', message='Ein brukar med det namnet finst allereie'), 422

    return '', 204

@app.route('/api/user', methods=['POST'])
def api_user_update():
    if 'user_id' not in session:
        return 'Not logged in', 401

    password = request.form.get('password', type=str)
    if password is None: return 'Missing password', 400

    username = request.form.get('username', None, type=str)
    new_password = request.form.get('new_password', None, type=str)

    if username is not None and len(username) == 0:
        return jsonify(field='username', message='Brukarnamnet kan ikkje væra tomt'), 422
    if new_password and len(new_password) < 10:
        return jsonify(field='new_password', message='Passordet må ha minst 10 teikn'), 422

    user_id = get_user_id(g.conn, session['username'], password)
    if user_id is None:
        return jsonify(field='password', message='Feil passord'), 422

    has_updated = update_user(g.conn, user_id, username, new_password)
    if not has_updated:
        return jsonify(field='username', message='Ein brukar med det namnet finst allereie'), 422

    session['username'] = username

    return '', 204

@app.route('/api/user', methods=['DELETE'])
def api_user_delete():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    delete_user(g.conn, user_id)
    session.pop('user_id')
    session.pop('username')

    return '', 204

@app.route('/api/user/download/all', methods=['GET'])
def api_user_download_all():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    zip_file = export_user_data(g.conn, user_id)

    return send_file(
        zip_file,
        as_attachment=True,
        download_name=f'{session['username']}.zip',
        mimetype='application/zip',
    )

@app.route('/api/user/upload/all', methods=['POST'])
def api_user_upload_all():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    if len(request.files) != 1:
        return 'Must upload one file', 400
    file = next(iter(request.files.values()))

    try:
        import_user_data(g.conn, user_id, file.stream)
    except Exception as e:
        print('Could not import user data', e)
        return str(e), 400

    return '', 204

@app.route('/api/user/download/recipes', methods=['GET'])
def api_user_download_recipes():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    zip_file = export_recipes(g.conn, user_id)

    return send_file(
        zip_file,
        as_attachment=True,
        download_name=f'{session['username']}.zip',
        mimetype='application/zip',
    )

@app.route('/api/users', methods=['GET'])
def api_users():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id: int = session['user_id']

    users = get_users(g.conn)
    users = filter(lambda user: user.id != user_id, users)
    def map_user(user: User) -> dict[str, Any]:
        return { 'name': user.username, 'id': user.id }
    users = map(map_user, users)
    users = list(users)

    return jsonify(users)

@app.route('/api/recipe/new', methods=['POST'])
def api_recipe_new():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    recipe = request.form.get('recipe', type = str)
    if recipe == None:
        return 'No recipe', 400
    try:
        recipe = json.loads(recipe)
        recipe = NewRecipe.from_any(recipe)
        recipe = recipe.ensure_image_file_names(user_id, request.files.to_dict())
    except json.JSONDecodeError as e:
        return f'Invalid recipe: {e}', 400
    except NewRecipe.DeserializeError as e:
        return f'Invalid recipe: {e}', 400
    except NewRecipe.MissingImageError as e:
        return f'Invalid recipe: {e}', 400

    recipe_id = add_recipe(g.conn, user_id, recipe)

    return str(recipe_id), 200

@app.route('/api/recipe/<int:id>', methods=['POST'])
def api_recipe_update(id: int):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    if not has_recipe(g.conn, id, user_id):
        return 'Recipe not found', 404
    recipe = request.form.get('recipe', type = str)
    if recipe == None:
        return 'No recipe', 400
    try:
        recipe = json.loads(recipe)
        recipe = NewRecipe.from_any(recipe)
        recipe = recipe.ensure_image_file_names(user_id, request.files.to_dict())
    except json.JSONDecodeError as e:
        return f'Invalid recipe: {e}', 400
    except NewRecipe.DeserializeError as e:
        return f'Invalid recipe: {e}', 400
    except NewRecipe.MissingImageError as e:
        return f'Invalid recipe: {e}', 400

    update_recipe(g.conn, id, user_id, recipe)

    return '', 204

@app.route('/api/recipe/<int:id>', methods=['DELETE'])
def api_recipe_delete(id: int):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    if not has_recipe(g.conn, id, user_id):
        return 'Recipe not found', 404
    delete_recipe(g.conn, id, user_id)
    return '', 204

@app.route('/api/recipe/<int:id>', methods=['GET'])
def api_recipe_get(id: int):
    if not 'user_id' in session:
        return 'Not logged in', 401

    recipe = get_recipe(g.conn, id)
    if recipe == None:
        return 'Recipe not found', 404

    return jsonify(recipe.to_json_dict())

@app.route('/api/recipes', methods=['GET'])
def api_recipes():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = request.args.get('user_id', default=session['user_id'], type=int)

    def recipe_summary_to_dict(recipe: RecipeSummary) -> dict[str, Any]:
        return {
            'id': recipe.id,
            'name': recipe.name,
            'tags': recipe.tags,
            'time_created': recipe.time_created,
            'time_changed': recipe.time_changed,
        }

    recipe_summaries = get_recipe_summaries(g.conn, user_id)
    recipe_summaries = [recipe_summary_to_dict(recipe) for recipe in recipe_summaries]
    return jsonify(recipe_summaries)

@app.route('/api/tags', methods=['GET'])
def api_tags():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = request.args.get('user_id', default=session['user_id'], type=int)

    tags = get_tags(g.conn, user_id)

    return jsonify(tags)

@app.route('/api/image/<string:file_name>', methods=['GET'])
def api_image(file_name: str):
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = request.args.get('user_id', default=session['user_id'], type=int)

    return send_from_directory(user_images_path, f"u{user_id}_{file_name}", download_name = file_name)

@app.route('/api/reverseproxy/<path:url>', methods=['GET'])
def api_reverse_proxy(url: str):
    if not 'user_id' in session:
        return 'Not logged in', 401

    requests_response = requests.get(url)

    flask_response = Response(requests_response.content)
    flask_response.headers['Content-Type'] = requests_response.headers['Content-Type']
    return flask_response, requests_response.status_code

if __name__ == "__main__":
    app.run()

