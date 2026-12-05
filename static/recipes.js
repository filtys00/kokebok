import * as Vue from '/static/vue@3.5.13.esm-browser.js';
import * as importer from '/static/importer.js'

/** How many milliseconds to wait before showing the loading spinner. */
const LOADING_SPINNER_DELAY = 200;

/** Timeout for `fetch` calls in milliseconds . */
const FETCH_TIMEOUT = 4000;

/** The name of the website, to be used in the tab title. */
const TAB_TITLE_NAME = 'Kokebok';

const NEW_RECIPE_TEMPLATE = {
    name: '',
    note: null,
    tags: [],
    image_file_names: [],
    ingredient_groups: [{ group_name: null, ingredients: '' }],
    steps: [{ text: '', title: null, tip: null, image_file_name: null }],
}

/**
 * @typedef IngredientGroup
 * @prop {string?} group_name
 * @prop {string} ingredients
 * 
 * @typedef Step
 * @prop {string} text
 * @prop {string?} title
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
 * @typedef RecipeSummary
 * @prop {number} id
 * @prop {string} name
 * @prop {string[]} tags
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
 * @prop {(IngredientGroup & { id: number, new?: boolean })[]} ingredient_groups
 * @prop {(Step & { id: number, new?: boolean, new_title?: boolean, new_tip?: boolean })[]} steps
 * @prop {boolean} [new]
 */

Vue.createApp({
    data() {
        return {
            /** List of all users.
             * @type {{ name: string, id: number }[]} */
            users: [],
            /** List of all recipes owned by the logged in user.
             * @type {RecipeSummary[]} */
            recipes: [],
            /** List of all tags used by logged in user.
             * @type {string[]} */
            tags: [],

            /** Selected recipe.
             * @type {Recipe} */
            recipe: null,
            /** Recipe that is pending to be uploaded to the server.
             * @type {PendingRecipe} */
            pending_recipe: null,
            /** The tag the selected recipe is under if `group_by_tag` is true.
             * @type {string?} */
            selected_recipe_tag: null,

            /** Search string for the recipe list.
             * @type {string} */
            search: '',
            /** What value to sort recipes in the recipe list by.
             * @type {'name'|'time_created'|'time_changed'} */
            sort_by: localStorage.getItem('sort_by') ?? 'name',
            /** What direction to sort the recipe list in.
             * @type {'asc'|'desc'} */
            sort_order: localStorage.getItem('sort_order') ?? 'desc',
            /** Weather to group recipes in the recipe list by tags.
             * @type {boolean} */
            group_by_tag: localStorage.getItem('group_by_tag') === 'true',
            /** Only show recipes in the recipe list that is tagged with a certain tag.
             * @type {string?} */
            selected_tag: localStorage.getItem('selected_tag'),
            /** Show recipes from this user instead of the logged in user.
             * @type {{ name: string, id: number }?} */
            selected_cookbook: null,

            /** Constant for weather the browser supports the
             *  [Screen Wake Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API).
             * @type {boolean} */
            supports_wake_lock: !!navigator.wakeLock,
            /** Wake Lock to keep the screen awake.  
             *  Is set to `'released'` when the browser releases the wake lock.
             * @type {WakeLockSentinel|'released'|null} */
            wake_lock: null,

            /** Weather the loading spinner is visible.
             * @type {'hidden'|'pending'|'visible'} */
            loading: 'hidden',
            /** Confirmation request for the user.
             * @type {{ question: string, yes_action: () => Promise<void>, no_action: () => Promise<void> }?} */
            confirm: null,
            /** List of error messages.
             * @type {{ message: string, error?: Error }[]} */
            errors: [],
        }
    },
    methods: {
        // Dialog helpers

        /** Run `run` while showing a loading spinner.
         * @param {() => Promise<void>} run */
        async while_loading(run) {
            if (this.loading !== 'hidden') { return; }
            this.loading = 'pending';
            setTimeout(() => { if (this.loading === 'pending') {
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
                this.loading = 'visible';
            } }, LOADING_SPINNER_DELAY);
            try {
                await run();
            } catch (e) {
                console.error(e);
            } finally {
                this.loading = 'hidden';
                this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            }
        },

        /** Ask the user to confirm something.
         * @param {string} question what to confirm
         * @param {() => Promise<void>} yes_action function to run if they answer 'yes'
         * @param {() => Promise<void>} [no_action] function to run if they answer 'no' */
        open_confirm_dialog(question, yes_action, no_action) {
            this.$refs.card.scroll({ top: 0, behavior: 'instant' });
            this.confirm = { question,
                yes_action: async () => {
                    await yes_action();
                    this.confirm = null;
                },
                no_action: async () => {
                    if (no_action) { await no_action(); }
                    this.confirm = null;
                },
            };
        },

        /** Run `action`, ensuring that pending recipe and confirm are cleared.
         * @param {() => Promise<void>} action function to run
         * @param {() => Promise<void>} [or_else] function to run if running `action` is cancelled */
        async ensure_dialogs_are_closed(action, or_else) {
            hide_recipes();
            if (this.pending_recipe && this.has_pending_recipe_changed()) {
                this.open_confirm_dialog(
                    'Vil du lukka utan å lagra?',
                    async () => {
                        this.remove_pending_recipe();
                        await action();
                    },
                    or_else,
                );
                return;
            }
            this.remove_pending_recipe();
            await action();
        },

        // Update values
        
        /** Update the window title based on `recipe`.
         * @param {Recipe?} recipe */
        update_title(recipe) {
            if (recipe) {
                document.title = `${recipe.name} | ${TAB_TITLE_NAME}`;
            } else {
                document.title = TAB_TITLE_NAME;
            }
        },

        /** Update the list of recipes owned by the selected user. */
        async update_recipes() {
            try {
                const url = this.selected_cookbook
                    ? `/api/recipes?user_id=${this.selected_cookbook.id}`
                    : '/api/recipes';
                const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
                /** @type {{ id: number, name: string }[]} */
                const recipes = await response.json();
                recipes.sort(({ name: a }, { name: b }) => a.localeCompare(b, 'nn'));
                this.recipes = recipes;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta liste over oppskriftar', error: e });
                throw new Error(`Could not get list of recipe`, { cause: e });
            }
        },

        /** Update the list of tags used by the selected in user. */
        async update_tags() {
            try {
                const url = this.selected_cookbook
                    ? `/api/tags?user_id=${this.selected_cookbook.id}`
                    : '/api/tags';
                const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
                /** @type {string[]} */
                const tags = await response.json();
                this.tags = tags;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta liste over etikettar', error: e });
                throw new Error(`Could not get list of tags`, { cause: e });
            }
        },

        /** Update the list of users. */
        async update_users() {
            try {
                const response = await fetch('/api/users', { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
                /** @type {{ name: string, id: number }[]} */
                const users = await response.json();
                this.users = users;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta liste over brukarar', error: e });
                throw new Error(`Could not get list of users`, { cause: e });
            }
        },

        /** Update the selected recipe to the one with `recipe_id`.
         * @param {number?} recipe_id */
        async update_recipe(recipe_id) {
            if (recipe_id === null) { this.recipe = null; return; }
            try {
                const response = await fetch(`/api/recipe/${recipe_id}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
                const recipe = await response.json();
                this.recipe = recipe;
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje henta oppskrift', error: e });
                throw new Error(`Could not get recipe (ID: ${recipe_id})`, { cause: e });
            }
        },

        // Pending recipe

        /** Returns a random number to be used as a temporary unique ID for the Vue ':key' attribute. */
        create_id() { return Math.floor(Math.random() * 1_000_000_000) },

        /** Set the pending recipe to a modified copy of `recipe`.
         * @param {Recipe} recipe */
        set_pending_recipe(recipe) {
            this.pending_recipe = JSON.parse(JSON.stringify(recipe));
            this.pending_recipe.images = recipe.image_file_names.map(image_file_name => {
                return { image_file_name }
            });
            this.pending_recipe.ingredient_groups.forEach(group => {
                group.id = this.create_id();
            });
            this.pending_recipe.steps.forEach(step => {
                step.id = this.create_id();
            });
        },

        /** Clear the pending recipe. */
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

        /** Save the pending recipe to the server.
         * @returns {Promise<number>} the ID of the saved recipe */
        async upload_pending_recipe() {
            try {
                const form_data = new FormData();
                const recipe = JSON.parse(JSON.stringify(this.pending_recipe));
                delete recipe.images;
                delete recipe.new;
                if (recipe.note === '') { recipe.note = null; }
                recipe.ingredient_groups
                    .filter(group => group.group_name === '')
                    .forEach(group => group.group_name = null);
                recipe.ingredient_groups.forEach(group => {
                    delete group.id;
                    delete group.new;
                });
                recipe.steps.forEach(step => {
                    delete step.id;
                    delete step.new;
                    delete step.new_title;
                    delete step.new_tip;
                });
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
                    signal: AbortSignal.timeout(FETCH_TIMEOUT),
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

        /** Check if the content of the pending recipe and the selected recipe differ.
         * @returns {boolean} */
        has_pending_recipe_changed() {
            const recipe = this.pending_recipe.id ? this.recipe : NEW_RECIPE_TEMPLATE;
            const pending_recipe = this.pending_recipe;

            // Name, note and tags
            if (recipe.name !== pending_recipe.name) {
                console.debug('Name has changed');
                return true;
            }
            if ((recipe.note ?? '') !== (pending_recipe.note ?? '')) {
                console.debug('Note has changed');
                return true;
            }
            if (new Set(recipe.tags).symmetricDifference(new Set(pending_recipe.tags)).size) {
                console.debug('Tags has changed');
                return true;
            }

            // Image file names
            if (pending_recipe.images.some(image => image.image_file)) {
                console.debug('An image file has been added');
                return true;
            }
            const pending_image_file_names = pending_recipe.images.map(image => image.image_file_name);
            if (JSON.stringify(recipe.image_file_names) !== JSON.stringify(pending_image_file_names)) {
                console.debug('Images has changed');
                return true;
            }

            // Ingredient groups
            if (recipe.ingredient_groups.length !== pending_recipe.ingredient_groups.length) {
                console.debug('Amount of ingredient groups has changed');
                return true;
            }
            for (let i = 0; i < recipe.ingredient_groups.length; i++) {
                if (recipe.ingredient_groups[i].group_name !== pending_recipe.ingredient_groups[i].group_name) {
                    console.debug(`Group name of ingredient group nr. ${i + 1} has changed`);
                    return true;
                }
                if (recipe.ingredient_groups[i].ingredients !== pending_recipe.ingredient_groups[i].ingredients) {
                    console.debug(`Ingredients of ingredient group nr. ${i + 1} has changed`);
                }
            }

            // Steps
            if (recipe.steps.length !== pending_recipe.steps.length) {
                console.debug('Amount of steps has changed');
                return true;
            }
            for (let i = 0; i < recipe.steps.length; i++) {
                if (pending_recipe.steps[i].image_file) {
                    console.debug(`An image file has been added to step nr. ${i + 1}`);
                    return true;
                }
                if (recipe.steps[i].text !== pending_recipe.steps[i].text) {
                    console.debug(`Text of step nr. ${i + 1} has changed`);
                    return true;
                }
                if ((recipe.steps[i].title ?? '') !== (pending_recipe.steps[i].title ?? '')) {
                    console.debug(`Title of step nr. ${i + 1} has changed`);
                    return true;
                }
                if ((recipe.steps[i].tip ?? '') !== (pending_recipe.steps[i].tip ?? '')) {
                    console.debug(`Tip of step nr. ${i + 1} has changed`);
                    return true;
                }
                if (recipe.steps[i].image_file_name !== pending_recipe.steps[i].image_file_name) {
                    console.debug(`Image of step nr. ${i + 1} has changed`);
                    return true;
                }
            }

            return false;
        },

        // Other

        /** Get a list of recipes filtered according to the settings.  
         * The tag of recipes when `group_by_tag` is `true` may be random.
         * @returns {({ tag: string }|{ id: number, name: string, tag: string? })[]} */
        filtered_recipes() {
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
                /** @type {{ tag: string?, recipes: Recipe[] }[]} */
                const tag_groups = [];
                for (const recipe of recipes) {
                    for (const tag of recipe.tags.length ? recipe.tags : [null]) {
                        let group = tag_groups.find(group => group.tag === tag);
                        if (!group) {
                            group = { tag, recipes: [] };
                            tag_groups.push(group);
                        }
                        group.recipes.push(recipe);
                    }
                }
                recipes = tag_groups.flatMap(group => {
                    const recipes = group.recipes.map(recipe => {
                        return { ...recipe, tag: group.tag };
                    });
                    return [{ tag: group.tag ?? 'Utan etikett' }, ...recipes];
                });
            } else {
                recipes = recipes.map(recipe => {
                    return { ...recipe, tag: recipe.tags.length ? recipe.tags[0] : null };
                });
            }

            return recipes;
        },

        /** Ensure that `selected_recipe_tag` is a a tag that `recipe` has. */
        update_selected_recipe_tag() {
            if (this.recipe.tags.includes(this.selected_recipe_tag)) { return; }
            const tag = this.filtered_recipes()
                .find(item => this.recipe.tags.includes(item.tag))
                ?.tag ?? null;
            this.selected_recipe_tag = tag;
        },

        /** Delete the recipe on the server with `recipe_id`.
         * @param {number} recipe_id */
        async delete_recipe(recipe_id) {
            try {
                const recipe_response = await fetch('/api/recipe/' + recipe_id, {
                    signal: AbortSignal.timeout(FETCH_TIMEOUT),
                    method: 'DELETE',
                });
                if (!recipe_response.ok) {
                    throw new Error(`HTTP response is not OK`);
                }
            } catch (e) {
                this.errors.push({ message: 'Klarte ikkje sletta oppskrift', error: e });
                throw new Error(`Could not delete recipe (ID: ${recipe_id})`, { cause: e });
            }
        },

        // Helpers

        /** Format `seconds` to a be human-readable.
         * @param {number} seconds Unix time
         * @returns {string} */
        format_time(seconds) {
            return new Date(seconds * 1000).toLocaleString('nn', {
                timeZone: 'Europe/Oslo',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        },

        /** Transform `text` into safe HTML with URLs placed into {@link HTMLAnchorElement anchor elements}.
         * @param {string} text
         * @returns {string} */
        format_as_html_with_links(text) {
            const url_regex = /https?:\/\/[\p{Letter}0-9-]+(\.[\p{Letter}0-9-]+)+(\/(\S*[^\s\p{Terminal_Punctuation}])?)?/gu;
            const html = new Option(text).innerHTML;
            return html.replaceAll(url_regex, '<a href="$&" target="_blank">$&</a>');
        },

        /** Trim empty lines, as well as whitespace from the start and end of each line.
         *  Returns `null` if `text` is `null`.
         * @param {string|null} text
         * @returns {string|null} */
        trim_lines(text) {
            if (text === null) { return null; }
            return text
                .split('\n')
                .map(line => line.trim())
                .join('\n')
                .trim();
        },

        // Actions

        /** Open `recipe_id`.
         * @param {number} recipe_id
         * @param {string?} tag tag that the recipe was opened under */
        async recipe_open(recipe_id, tag) {
            await this.ensure_dialogs_are_closed(async () => {
                await this.while_loading(async () => {
                    // Push history before the tab title changes, so the history entry has the correct title.
                    window.history.pushState(null, '', `?recipe=${recipe_id}`);
                    await this.update_recipe(recipe_id);
                    this.selected_recipe_tag = tag;
                });
            });
        },

        /** Show the recipes of another user.
         * @param {number?} user_id */
        async select_cookbook(user_id) {
            if ((this.selected_cookbook?.id ?? null) === user_id) { return; }
            
            this.selected_cookbook = user_id === null ? null : this.users.find(user => user.id === user_id);
            this.selected_tag = null;
            await this.while_loading(async () => {
                await this.update_tags();
                await this.update_recipes();
                await this.update_recipe(this.filtered_recipes().find(r => 'id' in r)?.id ?? null);
            });
        },

        /** Start editing a new recipe. */
        async recipe_new() {
            await this.ensure_dialogs_are_closed(async () => {
                this.set_pending_recipe({ ...NEW_RECIPE_TEMPLATE, new: true });
            });
        },

        /** Import a recipe from another website. */
        async recipe_import() {
            await this.ensure_dialogs_are_closed(async () => {
                let supported_websites;
                try {
                    supported_websites = await importer.supported_websites();
                } catch (e) {
                    console.error(e);
                    this.errors.push({ message: 'Klarte ikkje å henta lista over støtta nettstadar', error: e });
                    return;
                }
                const url_text = window.prompt('Lim inn lenka til ei oppskrift frå ein av desse nettstadane:\n' + supported_websites.join('  '));
                if (!url_text) { return; }

                let url;
                try {
                    url = new URL(url_text);
                } catch (e) {
                    console.error(e);
                    this.errors.push({
                        message: 'Kan ikkje henta oppskrifta: lenka er ugyldig',
                        error: e,
                    });
                    return;
                }
                let fetched_recipe;
                try {
                    await this.while_loading(async () => {
                        fetched_recipe = await importer.fetch_recipe(url);
                    })
                } catch (e) {
                    console.error(e);
                    this.errors.push({ message: 'Klarte ikkje å henta oppskrifta', error: e });
                    return;
                }
                if (fetched_recipe === null) {
                    this.errors.push({ message: 'Kan ikkje henta oppskrifta: sida er ikkje støtta' });
                    return;
                }

                const pending_recipe = {
                    name: fetched_recipe.name ?? '',
                    note: fetched_recipe.note ?? '',
                    tags: fetched_recipe.tags,
                    image_file_names: [],
                    images: fetched_recipe.images.map(file => {
                        const image = {};
                        this.set_image_file(image, file);
                        return image;
                    }),
                    ingredient_groups: fetched_recipe.ingredient_groups.map(group => {
                        return { ...group, id: this.create_id() };
                    }),
                    steps: await Promise.all(fetched_recipe.steps.map(async step => {
                        step.id = this.create_id();
                        step.image_file_name = null;
                        if (step.image) { this.set_image_file(step, step.image); delete step.image; }
                        return step;
                    })),
                };
                if (pending_recipe.ingredient_groups.length === 0) {
                    pending_recipe.ingredient_groups = [{ group_name: '', ingredients: '' }];
                }
                if (pending_recipe.steps.length === 0) {
                    pending_recipe.steps = [{ text: '', title: null, tip: null, image_file_name: null }];
                }

                if (pending_recipe.note) { pending_recipe.note += '\n\n'; } else { pending_recipe.note = ''; }
                pending_recipe.note += 'Henta frå ' + url_text;

                this.pending_recipe = pending_recipe;
            });
        },

        /** Toggle weather the step is done, as long as no text is selected.
         * @param {Step} step */
        step_toggle_done(step) {
            if (document.getSelection().toString()) { return; }
            step.done = !step.done;

            // Mark steps with title as 'all_done', when all under title is done
            let title_step = null;
            for (const s of this.recipe.steps) {
                if (s.title) {
                    title_step = s;
                    title_step.all_done = true;
                }
                if (!s.done && title_step) {
                    title_step.all_done = false;
                }
            }
        },

        /** Toggle weather to keep the screen awake, using a
         *  [Screen Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API). */
        async toggle_screen_awake() {
            if (this.wake_lock === null || this.wake_lock === 'released') {
                this.wake_lock = await navigator.wakeLock.request();
                this.wake_lock.onrelease = () => { this.wake_lock = 'released'; }
            } else {
                await this.wake_lock.release();
                this.wake_lock = null;
            }
        },

        /** Share recipe. */
        async recipe_share() {
            let title = `Oppskrift på ${this.recipe.name[0].toLowerCase()}${this.recipe.name.slice(1)}`;
            if (this.selected_cookbook) { title += ` av ${this.selected_cookbook.name}`; }

            let text = title + '\n' + '-'.repeat(Math.min(title.length, 16)) + '\n';
            text += '\nLaga den ' + this.format_time(this.recipe.time_created) + '\n'
            if (this.recipe.time_created !== this.recipe.time_changed) {
                text += 'Sist endra den ' + this.format_time(this.recipe.time_changed) + '\n'
            }
            if (this.recipe.note) {
                text += '\nNotat:\n' + this.recipe.note + '\n';
            }
            text += '\nIngrediensar:\n';
            for (const { group_name, ingredients } of this.recipe.ingredient_groups) {
                if (group_name) {
                    text += '\n' + group_name + ':\n';
                }
                text += ingredients + '\n';
            }
            text += '\nFramgangsmåte:';
            let i = 1;
            for (const { text: step, title, tip } of this.recipe.steps) {
                if (i !== 1 || title) {
                    text += '\n';
                }
                if (title) {
                    text += '\n' + title + ':\n';
                }
                text += '\n' + i + '.\n' + step;
                if (tip) {
                    text += '\n\nRåd:\n' + tip;
                }
                i += 1;
            }

            try {
                await navigator.share({ title, text });
            } catch { // 'navigator.share' has limited browser support
                window.open(`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`, '_blank');
            }
        },

        /** Prompt the user to print the selected recipe. */
        recipe_print() {
            window.print();
        },

        /** Delete the selected recipe. */
        async recipe_delete() {
            this.open_confirm_dialog(`Vil du sletta «${this.recipe.name}»?`, async () => {
                await this.while_loading(async () => {
                    await this.delete_recipe(this.recipe.id);
                    const filtered_recipes = this.filtered_recipes().filter(item => 'id' in item);
                    const old_recipe_index = filtered_recipes.findIndex(item => item.id === this.recipe.id);
                    let new_recipe_id;
                    if (filtered_recipes.length === 1) {
                        new_recipe_id = this.recipes[0]?.id ?? null;
                    } else if (old_recipe_index === -1) {
                        new_recipe_id = filtered_recipes[0].id;
                    } else if (old_recipe_index === filtered_recipes.length - 1) {
                        new_recipe_id = filtered_recipes[old_recipe_index - 1].id;
                    } else {
                        new_recipe_id = filtered_recipes[old_recipe_index + 1].id;
                    }
                    await this.update_recipe(new_recipe_id);
                    this.update_selected_recipe_tag();
                    await this.update_recipes();
                    await this.update_tags();
                });
            });
        },

        /** Create a personal copy of the selected recipe. */
        async recipe_duplicate() {
            this.pending_recipe = {
                name: this.recipe.name,
                note: this.recipe.note,
                tags: [...this.recipe.tags],
                image_file_names: [],
                images: await Promise.all(this.recipe.image_file_names.map(async image_file_name => {
                    const response = await fetch(`/api/image/${image_file_name}?user_id=${this.recipe.user_id}`);
                    const image_file = new File([await response.blob()], image_file_name);
                    const image = {};
                    this.set_image_file(image, image_file);
                    return image;
                })),
                ingredient_groups: this.recipe.ingredient_groups.map(group => {
                    return { ...group, id: this.create_id() };
                }),
                steps: await Promise.all(this.recipe.steps.map(async step => {
                    step = { ...step, id: this.create_id() };
                    if (step.image_file_name) {
                        const response = await fetch(`/api/image/${step.image_file_name}?user_id=${this.recipe.user_id}`);
                        const image_file = new File([await response.blob()], step.image_file_name);
                        this.set_image_file(step, image_file);
                    }
                    return step;
                })),
            };

            if (this.pending_recipe.note) { this.pending_recipe.note += '\n\n'; } else { this.pending_recipe.note = ''; }
            this.pending_recipe.note += `Kopiert frå kokeboka til ${this.selected_cookbook.name}.`;
        },

        // Edit actions

        /** Start editing the selected recipe. */
        recipe_edit_open() {
            this.set_pending_recipe(this.recipe);
        },

        /** Stop editing whitout saving the changes. */
        recipe_edit_close() {
            this.ensure_dialogs_are_closed(async () => {});
        },

        /** Stop editing and save the changes. */
        async recipe_edit_save() {
            await this.while_loading(async () => {
                const recipe_id = await this.upload_pending_recipe();
                this.remove_pending_recipe();
                await this.select_cookbook(null);
                await this.update_recipes();
                await this.update_recipe(recipe_id);
                this.update_selected_recipe_tag();
                await this.update_tags();
            });
        },
 
        /** Set image values from `file` on `object`.
         * @param {{ image_file_name: string?, image_url?: string, image_file?: File; }} object
         * @param {File?} file */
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

        /** Prompt for an URL, download it, and push it to the list of images. */
        async add_image_from_url() {
            const url_text = window.prompt('Lim inn lenka til biletet:');
            if (!url_text) { return; }
            let url;
            try {
                url = new URL(url_text);
            } catch (e) {
                console.error(`Invalid URL '${url}'`);
                this.errors.push({ message: 'Kan ikkje lasta ned bilete: ugyldig nettadresse', error: e });
                return;
            }

            const response = await fetch('/api/reverseproxy/' + url, { headers: { 'Accept': 'image/*' } });
            if (response.status >= 400) {
                console.error(`Could not download image from '${url}': HTTP ${response.status}`);
                this.errors.push({
                    message: response.status === 404 ? 'Klarte ikkje lasta ned bilete: fann ikkje biletet'
                                                     : 'Klarte ikkje lasta ned bilete'
                });
                return;
            }
            const blob = await response.blob();
            if (!blob.type.startsWith('image/')) {
                console.error(`Image from '${url}' has MIME type '${blob.type}'`);
                this.errors.push({ message: 'Kan ikkje lasta ned bilete: lenka fører ikkje til eit bilete' });
                return;
            }

            const image = {};
            this.set_image_file(image, blob);
            this.pending_recipe.images.push(image);
        },

        // Listeners

        async keydown_event_listener(e) {
            if (this.pending_recipe === null) { return; }

            if (e.code === 'Escape') {
                this.recipe_edit_close();
            }
            if (e.ctrlKey && e.code === 'Enter' && e.target.type === 'textarea') {
                this.$refs['edit-form'].requestSubmit();
            }
            if (e.ctrlKey && e.code === 'KeyS') {
                e.preventDefault();
                this.$refs['edit-form'].requestSubmit();
            }
            if (e.ctrlKey && e.code === 'KeyB') {
                e.preventDefault();
                const last_step = this.pending_recipe.steps.at(-1);
                if (last_step.text === '') {
                    last_step.id = this.create_id();
                    last_step.new = true;
                } else {
                    this.pending_recipe.steps.push({
                        text: '',
                        title: null,
                        tip: null,
                        image_file_name: null,
                        id: this.create_id(),
                        new: true,
                    });
                }
            }
        },

        async popstate_event_listener(e) {
            let recipe_id = new URLSearchParams(window.location.search).get('recipe');
            if (recipe_id === null) { return; }

            await this.ensure_dialogs_are_closed(async () => {
                await this.while_loading(async () => {
                    await this.update_recipe(Number(recipe_id));
                });
            }, async () => {
                window.history.pushState(null, '', `?recipe=${this.recipe.id}`);
            });
        },

        async beforeunload_event_listener(e) {
            if (this.pending_recipe && this.has_pending_recipe_changed()) {
                e.preventDefault();
                hide_recipes();
            }
        },

        async visibilitychange_event_listener() {
            if (document.hidden) { return; }

            if (this.wake_lock === 'released') {
                this.toggle_screen_awake();
            }
        },
    },
    watch: {
        recipe(value) {
            this.update_title(value);
            if (value) {
                localStorage.setItem('recipe_id', value.id);
            } else {
                localStorage.removeItem('recipe_id');
            }
        },
        pending_recipe: {
            handler(value) { this.update_title(value ?? this.recipe); },
            deep: true,
        },
        sort_by(value)      { localStorage.setItem('sort_by',      value); },
        sort_order(value)   { localStorage.setItem('sort_order',   value); },
        group_by_tag(value) { localStorage.setItem('group_by_tag', value); },
        selected_tag(value) {
            if (value) {
                localStorage.setItem('selected_tag', value);
            } else {
                localStorage.removeItem('selected_tag');
            }
        },
        selected_cookbook(value) {
            if (value) {
                localStorage.setItem('selected_cookbook', value.id);
            } else {
                localStorage.removeItem('selected_cookbook');
            }
        },
    },
    async created() {
        await this.update_users();

        const params = new URLSearchParams(window.location.search);
        const recipe_id_param = params.get('recipe');
        if (recipe_id_param) {
            await this.while_loading(async () => {
                await this.update_recipe(Number(recipe_id_param));
            });
        }

        const user_id = this.recipe ? this.recipe.user_id : Number(localStorage.getItem('selected_cookbook'));
        this.selected_cookbook = this.users.find(user => user.id === user_id) ?? null;

        await this.update_recipes();
        await this.update_tags();

        const recipe_id = localStorage.getItem('recipe_id') ?? this.filtered_recipes().find(r => 'id' in r)?.id ?? null;
        if (this.recipe === null && recipe_id !== null) {
            await this.while_loading(async () => {
                await this.update_recipe(recipe_id);
            });
        }

        if (this.recipe) {
            this.update_selected_recipe_tag();
        }

        window.addEventListener('keydown', this.keydown_event_listener);
        window.addEventListener('popstate', this.popstate_event_listener);
        window.addEventListener('beforeunload', this.beforeunload_event_listener);
        window.addEventListener('visibilitychange', this.visibilitychange_event_listener);
    },
    destroyed() {
        window.removeEventListener('keydown', this.keydown_event_listener);
        window.removeEventListener('popstate', this.popstate_event_listener);
        window.removeEventListener('beforeunload', this.beforeunload_event_listener);
        window.removeEventListener('visibilitychange', this.visibilitychange_event_listener);
    },
})
.directive('focus-if', {
    mounted: (el, { value }) => { if (value) { el.focus(); } },
})
.directive('scroll-into-view-if', (el, { value, oldValue }) => {
    if (value && !oldValue) {
        el.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            container: 'nearest',
        });
    }
})
.directive('dialog-show', (el, { value, oldValue }) => {
    if (value && !oldValue) {
        el.show();
    } else if (!value && oldValue) {
        el.close();
    }
})
.mount('#app');
