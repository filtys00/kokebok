from sqlite3 import Connection
from db import user_images_path, get_recipe, get_tags, get_recipe_summaries, get_username
from typing import Any
import os
import json as json_lib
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

    zip_bytes = io.BytesIO()

    with zipfile.ZipFile(zip_bytes, 'w', zipfile.ZIP_DEFLATED) as zip:
        zip.writestr('data.json', json_lib.dumps(json, indent=4))

        for file_name in os.listdir(user_images_path):
            prefix = f'u{user_id}_'
            if not file_name.startswith(prefix): continue
            zip.write(f'{user_images_path}/{file_name}', f'images/{file_name[len(prefix):]}')

    zip_bytes.seek(0)

    return zip_bytes
