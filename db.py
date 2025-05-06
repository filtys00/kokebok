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

RecipeName = NamedTuple('Recipe', [('id', str), ('name', str)])
def get_recipe_names(conn: Connection, username: str) -> list[RecipeName]:
    """Returns a list with the `name` and `id` of all the recipes owned by `username`."""

    rows = conn.execute(
        '''
        SELECT Recipes.id, name FROM Recipes
        JOIN Users ON Recipes.user_id = Users.id
        WHERE username = ?;
        ''',
        (username,)
    ).fetchall()
    recipe_names = map(lambda row: RecipeName(row[0], row[1]), rows)
    return list(recipe_names)

def get_recipe(conn: Connection, username: str, recipe_id: int) -> Recipe|None:
    """Returns the recipe with id `recipe_id`, if it exists and is owned by `username`."""

    recipe_row = conn.execute(
        '''
        SELECT user_id, name, note, time_created, time_changed FROM Recipes
        JOIN Users ON Recipes.user_id = Users.id
        WHERE Recipes.id = ? AND username = ?;
        ''',
        (recipe_id, username)
    ).fetchone()
    if recipe_row == None:
        return None

    tag_rows = conn.execute(
        'SELECT name FROM Tags WHERE recipe_id = ?;',
        (recipe_id,)
    ).fetchall()
    image_file_name_rows = conn.execute(
        'SELECT file_name FROM Images WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()
    ingredient_rows = conn.execute(
        'SELECT group_name, text FROM Ingredients WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()
    step_rows = conn.execute(
        'SELECT text, tip, image_file_name FROM Steps WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()

    return Recipe(
        id = recipe_id,
        user_id = recipe_row[0],
        name = recipe_row[1],
        note = recipe_row[2],
        tags = set(map(lambda row: row[0], tag_rows)),
        image_file_names = list(map(lambda row: row[0], image_file_name_rows)),
        ingredients = list(map(lambda row: Ingredients(row[0], row[1]), ingredient_rows)),
        steps = list(map(lambda row: Step(row[0], row[1], row[2]), step_rows)),
        time_created = recipe_row[3],
        time_changed = recipe_row[4],
    )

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
