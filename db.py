from typing import NamedTuple
from sqlite3 import Connection, connect

class User(NamedTuple):
    id: int
    username: str
    password: str

class Step(NamedTuple):
    text: str
    tip: str|None = None
    image_file_name: str|None = None

class Recipe(NamedTuple):
    id: int
    user_id: int
    name: str
    note: str|None
    tags: set[str]
    image_file_names: list[str]
    ingredients: list[tuple[str|None, str]]
    steps: list[Step]
    time_created: int
    time_changed: int

database_path = './database.sqlite'

def create_db_connection() -> Connection:
    return connect(database_path)
