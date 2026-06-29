from sqlite3 import Connection
from db import get_recipe, get_tags, get_recipe_summaries, get_username
from typing import Any
import os
import json as json_lib
import shutil
import zipfile
import io

def export_user_data(conn: Connection, user_id: int):
    recipe_summaries = get_recipe_summaries(conn, user_id)
    recipes: list[dict[str, Any]] = []
    for recipe_summary in recipe_summaries:
        recipe = get_recipe(conn, recipe_summary.id, user_id)
        if recipe != None:
            recipes.append(recipe.to_json_dict())
    for recipe in recipes:
        del recipe['user_id']
        
    username = get_username(conn, user_id)
    
    json: dict[str, Any] = {
        'user_id': user_id,
        'recipes': recipes,
        'tags': get_tags(conn, user_id),
        'username': username,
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

    # Creates a zip file
    memory_file = io.BytesIO()
    try:
        with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for root, _, files in os.walk(temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    arc_path = os.path.relpath(file_path, temp_dir)
                    with open(file_path, 'rb') as f:
                        zipf.writestr(arc_path, f.read())

        # Reset the file pointer to the beginning
        memory_file.seek(0)

        # Send the file as a response
        return memory_file
    finally:
        # Delete the temp directory regardless of whether an exception is thrown
        shutil.rmtree(temp_dir)
