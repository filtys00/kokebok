import datetime
import json
import os
import requests
from typing import Any
from urllib.parse import SplitResult, urlsplit
import warnings

from dotenv import load_dotenv
from flask import (
    Response, Flask,
    g, request, session,
    jsonify, redirect, render_template, send_file, send_from_directory, url_for
)

# Load '.env' before importing 'db' so path constants are correctly initialized.
load_dotenv(os.getenv('DATA_PATH', './data') + '/.env')

from db import *
from export import export_user_recipes, import_user_recipes

ensure_init()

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

    return render_template('profile.html', logged_in=True, username=session['username'])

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

@app.route('/api/user/recipes.zip', methods=['GET'])
def api_user_recipes_download():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']

    zip_file = export_user_recipes(g.conn, user_id)

    return send_file(
        zip_file,
        as_attachment=True,
        download_name=f'{session['username']} sine oppskrifter.zip',
        mimetype='application/zip',
    )

@app.route('/api/user/recipes.zip', methods=['POST'])
def api_user_recipes_upload():
    if not 'user_id' in session:
        return 'Not logged in', 401
    user_id = session['user_id']
    if len(request.files) != 1:
        return 'Must upload one file', 400
    file = next(iter(request.files.values()))

    try:
        import_user_recipes(g.conn, user_id, file.stream)
    except Exception as e:
        return str(e), 400

    return '', 204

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

    headers: dict[str, str] = {
                 'Accept': request.headers['Accept'],
        'Accept-Language': request.headers['Accept-Language'],
             'User-Agent': request.headers['User-Agent'],
    }
    requests_response = requests.get(url, headers=headers)

    flask_response = Response(requests_response.content)
    flask_response.headers['Content-Type'] = requests_response.headers['Content-Type']
    return flask_response, requests_response.status_code

builtin_importers_path = './importers'

@app.route('/api/importers', methods=['GET'])
def api_importers():
    file_names: set[str] = set()
    for file_name in os.listdir(builtin_importers_path):
        if not (file_name.startswith('importer-') and file_name.endswith('.js')): continue
        file_names.add(file_name)

    if os.path.isdir(custom_importers_path):
        for file_name in os.listdir(custom_importers_path):
            if not (file_name.startswith('importer-') and file_name.endswith('.js.disabled')): continue
            file_name = file_name[:-9]
            if file_name in file_names:
                file_names.remove(file_name)
            else:
                warnings.warn(f'Cannot disable importer \'{file_name}\'; no such built-in importer')
        for file_name in os.listdir(custom_importers_path):
            if not (file_name.startswith('importer-') and file_name.endswith('.js')): continue
            file_names.add(file_name)

    sites: set[str] = set()
    for file_name in file_names:
        site = file_name[9:-3].split('+', 1)[0]
        if site.startswith('www.'): site = site[4:]
        sites.add(site)

    return jsonify(list(sites))

@app.route('/api/importer/<path:url_or_name>', methods=['GET'])
def api_importer(url_or_name: str):
    if request.args.get('dir') == 'builtin' and url_or_name.startswith('importer-') and url_or_name.endswith('.js'):
        return send_from_directory(builtin_importers_path, url_or_name)
    if request.args.get('dir') == 'custom'  and url_or_name.startswith('importer-') and url_or_name.endswith('.js'):
        return send_from_directory(custom_importers_path, url_or_name)

    def find_importer(dir_path: str, url: SplitResult):
        for file_name in os.listdir(dir_path):
            if not (file_name.startswith('importer-') and file_name.endswith('.js')): continue
            names = file_name[9:-3].split('+', 1)
            hostname = names[0]
            path = '/' + names[1].replace('+', '/') + '/' if len(names) > 1 else ''

            if url.hostname == hostname and url.path.startswith(path):
                return file_name

        return None

    url = urlsplit(url_or_name)
    builtin_file_name = find_importer(builtin_importers_path, url)
    custom_file_name = find_importer(custom_importers_path, url) if os.path.isdir(custom_importers_path) else None

    if builtin_file_name and os.path.exists(f'{custom_importers_path}/{builtin_file_name}.disabled'):
        builtin_file_name = None

    if not builtin_file_name and not custom_file_name:
        return Response('No importer for this URL', 404)
    elif builtin_file_name and not custom_file_name:
        return send_file(f'{builtin_importers_path}/{builtin_file_name}')
    elif not builtin_file_name and custom_file_name:
        return send_file(f'{custom_importers_path}/{custom_file_name}')
    else:
        glue_code = f'''\
import * as builtin from '/api/importer/{builtin_file_name}?dir=builtin';
import * as custom  from '/api/importer/{custom_file_name}?dir=custom';

export const name = custom.name ?? builtin.name;
export const note = custom.note ?? builtin.note;
export const tags = custom.tags ?? builtin.tags;
export const image_urls = custom.image_urls ?? builtin.image_urls;
export const ingredient_groups = custom.ingredient_groups ?? builtin.ingredient_groups;
export const steps = custom.steps ?? builtin.steps;\
        '''
        return Response(glue_code, 200, [('Content-Type', 'application/javascript')])

if __name__ == "__main__":
    app.run()

