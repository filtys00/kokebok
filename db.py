from time import time
from typing import NamedTuple
from werkzeug.security import generate_password_hash, check_password_hash
from sqlite3 import Connection, connect
from os import getenv

class User(NamedTuple):
    id: int
    username: str
    password: str

class Ingredients(NamedTuple):
    group_name: str|None
    text: str

class Step(NamedTuple):
    text: str
    tip: str|None = None
    image_file_name: str|None = None

class NewRecipe(NamedTuple):
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredients: list[Ingredients]
    steps: list[Step]

class Recipe(NamedTuple):
    id: int
    user_id: int
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredients: list[Ingredients]
    steps: list[Step]
    time_created: int
    time_changed: int

database_path = './database.sqlite'

def create_db_connection() -> Connection:
    return connect(database_path)

def hash_password(password: str) -> str:
    pepper = getenv('PEPPER')
    if not pepper:
        raise Exception('PEPPER environment variable is not set')
    password_hash = generate_password_hash(password+pepper)
    return password_hash

def add_user(conn: Connection, username: str, password: str) -> User:
    password_hash = hash_password(password)
    conn.execute('INSERT INTO Users(username, password_hash) VALUES (?, ?);', (username, password_hash))
    id: int = conn.execute('SELECT last_insert_rowid();').fetchone()[0]
    conn.commit()
    return User(id, username, password_hash)

def add_recipe(conn: Connection, user: User, recipe: NewRecipe) -> None:
    now = int(time())
    conn.execute(
        'INSERT INTO Recipes(user_id, name, note, time_created, time_changed) VALUES (?, ?, ?, ?, ?);',
        (user.id, recipe.name, recipe.note, now, now),
    )
    recipe_id: int = conn.execute('SELECT last_insert_rowid();').fetchone()[0]
    for i, tag in enumerate(recipe.tags):
        conn.execute('INSERT INTO Tags(recipe_id, name) VALUES (?, ?);', (recipe_id, tag))
    for i, image_file_name in enumerate(recipe.image_file_names):
        conn.execute(
            'INSERT INTO Images(recipe_id, sort_by, file_name) VALUES (?, ?, ?);',
            (recipe_id, i, image_file_name),
        )
    for i, (header, ingredients) in enumerate(recipe.ingredients):
        conn.execute(
            'INSERT INTO Ingredients(recipe_id, sort_by, group_name, text) VALUES (?, ?, ?, ?);',
            (recipe_id, i, header, ingredients),
        )
    for i, step in enumerate(recipe.steps):
        conn.execute(
            'INSERT INTO Steps(recipe_id, sort_by, text, tip, image_file_name) VALUES (?, ?, ?, ?, ?);',
            (recipe_id, i, step.text, step.tip, step.image_file_name),
        )
    conn.commit()
    
def check_credentials(conn: Connection, username: str, password: str) -> bool:
    pepper = getenv('PEPPER')
    if not pepper:
        raise Exception('PEPPER environment variable is not set')

    row = conn.execute('SELECT password_hash FROM Users WHERE username = ?;', (username,)).fetchone()
    if not row:
        return False
    password_hash = row[0]
    
    if check_password_hash(password_hash, password+pepper):
        return True
    return False
