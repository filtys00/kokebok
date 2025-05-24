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
        /** @param {number?} recipe_id the ID of the recipe to select */
        async select_recipe(recipe_id) {
            if (recipe_id === null) {
                this.recipe = null;
                this.pending_recipe = null;
                return;
            }
            try {
                const recipe_response = await fetch('/api/recipe/' + recipe_id);
                const recipe = await recipe_response.json();
                this.recipe = recipe;
                this.pending_recipe = null;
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
                if (this.pending_recipe.note === '') { this.pending_recipe.note = null; }
                for (const group of this.pending_recipe.ingredient_groups) {
                    if (group.group_name === '') { group.group_name = null }
                }
                form_data.set('recipe', JSON.stringify(this.pending_recipe));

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
         * Update the selected recipe, along with the tab title and history.
         * 
         * @param {number} recipe_id the ID of the recipe to open
         * @see select_recipe
         */
        async recipe_open(recipe_id) {
            await this.while_loading(async () => {
                const old_recipe = this.recipe;
                await this.select_recipe(recipe_id);
                // Push new history state with old tab title, to have the correct name in the log.
                this.update_title(old_recipe);
                window.history.pushState({ recipe_id }, '', `?recipe=${recipe_id}`);
                this.update_title(this.recipe);
            });
        },
        /**
         * Start editing the selected recipe.
         * 
         * @param {Recipe} recipe recipe to clone and edit
         */
        recipe_edit_open() {
            this.pending_recipe = JSON.parse(JSON.stringify(this.recipe));
        },
        /** Stop editing the selected recipe, discarding the changes. */
        recipe_edit_close() {
            // Skip confirmation if recipe has not changed. May have false negatives.
            if (JSON.stringify(this.recipe) === JSON.stringify(this.pending_recipe)) {
                this.pending_recipe = null;
                return;
            }

            this.open_confirm_dialog('Vil du lukka utan å lagra?', async () => {
                this.pending_recipe = null;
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
        /** Start editing a new recipe. */
        async recipe_new() {
            this.pending_recipe = structuredClone(NEW_RECIPE_TEMPLATE);
        },
        async popstate_event_listener(e) {
            await this.while_loading(async () => {
                await this.select_recipe(e.state.recipe_id);
            });
        },
    },
    watch: {
        recipe(value) { this.update_title(value); }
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
    },
    destroyed() {
        window.removeEventListener('popstate', this.popstate_event_listener);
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
