CREATE TABLE Users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);

CREATE TABLE Recipes (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    note TEXT,
    time_created INTEGER NOT NULL,
    time_changed INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES Users(id)
);

CREATE TABLE IngredientGroups (
    recipe_id INTEGER NOT NULL,
    sort_by INTEGER NOT NULL,
    group_name TEXT,
    ingredients TEXT NOT NULL,
    PRIMARY KEY (recipe_id, sort_by),
    UNIQUE (recipe_id, group_name),
    FOREIGN KEY (recipe_id) REFERENCES Recipes(id)
);

CREATE TABLE Steps (
    recipe_id INTEGER NOT NULL,
    sort_by INTEGER NOT NULL,
    text TEXT NOT NULL,
    title TEXT,
    tip TEXT,
    image_file_name TEXT,
    PRIMARY KEY (recipe_id, sort_by),
    FOREIGN KEY (recipe_id) REFERENCES Recipes(id)
);

CREATE TABLE Images (
    recipe_id INTEGER,
    sort_by INTEGER NOT NULL,
    file_name TEXT NOT NULL,
    PRIMARY KEY (recipe_id, file_name),
    UNIQUE (recipe_id, sort_by),
    FOREIGN KEY (recipe_id) REFERENCES Recipes(id)
);

CREATE TABLE Tags (
    recipe_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (recipe_id, name),
    FOREIGN KEY (recipe_id) REFERENCES Recipes(id)
);
