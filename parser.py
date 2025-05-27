from sqlite3 import Connection, IntegrityError
from db import add_user, get_recipe, get_tags
from typing import Any
from flask import jsonify
from flask.wrappers import Response
import os
import json as json_lib
import shutil
import zipfile
import io

def register(conn: Connection, username: str, password: str) -> tuple[Response, int]:
    if check_valid_password(password):
        try:
            add_user(conn, username, password)
            return jsonify(success=True), 200
        except IntegrityError:
            return jsonify(success=False, message="Username already exists"), 422

    return jsonify(success=False, message="Password doesn't meet requirements"), 422

def delete_user(conn: Connection, user_id: int) -> tuple[Response, int]:
    try:
        conn.execute('DELETE FROM Users WHERE id = ?;', (str(user_id)))
        conn.commit()
        return jsonify(success=True), 200
    except IntegrityError:
        return jsonify(success=False, message="User id doesn't match current user"), 404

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

def get_user_data(conn: Connection, user_id: int):
    recipe_ids = conn.execute(
        'SELECT id FROM Recipes WHERE user_id = ?;',
        (str(user_id))).fetchall()
    conn.commit()
    recipes: list[dict[str, Any]] = []
    for recipe_id in recipe_ids:
        recipe = get_recipe(conn, recipe_id[0], user_id)
        if recipe != None:
            recipes.append(recipe.to_json_dict())
    for recipe in recipes:
        del recipe['user_id']
    
    json: dict[str, Any] = {
        'user_id': user_id,
        'recipes': recipes,
        'tags': get_tags(conn, user_id),
        'username': conn.execute('SELECT username FROM Users WHERE id = ?;', (str(user_id))).fetchone()[0],
    }

    # Creates the temp directory
    temp_dir = os.path.join('temp', str(user_id))
    if not os.path.exists(temp_dir):
        os.makedirs(temp_dir)
    
    # Creates the images folder
    images_dir = os.path.join(temp_dir, 'images')
    if not os.path.exists(images_dir):
        os.makedirs(images_dir)
    
    # Copies the image files
    for file_name in os.listdir('user_images'):
        if file_name.startswith(f'u{user_id}_'):
            image_file_name = file_name[len(f'u{user_id}_'):]
            shutil.copyfile(f'user_images/{file_name}', f'{images_dir}/{image_file_name}')

    # Creates a json file       
    json_file = os.path.join(temp_dir, 'data.json')
    with open(json_file, 'w') as file:
        json_lib.dump(json, file, indent=4)

    # Zips the files in memory and deletes the temp directory
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, _, files in os.walk(temp_dir):
            for file in files:
                zipf.write(os.path.join(root, file), 
                           os.path.relpath(os.path.join(root, file), 
                           temp_dir))
                
    shutil.rmtree(temp_dir)
    return memory_file.getvalue()
