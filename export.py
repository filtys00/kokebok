from datetime import datetime
import io
import json
import os
from sqlite3 import Connection
from typing import IO
import zipfile

from db import *

def _format_timestamp(timestamp: int) -> str:
    """Returns `timestamp` as human-readable string."""

    time = datetime.fromtimestamp(timestamp)
    months = {
         1: 'januar',   2: 'febuar',    3: 'mars',
         4: 'april',    5: 'mai',       6: 'juni',
         7: 'juli',     8: 'august',    9: 'september',
        10: 'oktober', 11: 'november', 12: 'desember',
    }
    return f'{time.day}. {months[time.month]} {time.year}'

# Copied with adaptions from 'recipe_share()' in 'recipes.js'
def _format_recipe(recipe: Recipe) -> str:
    """Returns `recipe` as human-readable plain text."""

    text = recipe.name
    text += '\n' + '-' * min(len(recipe.name), 16) + '\n'
    text += '\nLaga den ' + _format_timestamp(recipe.time_created) + '\n'
    if recipe.time_created != recipe.time_changed:
        text += 'Sist endra den ' + _format_timestamp(recipe.time_changed) + '\n'
    if (recipe.note):
        text += '\nNotat:\n' + recipe.note + '\n'
    if (len(recipe.image_file_names) > 0):
        text += '\n[har ' + str(len(recipe.image_file_names)) + ' bilete]\n'
    text += '\nIngrediensar:\n'
    for group_name, ingredients in recipe.ingredient_groups:
        if group_name:
            text += '\n' + group_name + ':\n'
        text += ingredients + '\n'
    text += '\nFramgangsmåte:'
    i = 1
    for step in recipe.steps:
        if i != 1 or step.title:
            text += '\n'
        if step.title:
            text += '\n' + step.title + ':\n'
        text += '\n' + str(i) + '.\n' + step.text
        if step.tip:
            text += '\n\nRåd:\n' + step.tip
        if (step.image_file_name):
            text += '\n\n[har bilete]'
        i += 1
    return text + '\n'

def export_user_recipes(conn: Connection, user_id: int) -> io.BytesIO:
    recipe_summaries = get_recipe_summaries(conn, user_id)
    recipes = map(lambda summary: get_recipe(conn, summary.id), recipe_summaries)
    recipes = filter(None, recipes)
    recipes = list(recipes)

    zip_bytes = io.BytesIO()

    with zipfile.ZipFile(zip_bytes, 'w', zipfile.ZIP_DEFLATED) as zip:
        zipinfo = zipfile.ZipInfo('.maskinlesbart')
        zipinfo.filename = '.maskinlesbart/'
        EXTERNAL_ATTR_WIN_DIR = 0x10
        EXTERNAL_ATTR_WIN_HID = 0x02
        SYSTEM_WIN = 0
        zipinfo.external_attr = EXTERNAL_ATTR_WIN_DIR | EXTERNAL_ATTR_WIN_HID
        zipinfo.create_system = SYSTEM_WIN
        zip.writestr(zipinfo, b'')

        recipe_dicts = list(map(lambda recipe: recipe.to_json_dict(), recipes))
        zip.writestr('.maskinlesbart/recipes.json', json.dumps(recipe_dicts, separators=(',', ':')))

        image_paths: dict[str, str] = dict()
        for recipe in recipes:
            if list(map(lambda r: r.name, recipes)).count(recipe.name) > 1:
                name = f'{recipe.name} [{recipe.id}]'
            else:
                name = f'{recipe.name}'

            zip.writestr(f'{name}.txt', _format_recipe(recipe))

            has_step_image = False
            for i, step in enumerate(recipe.steps):
                if step.image_file_name is None: continue
                has_step_image = True

                path = f'{user_images_path}/u{user_id}_{step.image_file_name}'
                _, ext = os.path.splitext(step.image_file_name)
                zip_path = f'Bilde/{name} (steg {i + 1}){ext}'
                zip.write(path, zip_path)
                image_paths[step.image_file_name] = zip_path

            for i, image_file_name in enumerate(recipe.image_file_names):
                path = f'{user_images_path}/u{user_id}_{image_file_name}'
                _, ext = os.path.splitext(image_file_name)
                zip_path = (f'Bilde/{name}{ext}' if len(recipe.image_file_names) == 1 and not has_step_image
                            else f'Bilde/{name} ({i + 1}){ext}')
                zip.write(path, zip_path)
                image_paths[image_file_name] = zip_path

        if len(image_paths) > 0:
            zip.writestr('.maskinlesbart/image_paths.json', json.dumps(image_paths, separators=(',', ':')))

    zip_bytes.seek(0)

    return zip_bytes

def import_user_recipes(conn: Connection, user_id: int, file: IO[bytes]|io.BytesIO):
    with zipfile.ZipFile(file) as zip:
        if '.maskinlesbart/image_paths.json' in zip.namelist():
            image_paths: dict[str, str] = json.loads(zip.read('.maskinlesbart/image_paths.json'))
        else:
            image_paths: dict[str, str] = dict()

        image_files = (map(lambda names: FileStorage(filename=names[0], stream=io.BytesIO(zip.read(names[1]))), image_paths.items()))
        image_files = { f'newimage_{file.filename}': file for file in image_files }

        for data_recipe in json.loads(zip.read('.maskinlesbart/recipes.json')):
            recipe = NewRecipe.from_any(data_recipe, include_timestamps=True)
            recipe = recipe.ensure_image_file_names(user_id, image_files)
            add_recipe(conn, user_id, recipe)
