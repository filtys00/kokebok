import * as Vue from 'https://unpkg.com/vue@3.5.13/dist/vue.esm-browser.js';

/** How many milliseconds to wait before showing the loading spinner. */
const LOADING_SPINNER_DELAY = 200;

/** The name of the website, to be used in the tab title. */
const TAB_TITLE_NAME = 'Kokebok';

const NEW_RECIPE_TEMPLATE = {
    name: '',
    note: null,
    tags: [],
    image_file_names: [],
    ingredient_groups: [{ group_name: null, ingredients: '' }],
    steps: [{ text: '', tip: null, image_file_name: null }],
}

/**
 * @typedef IngredientGroup
 * @prop {string?} group_name
 * @prop {string} ingredients
 * 
 * @typedef Step
 * @prop {string} text
 * @prop {string?} tip
 * @prop {string?} image_file_name
 * 
 * @typedef Recipe
 * @prop {number} id
 * @prop {number} user_id
 * @prop {string} name
 * @prop {string?} note
 * @prop {string[]} tags
 * @prop {string[]} image_file_names
 * @prop {IngredientGroup[]} ingredient_groups
 * @prop {Step[]} steps
 * @prop {number} time_created
 * @prop {number} time_changed
 * 
 * @typedef PendingImage
 * @prop {string?} image_file_name
 * @prop {string?} image_url
 * @prop {string?} image_file
 * 
 * @typedef {Recipe} PendingRecipe
 * @prop {PendingImage[]} images
 * @prop {(Step & PendingImage)[]} steps
 */

Vue.createApp({
    data() {
        return {
            recipes: [],
            tags: [],
            loading_recipe: null,
            confirm_recipe: null,
            recipe: null,
            pending_recipe: null,
            errors: [],
            search: '',
            sort_by: localStorage.getItem('sort_by') ?? 'name', // name, time_created, time_changed
            sort_order: localStorage.getItem('sort_order') ?? 'desc', // asc, desc
            group_by_tag: localStorage.getItem('group_by_tag') === 'true',
            selected_tag: null,
        }
    },
    methods: {
        // Helpers

        /**
         * @param {number} seconds Unix time
         * @returns {string} the time formatted as a human-readable string
         */
        format_time(seconds) {
            return new Date(seconds * 1000).toLocaleString('nn', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        },
        /**
         * Trim empty lines, as well as whitespace from the start and end of each line.
         * 
         * @param {string} text text to trim
         * @returns {string} trimmed text
         */
        trim(text) {
            return text
                .split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0)
                .join('\n');
        },

        // State changers

        /**
         * Returns `recipes` sorted according to the settings.
         * 
         * @returns {({ tag: string }|{ id: number, name: string })[]}
         */
        recipes_sorted() {
            const search_lowercase = this.search.toLowerCase();
            let recipes = this.recipes.filter(recipe => recipe.name.toLowerCase().includes(search_lowercase));

            if (this.selected_tag) {
                recipes = recipes.filter(recipe => recipe.tags.includes(this.selected_tag));
            }

            if (this.sort_by === 'name') {
                // Recipes is already sorted by name in 'update_recipes'
            } else if (this.sort_by === 'time_created') {
                recipes.sort((a, b) => b.time_created - a.time_created)
            } else if (this.sort_by === 'time_changed') {
                recipes.sort((a, b) => b.time_changed - a.time_changed)
            }
            if (this.sort_order === 'asc') {
                recipes.reverse();
            }

            if (this.group_by_tag) {
                const tag_groups = [];
                for (const recipe of recipes) {
                    for (const tag of recipe.tags.length > 0 ? recipe.tags : ['Utan etikett']) {
                        let group = tag_groups.find(group => group.tag === tag);
                        if (!group) {
                            group = { tag, recipes: [] };
                            tag_groups.push(group);
                        }
                        group.recipes.push(recipe);
                    }
                }
                recipes = tag_groups.flatMap(group => [{ tag: group.tag }, ...group.recipes]);
            }

            return recipes;
        },

        /** @param {Recipe} recipe the recipe to base the tab title on */
        update_title(recipe) {
            if (recipe) {
                document.title = `${recipe.name} | ${TAB_TITLE_NAME}`;
            } else {
                document.title = TAB_TITLE_NAME;
            }
        },
        /** Update the list of recipes owned by the user. */
        async update_recipes() {
            try {
                const recipes_response = await fetch('/api/recipes');
                /** @type {{ id: number, name: string }[]} */
                const recipes = await recipes_response.json();
                recipes.sort(({ name: a }, { name: b }) => a.localeCompare(b, 'nn'));
                this.recipes = recipes;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta liste over oppskriftar', error: e });
                throw new Error(`Could not get list of recipe`, { cause: e });
            }
        },
        /** Update the list of tags previously used by the user. */
        async update_tags() {
            try {
                const response = await fetch('/api/tags');
                /** @type {string[]} */
                const tags = await response.json();
                this.tags = tags;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta liste over etikettar', error: e });
                throw new Error(`Could not get list of tags`, { cause: e });
            }
        },

        /**
         * Ask the user to confirm something.
         * 
         * @param {string} question what to confirm
         * @param {() => Promise<void>} action what to run if they answear yes
         */
        open_confirm_dialog(question, action) {
            this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            this.confirm_recipe = { question, action: async () => {
                await action();
                this.confirm_recipe = null;
            } };
        },

        /** @param {() => Promise<void>} run function to run while showing the loading spinner */
        async while_loading(run) {
            if (this.loading_recipe !== null) { return }
            this.loading_recipe = false;
            setTimeout(() => { if (this.loading_recipe === false) {
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
                this.loading_recipe = true;
            } }, LOADING_SPINNER_DELAY);
            try {
                await run();
            } catch (e) {
                console.error(e);
            } finally {
                this.loading_recipe = null;
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            }
        },
        /**
         * Set `pending_recipe` to a modified copy of `recipe`.
         * 
         * @param {Recipe} recipe
         */
        set_pending_recipe(recipe) {
            this.pending_recipe = JSON.parse(JSON.stringify(recipe));
            this.pending_recipe.images = recipe.image_file_names.map(image_file_name => {
                return { image_file_name }
            });
        },
        /** Set `pending_recipe` to `null`; cleans up all object URLs. */
        remove_pending_recipe() {
            if (this.pending_recipe === null) { return; }
            this.pending_recipe.images
                .filter(step => step.image_url)
                .forEach(step => URL.revokeObjectURL(step.image_url));
            this.pending_recipe.steps
                .filter(step => step.image_url)
                .forEach(step => URL.revokeObjectURL(step.image_url));
            this.pending_recipe = null;
        },
        /** Check if the content of `pending_recipe` has changed from `recipe`. */
        has_pending_recipe_changed() {
            const recipe = this.recipe;
            const pending_recipe = this.pending_recipe;

            // Name, note and tags
            if (recipe.name !== pending_recipe.name) { console.log('name'); return true; }
            if ((recipe.note ?? '') !== pending_recipe.note) { console.log('note'); return true; }
            if (new Set(recipe.tags).symmetricDifference(new Set(pending_recipe.tags)).size) {
                console.log('tags'); return true;
            }

            // Image file names
            if (pending_recipe.images.some(image => image.image_file)) { console.log('image in images'); return true; }
            const pending_image_file_names = pending_recipe.images.map(image => image.image_file_name);
            if (JSON.stringify(recipe.image_file_names) !== JSON.stringify(pending_image_file_names)) {
                console.log('images'); return true;
            }

            // Ingredient groups
            if (recipe.ingredient_groups.length !== pending_recipe.ingredient_groups.length) { console.log('ingredients length'); return true; }
            for (let i = 0; i < recipe.ingredient_groups.length; i++) {
                if (recipe.ingredient_groups[i].group_name !== pending_recipe.ingredient_groups[i].group_name) {
                    console.log('group name'); return true;
                }
                if (recipe.ingredient_groups[i].ingredients !== pending_recipe.ingredient_groups[i].ingredients) {
                    console.log('group ingredients'); return true;
                }
            }

            // Steps
            if (recipe.steps.length !== pending_recipe.steps.length) { console.log('steps length'); return true; }
            for (let i = 0; i < recipe.steps.length; i++) {
                if (pending_recipe.steps[i].image_file) { console.log('image in steps'); return true; }
                if (recipe.steps[i].text !== pending_recipe.steps[i].text) { console.log('step text'); return true; }
                if ((recipe.steps[i].tip ?? '') !== (pending_recipe.steps[i].tip ?? '')) { console.log('step tip'); return true; }
                if (recipe.steps[i].image_file_name !== pending_recipe.steps[i].image_file_name) { console.log('step image'); return true; }
            }

            return false;
        },
        /** @param {number?} recipe_id the ID of the recipe to select */
        async select_recipe(recipe_id) {
            if (recipe_id === null) {
                this.recipe = null;
                this.remove_pending_recipe();
                return;
            }
            try {
                const recipe_response = await fetch('/api/recipe/' + recipe_id);
                const recipe = await recipe_response.json();
                this.recipe = recipe;
                this.remove_pending_recipe();
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta oppskrift', error: e });
                throw new Error(`Could not get recipe (ID: ${recipe_id})`, { cause: e });
            }
        },
        /**
         * Save the pending recipe to the server.
         * 
         * @returns {number} the ID of the uploaded recipe
         */
        async upload_pending_recipe() {
            try {
                const form_data = new FormData();
                const recipe = JSON.parse(JSON.stringify(this.pending_recipe));
                delete recipe.images;
                if (recipe.note === '') { recipe.note = null; }
                recipe.ingredient_groups
                    .filter(group => group.group_name === '')
                    .forEach(group => group.group_name = null);
                recipe.image_file_names = Object.entries(this.pending_recipe.images).map(([i, image]) => {
                    if (!image.image_file) { return image.image_file_name }
                    let image_id = `i${i}`;
                    form_data.set(`newimage_${image_id}`, image.image_file);
                    return image_id;
                });
                recipe.steps = Object.entries(this.pending_recipe.steps).map(([i, step]) => {
                    step = { ...step };
                    if (step.image_file) {
                        let image_id = `s${i}`;
                        form_data.set(`newimage_${image_id}`, step.image_file);
                        step.image_file_name = image_id;
                    }
                    delete step.image_url;
                    delete step.image_file;
                    return step;
                });
                form_data.set('recipe', JSON.stringify(recipe));

                const recipe_response = await fetch('/api/recipe/' + (this.pending_recipe.id ?? 'new'), {
                    method: 'POST',
                    body: form_data,
                });
                if (!recipe_response.ok) {
                    throw new Error(`HTTP response is not OK`);
                }
                return this.pending_recipe.id ?? Number(await recipe_response.text());
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje lagra oppskrift', error: e });
                throw new Error(`Could not update recipe (ID: ${this.pending_recipe.id})`, { cause: e });
            }
        },
        /** @param {number} recipe_id the ID of the recipe to delete from the server */
        async delete_recipe(recipe_id) {
            try {
                const recipe_response = await fetch('/api/recipe/' + recipe_id, { method: 'DELETE' });
                if (!recipe_response.ok) {
                    throw new Error(`HTTP response is not OK`);
                }
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje sletta oppskrift', error: e });
                throw new Error(`Could not delete recipe (ID: ${recipe_id})`, { cause: e });
            }
        },

        // Listeners

        /**
         * @param {object} object
         * @param {File?} file
         */
        set_image_file(object, file) {
            if (object.image_url) {
                URL.revokeObjectURL(object.image_url);
            }
            if (file) {
                object.image_file_name = file.name;
                object.image_url = URL.createObjectURL(file);
                object.image_file = file;
            } else {
                object.image_file_name = null;
                delete object.image_url;
                delete object.image_file;
            }
        },

        /**
         * Update the selected recipe, along with the tab title and history.
         * 
         * @param {number} recipe_id the ID of the recipe to open
         * @see select_recipe
         */
        async recipe_open(recipe_id) {
            if (this.pending_recipe && this.has_pending_recipe_changed()) {
                this.open_confirm_dialog('Vil du lukka utan å lagra?', async () => {
                    this.remove_pending_recipe();
                    await this.recipe_open(recipe_id);
                });
                return
            }

            await this.while_loading(async () => {
                const old_recipe = this.recipe;
                await this.select_recipe(recipe_id);
                // Push new history state with old tab title, to have the correct name in the log.
                this.update_title(old_recipe);
                window.history.pushState({ recipe_id }, '', `?recipe=${recipe_id}`);
                this.update_title(this.recipe);
            });
        },
        /** Start editing the selected recipe. */
        recipe_edit_open() {
            this.set_pending_recipe(this.recipe);
        },
        /** Stop editing the selected recipe, discarding the changes. */
        recipe_edit_close() {
            if (!this.has_pending_recipe_changed()) {
                this.remove_pending_recipe();
                return;
            }

            this.open_confirm_dialog('Vil du lukka utan å lagra?', async () => {
                this.remove_pending_recipe();
            });
        },
        /** Stop editing the selected recipe, saving the changes. */
        async recipe_edit_save() {
            await this.while_loading(async () => {
                const recipe_id = await this.upload_pending_recipe();
                await this.update_recipes();
                await this.select_recipe(recipe_id);
                await this.update_tags();
            });
        },
        /** Delete the selected recipe. */
        async recipe_delete() {
            this.open_confirm_dialog(`Vil du sletta «${this.recipe.name}»?`, async () => {
                await this.while_loading(async () => {
                    await this.delete_recipe(this.recipe.id);
                    const old_recipe_index = this.recipes.findIndex(({ id }) => this.recipe.id === id);
                    let new_recipe_id;
                    if (this.recipes.length === 1) {
                        new_recipe_id = null;
                    } else if (old_recipe_index === -1) {
                        new_recipe_id = this.recipes[0].id;
                    } else if (old_recipe_index === this.recipes.length - 1) {
                        new_recipe_id = this.recipes[old_recipe_index - 1].id;
                    } else {
                        new_recipe_id = this.recipes[old_recipe_index + 1].id;
                    }
                    await this.select_recipe(new_recipe_id);
                    await this.update_recipes();
                    await this.update_tags();
                });
            });
        },
        /** Prompt to print the page. */
        recipe_print() {
            window.print();
        },
        /** Start editing a new recipe. */
        async recipe_new() {
            this.set_pending_recipe(NEW_RECIPE_TEMPLATE);
        },
        async popstate_event_listener(e) {
            await this.while_loading(async () => {
                await this.select_recipe(e.state.recipe_id);
            });
        },
        async beforeunload_event_listener(e) {
            if (this.pending_recipe && this.has_pending_recipe_changed()) {
                e.preventDefault();
            }
        },
    },
    watch: {
        recipe(value) { this.update_title(value); },
        sort_by(value)      { localStorage.setItem('sort_by',      value); },
        sort_order(value)   { localStorage.setItem('sort_order',   value); },
        group_by_tag(value) { localStorage.setItem('group_by_tag', value); },
    },
    async created() {
        await this.update_recipes();
        await this.update_tags();

        const params = new URLSearchParams(window.location.search);
        if (params.has('recipe')) {
            await this.while_loading(async () => {
                await this.select_recipe(Number(params.get('recipe')));
            });
        }

        window.addEventListener('popstate', this.popstate_event_listener);
        window.addEventListener('beforeunload', this.beforeunload_event_listener);
    },
    destroyed() {
        window.removeEventListener('popstate', this.popstate_event_listener);
        window.removeEventListener('beforeunload', this.beforeunload_event_listener);
    },
})
.directive('dialog-show', (el, { value, oldValue }) => {
    if (value && !oldValue) {
        el.show();
    } else if (!value && oldValue) {
        el.close();
    }
})
.mount('#app');
