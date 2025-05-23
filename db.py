from time import time
from typing import Any, Callable, NamedTuple, Self, TypeGuard, TypeVar
from werkzeug.security import generate_password_hash, check_password_hash
from sqlite3 import Connection, connect
from os import getenv, listdir, path, remove

class IngredientGroup(NamedTuple):
    group_name: str|None
    ingredients: str

class Step(NamedTuple):
    text: str
    tip: str|None = None
    image_file_name: str|None = None

class NewRecipe(NamedTuple):
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredient_groups: list[IngredientGroup]
    steps: list[Step]

    class DeserializeError(RuntimeError): pass

    @classmethod
    def from_any(cls, object: Any) -> Self:
        """Deserialize 'object' into 'NewRecipe', raising 'NewRecipe.DeserializeError' if it is invalid."""

        T = TypeVar('T')
        def get(o: Any, key: str, is_type: Callable[[Any], TypeGuard[T]]) -> T:
            if not isinstance(o, dict): raise cls.DeserializeError(f"Invalid value '{o}'")
            if key not in o: raise cls.DeserializeError(f"Missing key '{key}'")
            value = o[key] # type: ignore
            if not is_type(value): raise cls.DeserializeError(f"Invalid value '{value}' at '{key}'")
            return value

        def is_str(o: Any) -> TypeGuard[str]: return isinstance(o, str) and len(o.strip()) > 0
        def is_str_or_none(o: Any) -> TypeGuard[str|None]: return is_str(o) or o is None
        def is_list(o: Any) -> TypeGuard[list[Any]]: return isinstance(o, list)
        def is_str_list(o: Any) -> TypeGuard[list[str]]: return is_list(o) and all(map(is_str, o))

        def get_list(o: Any, key: str, mapping: Callable[[Any, int], T]) -> list[T]:
            values = get(o, key, is_list)
            return [mapping(value, i) for i, value in enumerate(values)]

        def map_ingredient_group(o: Any, i: int) -> IngredientGroup:
            return IngredientGroup(
                group_name = get(o, 'group_name', is_str_or_none if i == 0 else is_str),
                ingredients = get(o, 'ingredients', is_str),
            )
        def map_step(o: Any, _: int) -> Step:
            return Step(
                text = get(o, 'text', is_str),
                tip = get(o, 'tip', is_str_or_none),
                image_file_name = get(o, 'image_file_name', is_str_or_none),
            )

        return cls(
            name = get(object, 'name', is_str),
            note = get(object, 'note', is_str_or_none),
            tags = set(get(object, 'tags', is_str_list)),
            image_file_names = get(object, 'image_file_names', is_str_list),
            ingredient_groups = get_list(object, 'ingredient_groups', map_ingredient_group),
            steps = get_list(object, 'steps', map_step),
        )

class Recipe(NamedTuple):
    id: int
    user_id: int
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredient_groups: list[IngredientGroup]
    steps: list[Step]
    time_created: int
    time_changed: int

    def to_json_dict(self) -> dict[str, Any]:
        """Returns a dict that are meant to be serialized into JSON."""

        def map_ingredient_group(group: IngredientGroup) -> dict[str, Any]:
            return {
                'group_name': group.group_name,
                'ingredients': group.ingredients,
            }
        def map_step(step: Step) -> dict[str, Any]:
            return {
                'text': step.text,
                'tip': step.tip,
                'image_file_name': step.image_file_name,
            }
        object: dict[str, Any] = {
            'id': self.id,
            'user_id': self.user_id,
            'name': self.name,
            'note': self.note,
            'tags': list(self.tags),
            'image_file_names': self.image_file_names,
            'ingredient_groups': list(map(map_ingredient_group, self.ingredient_groups)),
            'steps': list(map(map_step, self.steps)),
            'time_created': self.time_created,
            'time_changed': self.time_changed,
        }
        return object

database_path = './database.sqlite'

def create_db_connection() -> Connection:
    return connect(database_path)

def hash_password(password: str) -> str:
    pepper = getenv('PEPPER')
    if not pepper:
        raise Exception('PEPPER environment variable is not set')
    password_hash = generate_password_hash(password+pepper)
    return password_hash

RecipeName = NamedTuple('Recipe', [('id', int), ('name', str)])
def get_recipe_names(conn: Connection, user_id: int) -> list[RecipeName]:
    """Returns a list with the `name` and `id` of all the recipes owned by `user_id`."""

    rows = conn.execute('SELECT id, name FROM Recipes WHERE user_id = ?;', (user_id,)).fetchall()
    recipe_names = map(lambda row: RecipeName(int(row[0]), row[1]), rows)
    return list(recipe_names)

def get_tags(conn: Connection, user_id: int) -> list[str]:
    """Returns a list of all the different tags used on the recipes owned by `user_id`."""

    rows = conn.execute(
        'SELECT DISTINCT Tags.name FROM Tags JOIN Recipes on Tags.recipe_id = Recipes.id WHERE user_id = ?;',
        (user_id,)
    ).fetchall()
    tags = map(lambda row: row[0], rows)

    return list(tags)

def has_recipe(conn: Connection, recipe_id: int, user_id: int) -> bool:
    """Checks weather the recipe with id `recipe_id` exists and is owned by `user_id`."""

    row = conn.execute('SELECT 1 FROM Recipes WHERE id = ? AND user_id = ?;', (recipe_id, user_id)).fetchone()
    return False if row == None else True

def get_recipe(conn: Connection, recipe_id: int, user_id: int) -> Recipe|None:
    """Returns the recipe with id `recipe_id`, if it exists and is owned by `user_id`."""

    recipe_row = conn.execute(
        'SELECT name, note, time_created, time_changed FROM Recipes WHERE id = ? AND user_id = ?;',
        (recipe_id, user_id)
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
    ingredient_group_rows = conn.execute(
        'SELECT group_name, ingredients FROM IngredientGroups WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()
    step_rows = conn.execute(
        'SELECT text, tip, image_file_name FROM Steps WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()

    return Recipe(
        id = recipe_id,
        user_id = user_id,
        name = recipe_row[0],
        note = recipe_row[1],
        tags = set(map(lambda row: row[0], tag_rows)),
        image_file_names = list(map(lambda row: row[0], image_file_name_rows)),
        ingredient_groups = list(map(lambda row: IngredientGroup(row[0], row[1]), ingredient_group_rows)),
        steps = list(map(lambda row: Step(row[0], row[1], row[2]), step_rows)),
        time_created = recipe_row[2],
        time_changed = recipe_row[3],
    )

def add_user(conn: Connection, username: str, password: str) -> int:
    """Create a new user with `username` and `password` (will be hashed).\\\nReturns the id of the new user."""

    password_hash = hash_password(password)
    conn.execute('INSERT INTO Users(username, password_hash) VALUES (?, ?);', (username, password_hash))
    id: int = conn.execute('SELECT last_insert_rowid();').fetchone()[0]
    conn.commit()
    return id

def add_recipe(conn: Connection, user_id: int, recipe: NewRecipe) -> int:
    """Save `recipe` as a new recipe owned by `user_id`.\\\nReturns the id of the new recipe."""

    now = int(time())
    conn.execute(
        'INSERT INTO Recipes(user_id, name, note, time_created, time_changed) VALUES (?, ?, ?, ?, ?);',
        (user_id, recipe.name, recipe.note, now, now),
    )
    recipe_id: int = conn.execute('SELECT last_insert_rowid();').fetchone()[0]
    for i, tag in enumerate(recipe.tags):
        conn.execute('INSERT INTO Tags(recipe_id, name) VALUES (?, ?);', (recipe_id, tag))
    for i, image_file_name in enumerate(recipe.image_file_names):
        conn.execute(
            'INSERT INTO Images(recipe_id, sort_by, file_name) VALUES (?, ?, ?);',
            (recipe_id, i, image_file_name),
        )
    for i, (group_name, ingredients) in enumerate(recipe.ingredient_groups):
        conn.execute(
            'INSERT INTO IngredientGroups(recipe_id, sort_by, group_name, ingredients) VALUES (?, ?, ?, ?);',
            (recipe_id, i, group_name, ingredients),
        )
    for i, step in enumerate(recipe.steps):
        conn.execute(
            'INSERT INTO Steps(recipe_id, sort_by, text, tip, image_file_name) VALUES (?, ?, ?, ?, ?);',
            (recipe_id, i, step.text, step.tip, step.image_file_name),
        )
    conn.commit()
    return recipe_id

def update_recipe(conn: Connection, recipe_id: int, user_id: int, recipe: NewRecipe) -> None:
    """Save `recipe` as `recipe_id`, if it exists and is owned by `user_id`."""

    if not has_recipe(conn, recipe_id, user_id):
        return None

    now = int(time())
    conn.execute(
        'UPDATE Recipes SET name = ?, note = ?, time_changed = ? WHERE id = ? AND user_id = ?;',
        (recipe.name, recipe.note, now, recipe_id, user_id),
    )
    conn.execute('DELETE FROM Tags WHERE recipe_id = ?', (recipe_id,))
    for i, tag in enumerate(recipe.tags):
        conn.execute(
            'INSERT INTO Tags(recipe_id, name) VALUES (?, ?);',
            (recipe_id, tag)
        )
    conn.execute('DELETE FROM Images WHERE recipe_id = ?', (recipe_id,))
    for i, image_file_name in enumerate(recipe.image_file_names):
        conn.execute(
            'INSERT INTO Images(recipe_id, sort_by, file_name) VALUES (?, ?, ?);',
            (recipe_id, i, image_file_name),
        )
    conn.execute('DELETE FROM IngredientGroups WHERE recipe_id = ?', (recipe_id,))
    for i, (group_name, ingredients) in enumerate(recipe.ingredient_groups):
        conn.execute(
            'INSERT INTO IngredientGroups(recipe_id, sort_by, group_name, ingredients) VALUES (?, ?, ?, ?);',
            (recipe_id, i, group_name, ingredients),
        )
    conn.execute('DELETE FROM Steps WHERE recipe_id = ?', (recipe_id,))
    for i, step in enumerate(recipe.steps):
        conn.execute(
            'INSERT INTO Steps(recipe_id, sort_by, text, tip, image_file_name) VALUES (?, ?, ?, ?, ?);',
            (recipe_id, i, step.text, step.tip, step.image_file_name),
        )
    conn.commit()

def delete_recipe(conn: Connection, recipe_id: int, user_id: int) -> None:
    """Deletes the recipe with id `recipe_id`, if it exists and is owned by `user_id`."""

    if not has_recipe(conn, recipe_id, user_id):
        return None

    conn.execute('DELETE FROM Tags WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Images WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM IngredientGroups WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Steps WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Recipes WHERE id = ?;', (recipe_id,))
    conn.commit()

def get_user_id(conn: Connection, username: str, password: str) -> int|None:
    """Returns the id of the user with `username` and `password`, if it exists."""

    pepper = getenv('PEPPER')
    if not pepper:
        raise Exception('PEPPER environment variable is not set')

    row = conn.execute('SELECT id, password_hash FROM Users WHERE username = ?;', (username,)).fetchone()
    if not row:
        return None
    user_id = row[0]
    password_hash = row[1]

    if check_password_hash(password_hash, password+pepper):
        return user_id

    return None

def delete_all_user_recipes(conn: Connection, user_id: int):
    recipe_ids = conn.execute(
        'SELECT id FROM Recipes WHERE user_id = ?;',
        (str(user_id))).fetchall()
    conn.commit()
    for recipe_id in recipe_ids:
        delete_recipe(conn, recipe_id[0], user_id)
    
    for file_name in listdir('user_images'):
        if file_name.startswith(f'u{user_id}_'):
            remove(path.join('user_images', file_name))
    
    