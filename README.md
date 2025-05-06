# Setting up the Recipe Book

## Install dependencies

### Windows

```pip install -r requirements.txt```

### Linux

#### Arch derived systems

```pacman -S python-dotenv python-flask python-simplejson python-werkzeug```

#### Other

Consult your distribution's package manager. Either you install the runtime dependencies from the package manager, or you can install them from the command line with `pip install -r requirements.txt`

### macOS

```pip install -r requirements.txt```

## Setting up the database

Run `python setup_db.py`

## Running the server

Run `python main.py`
