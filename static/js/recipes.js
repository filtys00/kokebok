import * as Vue from 'https://unpkg.com/vue@3.5.13/dist/vue.esm-browser.js';

/** How many milliseconds to wait before showing the loading spinner. */
const LOADING_SPINNER_DELAY = 200;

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
            loading_recipe: null,
            recipe: null,
            recipe_edit: null,
            errors: [],
        }
    },
    methods: {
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
        /** Update the list of recipes owned by the user. */
        async update_recipes() {
            try {
                const recipes_response = await fetch('/api/recipes');
                /** @type {{ id: number, name: string }[]} */
                const recipes = await recipes_response.json();
                recipes.sort(({ name: a }, { name: b }) => a.localeCompare(b, 'nn'));
                this.recipes = recipes;
            } catch (e) {
                this.errors.push({
                    message: 'Klarte ikkje henta liste over oppskriftar',
                    error: e,
                });
                throw e;
            }
        },
        /**
         * Update the selected recipe.
         *
         * @param {number} recipe_id the ID of the recipe to select
         * @returns {Promise<boolean>} if the update were successful
         */
        async select_recipe(recipe_id) {
            if (this.loading_recipe === null) {
                this.loading_recipe = false;
            } else {
                return false;
            }
            setTimeout(() => { if (this.loading_recipe === false) {
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
                this.loading_recipe = true;
            } }, LOADING_SPINNER_DELAY);
            try {
                const recipe_response = await fetch('/api/recipe/' + recipe_id);
                const recipe = await recipe_response.json();
                this.recipe = recipe;
                this.recipe_edit = null;
                return true;
            } catch (e) {
                console.error(`Could not get recipe (ID: ${recipe_id}):`, e);
                this.errors.push({
                    message: 'Klarte ikkje henta oppskrift',
                    error: e,
                });
                return false;
            } finally {
                this.loading_recipe = null;
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            }
        },
        /**
         * Update the selected recipe, along with the tab title and history.
         * @param {number} recipe_id the ID of the recipe to select
         * @see select_recipe
         */
        async select_new_recipe(recipe_id) {
            if (await this.select_recipe(recipe_id)) {
                // Push new history state before changing window title
                window.history.pushState({ recipe_id }, '', `?recipe=${recipe_id}`);
                document.title = `${this.recipe.name} | Kokebok`;
            }
        },
        /**
         * Start editing the selected recipe.
         * 
         * @param {Recipe} recipe recipe to clone and edit
         */
        edit_recipe(recipe) {
            this.recipe_edit = JSON.parse(JSON.stringify(recipe));
        },
        /** Stop editing the selected recipe, discarding the changes. */
        close_edit_recipe() {
            this.recipe_edit = null;
        },
        /** Stop editing the selected recipe, saving the changes. */
        async save_edit_recipe() {
            this.loading_recipe = false;
            setTimeout(() => { if (this.loading_recipe === false) {
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
                this.loading_recipe = true;
            } }, LOADING_SPINNER_DELAY);
            try {
                if (this.recipe_edit.note === '') { this.recipe_edit.note = null; }
                for (const group of this.recipe_edit.ingredient_groups) {
                    if (group.group_name === '') { group.group_name = null }
                }
                const recipe_response = await fetch('/api/recipe/' + this.recipe_edit.id, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(this.recipe_edit),
                });
                if (!recipe_response.ok) {
                    throw new Error(`HTTP response is not OK`);
                }
            } catch (e) {
                console.error(`Could not update recipe (ID: ${this.recipe_edit.id}):`, e);
                this.errors.push({
                    message: 'Klarte ikkje lagra oppskrift',
                    error: e,
                });
                return;
            } finally {
                this.loading_recipe = null;
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            }
            await this.update_recipes();
            await this.select_recipe(this.recipe.id);
        },
        async popstate_event_listener(e) {
            if (await this.select_recipe(e.state.recipe_id)) {
                document.title = this.recipe ? `${this.recipe.name} | Kokebok` : 'Kokebok';
            }
        },
    },
    async created() {
        await this.update_recipes();

        const params = new URLSearchParams(window.location.search);
        if (params.has('recipe')) {
            await this.select_recipe(Number(params.get('recipe')));
            document.title = this.recipe ? `${this.recipe.name} | Kokebok` : 'Kokebok';
        }

        window.addEventListener('popstate', this.popstate_event_listener);
    },
    destroyed() {
        window.removeEventListener('popstate', this.popstate_event_listener);
    },
})
.mount('#app');
