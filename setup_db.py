import os
from db import database_path, create_db_connection

if __name__ == '__main__':
    if os.path.exists(database_path):
        raise FileExistsError(f'Database file already exists: {database_path}')

    conn = create_db_connection()
    with open('./tables.sql', 'r') as file:
        conn.executescript(file.read())
    conn.close()
