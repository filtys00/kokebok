import os
from uuid import uuid4 as uuid
from time import time
from typing import Any, Callable, NamedTuple, Self, TypeGuard, TypeVar, cast

import filetype # type: ignore
from sqlite3 import Connection, connect
from werkzeug.datastructures import FileStorage
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

data_path = os.getenv('DATA_PATH', './data')
dotenv_path = data_path + '/.env'
database_path = data_path + '/database.sqlite'
user_images_path = data_path + '/user_images'
custom_importers_path = data_path + '/importers'

def create_db_connection() -> Connection:
    return connect(database_path)

def ensure_init():
    """Ensure that data paths and evironmental variables are correct."""

    if os.getenv('DATA_PATH') is None: raise LookupError('Environmental variable \'DATA_PATH\' is missing')

    if not os.path.exists(data_path):
        raise FileNotFoundError(f'Data path \'{data_path}\' does not exist')
    if not os.path.isdir(data_path):
        raise FileNotFoundError(f'Data path \'{data_path}\' does not exist')

    # Create '.env' before checking the other environmental variables
    if not os.path.exists(dotenv_path): open(dotenv_path, 'a').close()

    if os.getenv('SECRET_KEY') is None: raise LookupError('Environmental variable \'SECRET_KEY\' is missing')
    if os.getenv('PEPPER') is None: raise LookupError('Environmental variable \'PEPPER\' is missing')

    if not os.path.exists(database_path):
        with connect(database_path) as conn:
            with open('./tables.sql', 'r') as file: sql = file.read()
            conn.executescript(sql)

    if not os.path.exists(user_images_path): os.mkdir(user_images_path)
    if not os.path.exists(custom_importers_path): os.mkdir(custom_importers_path)

class IngredientGroup(NamedTuple):
    group_name: str|None
    ingredients: str

class Step(NamedTuple):
    text: str
    title: str|None = None
    tip: str|None = None
    image_file_name: str|None = None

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
                'title': step.title,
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

class NewRecipe(NamedTuple):
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredient_groups: list[IngredientGroup]
    steps: list[Step]
    time_created: None|int
    time_changed: None|int

    class DeserializeError(RuntimeError): pass

    @classmethod
    def from_any(cls, object: Any, include_timestamps: bool = False) -> Self:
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
        def is_int(o: Any) -> TypeGuard[int]: return isinstance(o, int)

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
                title = get(o, 'title', is_str_or_none),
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
            time_created = get(object, 'time_created', is_int) if include_timestamps else None,
            time_changed = get(object, 'time_changed', is_int) if include_timestamps else None,
        )

    class MissingImageError(RuntimeError): pass

    def ensure_image_file_names(self, user_id: int, request_files: dict[str, FileStorage]) -> Self:
        """
        Returns a `NewRecipe` where all image files are saved in `user_images_path`,
        filling in any missing image files from `request_files`.
        """

        files = cast(dict[str, FileStorage|None], request_files)

        def ensure_image_file_name(image_file_name: str) -> str:
            key = f'newimage_{image_file_name}'
            if key in files:
                file_storage = files.get(key)
                if file_storage == None:
                    raise self.MissingImageError(f"Image '{image_file_name}' has already been consumed")
                files[key] = None

                try:
                    new_image_file_name = save_image_file(file_storage, user_id)
                except ValueError as e:
                    raise self.MissingImageError(e)

                return new_image_file_name
            else:
                if not has_image_file(image_file_name, user_id):
                    raise self.MissingImageError(f"Missing image '{image_file_name}'")
                return image_file_name

        def ensure_step(step: Step) -> Step:
            return Step(
                text = step.text,
                title = step.title,
                tip = step.tip,
                image_file_name = ensure_image_file_name(step.image_file_name) if step.image_file_name else None,
            )

        return self.__class__(
            name = self.name,
            note = self.note,
            tags = self.tags,
            image_file_names = list(map(ensure_image_file_name, self.image_file_names)),
            ingredient_groups = self.ingredient_groups,
            steps = list(map(ensure_step, self.steps)),
            time_created = self.time_created,
            time_changed = self.time_changed,
        )

# Recipe functions

def add_recipe(conn: Connection, user_id: int, recipe: NewRecipe) -> int:
    """Save `recipe` as a new recipe owned by `user_id`.\\\nReturns the id of the new recipe."""

    now = int(time())
    conn.execute(
        'INSERT INTO Recipes(user_id, name, note, time_created, time_changed) VALUES (?, ?, ?, ?, ?);',
        (user_id, recipe.name, recipe.note, recipe.time_created or now, recipe.time_changed or now),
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
            'INSERT INTO Steps(recipe_id, sort_by, text, title, tip, image_file_name) VALUES (?, ?, ?, ?, ?, ?);',
            (recipe_id, i, step.text, step.title, step.tip, step.image_file_name),
        )
    conn.commit()
    return recipe_id

def update_recipe(conn: Connection, recipe_id: int, user_id: int, recipe: NewRecipe) -> None:
    """Save `recipe` as `recipe_id`, if it exists and is owned by `user_id`."""

    if recipe.time_created is not None or recipe.time_changed is not None:
        raise ValueError('Updating recipe timestamps is not supported')

    if not has_recipe(conn, recipe_id, user_id):
        return None

    old_file_names = get_image_file_names(conn, recipe_id)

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
            'INSERT INTO Steps(recipe_id, sort_by, text, title, tip, image_file_name) VALUES (?, ?, ?, ?, ?, ?);',
            (recipe_id, i, step.text, step.title, step.tip, step.image_file_name),
        )
    conn.commit()

    for file_name in set(old_file_names) - set(get_image_file_names(conn, recipe_id)):
        delete_image_file(file_name, user_id)

def delete_recipe(conn: Connection, recipe_id: int, user_id: int) -> None:
    """Delete the recipe with id `recipe_id`, if it exists and is owned by `user_id`."""

    if not has_recipe(conn, recipe_id, user_id):
        return None

    for file_name in get_image_file_names(conn, recipe_id):
        delete_image_file(file_name, user_id)

    conn.execute('DELETE FROM Tags WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Images WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM IngredientGroups WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Steps WHERE recipe_id = ?;', (recipe_id,))
    conn.execute('DELETE FROM Recipes WHERE id = ?;', (recipe_id,))
    conn.commit()

def has_recipe(conn: Connection, recipe_id: int, user_id: int) -> bool:
    """Checks weather the recipe with id `recipe_id` exists and is owned by `user_id`."""

    row = conn.execute('SELECT 1 FROM Recipes WHERE id = ? AND user_id = ?;', (recipe_id, user_id)).fetchone()
    return False if row == None else True

def get_recipe(conn: Connection, recipe_id: int) -> Recipe|None:
    """Returns the recipe with id `recipe_id`, if it exists."""

    recipe_row = conn.execute(
        'SELECT user_id, name, note, time_created, time_changed FROM Recipes WHERE id = ?;',
        (recipe_id,)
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
        'SELECT text, title, tip, image_file_name FROM Steps WHERE recipe_id = ? ORDER BY sort_by;',
        (recipe_id,)
    ).fetchall()

    return Recipe(
        id = recipe_id,
        user_id = recipe_row[0],
        name = recipe_row[1],
        note = recipe_row[2],
        tags = set(map(lambda row: row[0], tag_rows)),
        image_file_names = list(map(lambda row: row[0], image_file_name_rows)),
        ingredient_groups = list(map(lambda row: IngredientGroup(row[0], row[1]), ingredient_group_rows)),
        steps = list(map(lambda row: Step(row[0], row[1], row[2], row[3]), step_rows)),
        time_created = recipe_row[3],
        time_changed = recipe_row[4],
    )

def get_tags(conn: Connection, user_id: int) -> list[str]:
    """Returns a list of all the different tags used on the recipes owned by `user_id`."""

    rows = conn.execute(
        'SELECT DISTINCT Tags.name FROM Tags JOIN Recipes on Tags.recipe_id = Recipes.id WHERE user_id = ?;',
        (user_id,)
    ).fetchall()
    tags = map(lambda row: row[0], rows)

    return list(tags)

def get_image_file_names(conn: Connection, recipe_id: int) -> list[str]:
    """Returns a list of all the image file names under `recipe_id`."""

    rows = conn.execute(
        '''
        SELECT file_name FROM Images WHERE recipe_id = ?
        UNION
        SELECT image_file_name FROM Steps WHERE recipe_id = ? AND image_file_name IS NOT NULL;
        ''',
        (recipe_id, recipe_id)
    ).fetchall()

    return [row[0] for row in rows]

class RecipeSummary(NamedTuple):
    id: int
    name: str
    tags: list[str]
    time_created: int
    time_changed: int
def get_recipe_summaries(conn: Connection, user_id: int) -> list[RecipeSummary]:
    """Returns a summarized list of all the recipes owned by `user_id`."""

    recipe_rows = conn.execute(
        'SELECT id, name, time_created, time_changed FROM Recipes WHERE user_id = ?;',
        (user_id,)
    ).fetchall()

    recipes: list[RecipeSummary] = list()
    for recipe_row in recipe_rows:
        recipe_id = int(recipe_row[0])
        tag_rows = conn.execute('SELECT name FROM Tags WHERE recipe_id = ?;', (recipe_id,)).fetchall()
        recipes.append(RecipeSummary(
            id = recipe_id,
            name = recipe_row[1],
            tags = [row[0] for row in tag_rows],
            time_created = recipe_row[2],
            time_changed = recipe_row[3],
        ))

    return recipes

# User functions

def __hash_password(password: str) -> str:
    pepper = os.getenv('PEPPER')
    if not pepper:
        raise Exception('PEPPER environment variable is not set')
    password_hash = generate_password_hash(password+pepper)
    return password_hash

def add_user(conn: Connection, username: str, password: str) -> int|None:
    """
    Create a new user with `username` and `password` (will be hashed).
    \\\nReturns the id of the new user, or `None` if a user with that username already exists.
    """

    user_row = conn.execute('SELECT * FROM Users WHERE username = ?;', (username,)).fetchone()
    if user_row is not None:
        return None

    password_hash = __hash_password(password)
    conn.execute('INSERT INTO Users(username, password_hash) VALUES (?, ?);', (username, password_hash))
    id: int = conn.execute('SELECT last_insert_rowid();').fetchone()[0]
    conn.commit()
    return id

def update_user(conn: Connection, id: int, username: str|None, password: str|None) -> bool:
    """
    Update the username and/or password (will be hashed) of the user with `id`.
    \\\nReturns `True` if the update was successful, `False` if a user with the new username already exists.
    """

    if username:
        user_row = conn.execute('SELECT id FROM Users WHERE username = ?;', (username,)).fetchone()
        if user_row is not None and user_row[0] != id:
            return False
        conn.execute('UPDATE Users SET username = ? WHERE id = ?;', (username, id))
    if password:
        password_hash = __hash_password(password)
        conn.execute('UPDATE Users SET password_hash = ? WHERE id = ?;', (password_hash, id))
    conn.commit()
    return True

def delete_user(conn: Connection, user_id: int):
    """Delete the user with id `user_id`, including all recipes and uploaded images."""

    rows = conn.execute('SELECT id FROM Recipes WHERE user_id = ?;', (user_id,)).fetchall()
    for row in rows:
        delete_recipe(conn, row[0], user_id)

    for file_name in os.listdir(user_images_path):
        if file_name.startswith(f'u{user_id}_'):
            os.remove(os.path.join(user_images_path, file_name))

    conn.execute('DELETE FROM Users WHERE id = ?;', (user_id,))
    conn.commit()

def get_user_id(conn: Connection, username: str, password: str) -> int|None:
    """Returns the id of the user with `username` and `password`, if it exists."""

    pepper = os.getenv('PEPPER')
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

def get_username(conn: Connection, user_id: int) -> str:
    """Returns the username of the user with id `user_id`."""

    row = conn.execute('SELECT username FROM Users WHERE id = ?;', (user_id,)).fetchone()
    return row[0]

class User(NamedTuple):
    id: int
    username: str
def get_users(conn: Connection) -> list[User]:
    """Returns a list of all users."""

    rows = conn.execute('SELECT id, username FROM Users;').fetchall()
    users = map(lambda row: User(id = row[0], username = row[1]), rows)

    return list(users)

# Image file functions

def save_image_file(file_storage: FileStorage, user_id: int) -> str:
    """
    Save `file_storage` in the `user_images_path` folder, and return the new file name.\n
    Raises `ValueError` if `file_storage` is not an image.
    """

    base_name = secure_filename(file_storage.filename) if file_storage.filename else str(uuid())
    base_name = base_name.rsplit('.', maxsplit = 1)[0].strip()

    kind = filetype.image_match(file_storage.stream) # type: ignore
    if kind == None:
        raise ValueError('File is not a supported image')

    file_name = None
    for i in range(0, 20):
        if i == 0:
            file_name = f'{base_name}.{kind.EXTENSION}'
        elif i < 10:
            file_name = f'{base_name}_{i}.{kind.EXTENSION}'
        else:
            file_name = f'{str(uuid())}.{kind.EXTENSION}'
        try:
            with open(os.path.join(user_images_path, f'u{user_id}_{file_name}'), mode = 'xb') as file:
                file_storage.save(file)
            break
        except FileExistsError:
            file_name = None
            continue

    if file_name == None: # Give up after 10 uuid attempts
        raise RuntimeError('Could not decide new image file name')

    return file_name

def delete_image_file(file_name: str, user_id: int) -> None:
    """Delete `file_name` from the `user_images_path` folder, it it exists."""

    try:
        os.remove(os.path.join(user_images_path, f'u{user_id}_{file_name}'))
    except FileNotFoundError:
        pass

def has_image_file(file_name: str, user_id: int) -> bool:
    """Returns weather `file_name` exists in the `user_images_path` folder."""

    return os.path.exists(os.path.join(user_images_path, f'u{user_id}_{file_name}'))
