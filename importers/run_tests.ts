#!/usr/bin/env -S deno run --check --allow-net --allow-write="." --allow-read=".,../static/importer.js"

import { existsSync } from 'jsr:@std/fs@1.0.24';
import { JSDOM } from 'npm:jsdom@30.1.1';
import type { Importer } from '../static/importer.js';

type Recipe = {
    name: ReturnType<Importer['name']>;
    tags: ReturnType<Importer['tags']>;
    note: ReturnType<Importer['note']>;
    image_urls: ReturnType<Importer['image_urls']>;
    ingredient_groups: ReturnType<Importer['ingredient_groups']>;
    steps: ReturnType<Importer['steps']>;
}

const matches = [...Deno.readTextFileSync('../static/importer.js').matchAll(/^function (.+?)\([\s\S]+?^}$/gm)];
const code = matches.map(m => m[0]).join('\n')
           + '\n({ ' + matches.map(m => m[1]).join(', ') + ' })';
const functions: Record<string, unknown> = eval(code);

async function fetch_recipe(importer: Importer, url: URL): Promise<Recipe> {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const response_text = await response.text();
    const dom = new JSDOM(response_text);
    const page = dom.window.document;

    return {
        name: importer.name(page, functions),
        tags: importer.tags(page, functions),
        note: importer.note(page, functions),
        image_urls: importer.image_urls(page, functions),
        ingredient_groups: importer.ingredient_groups(page, functions),
        steps: importer.steps(page, functions),
    };
}

function compare_recipes(
    old_recipe: Recipe,
    new_recipe: Recipe,
    on_error: (title: string, old_value: unknown, new_value: unknown) => void,
) {
    if (old_recipe.name !== new_recipe.name) {
        on_error('Different recipe names', old_recipe.name, new_recipe.name);
    }
    if (new Set(old_recipe.tags).symmetricDifference(new Set(new_recipe.tags)).size > 0) {
        on_error('Different recipe tags', old_recipe.tags, new_recipe.tags);
    }
    if (old_recipe.note !== new_recipe.note) {
        on_error('Different recipe notes', old_recipe.note, new_recipe.note);
    }
    if (old_recipe.image_urls.length !== new_recipe.image_urls.length || old_recipe.image_urls.some((url, i) => url !== new_recipe.image_urls[i])) {
        on_error('Different image urls', old_recipe.image_urls, new_recipe.image_urls);
    }

    for (let i = 0; i < Math.max(old_recipe.ingredient_groups.length, new_recipe.ingredient_groups.length); i++) {
        const old_ingredient_group = old_recipe.ingredient_groups[i];
        const new_ingredient_group = new_recipe.ingredient_groups[i];

        if (old_ingredient_group === undefined) {
            on_error('Too many ingredient groups', old_ingredient_group, new_ingredient_group);
            continue;
        }
        if (new_ingredient_group === undefined) {
            on_error('Too few ingredient groups', old_ingredient_group, new_ingredient_group);
            continue;
        }

        if (old_ingredient_group.group_name !== new_ingredient_group.group_name) {
            on_error(`Different group names for ingredient group nr. ${i+1}`, old_ingredient_group.group_name, new_ingredient_group.group_name);
        }
        if (old_ingredient_group.ingredients !== new_ingredient_group.ingredients) {
            on_error(`Different ingredients for ingredient group nr. ${i+1}`, old_ingredient_group.ingredients, new_ingredient_group.ingredients);
        }
    }

    for (let i = 0; i < Math.max(old_recipe.steps.length, new_recipe.steps.length); i++) {
        const old_step = old_recipe.steps[i];
        const new_step = new_recipe.steps[i];

        if (old_step === undefined) {
            on_error('Too many steps', old_step, new_step);
            continue;
        }
        if (new_step === undefined) {
            on_error('Too few steps', old_step, new_step);
            continue;
        }

        if (old_step.text !== new_step.text) {
            on_error(`Different texts for step nr. ${i+1}`, old_step.text, new_step.text);
        }
        if (old_step.title !== new_step.title) {
            on_error(`Different titles for step nr. ${i+1}`, old_step.title, new_step.title);
        }
        if (old_step.tip !== new_step.tip) {
            on_error(`Different tips for step nr. ${i+1}`, old_step.tip, new_step.tip);
        }
        if (old_step.image_url !== new_step.image_url) {
            on_error(`Different image urls for step nr. ${i+1}`, old_step.image_url, new_step.image_url);
        }
    }
}

/** Fill some required but undefined fields with `null`. */
function fill_recipe(recipe: Recipe) {
    recipe.ingredient_groups
        .filter(group => group.group_name === undefined)
        .forEach(group => { group.group_name = null; });
    recipe.steps
        .filter(step => step.title === undefined)
        .forEach(step => { step.title = null; });
    recipe.steps
        .filter(step => step.tip === undefined)
        .forEach(step => { step.tip = null; });
    recipe.steps
        .filter(step => step.image_url === undefined)
        .forEach(step => { step.image_url = null; });
}

// TypeScript implementation of 'api_importer.find_importer' in 'main.py'.
async function find_importer(url: URL): Promise<Importer> {
    for (const dir_entry of Deno.readDirSync('.')) {
        if (!(dir_entry.name.startsWith('importer-') && dir_entry.name.endsWith('.js'))) { continue; }
        const file_name = dir_entry.name.slice(9, -3);
        const plus_index = file_name.indexOf('+');
        const hostname = plus_index === -1 ? file_name : file_name.slice(0, plus_index);
        const path = plus_index === -1 ? '' : file_name.slice(plus_index).replaceAll('+', '/') + '/';

        if (url.hostname == hostname && url.pathname.startsWith(path)) {
            return await import(`./${dir_entry.name}`);
        }
    }
    throw new Error(`No importer for URL '${url}'`);
}

const error = (msg: string) => { console.error(`\x1b[31m${msg}\x1b[0m`); }
const replace_line_above = '\x1b[A\r\x1b[0K';

if (Deno.args.length === 0 || Deno.args[0] === 'test') {
    for (const dir_entry of Deno.readDirSync('.')) {
        if (!(dir_entry.name.startsWith('test-') && dir_entry.name.endsWith('.json'))) { continue; }
        const test_name = dir_entry.name.slice(5, -5);
        if (!(Deno.args.length === 0 || Deno.args.slice(1).some(arg => test_name.includes(arg)))) {
            continue;
        }

        console.error(`\x1b[1;34mRunning\x1b[0m test '${test_name}'...`);

        const test_recipe: { url: string } & Recipe = JSON.parse(Deno.readTextFileSync(`./${dir_entry.name}`));
        fill_recipe(test_recipe);

        const url = new URL(test_recipe.url);
        const importer = await find_importer(url);

        let current_recipe: Recipe;
        try {
            current_recipe = await fetch_recipe(importer, url);
        } catch (e) {
            error('Error in importer function');
            throw e;
        }

        let has_failed = false;
        compare_recipes(test_recipe, current_recipe, (title, test_value, current_value) => {
            if (!has_failed) {
                console.error(`${replace_line_above}\x1b[1;31mFailed\x1b[0m test '${test_name}'`);
            }
            has_failed = true;
            error(`${title}:\n  In Test: ${JSON.stringify(test_value)}\n  Current: ${JSON.stringify(current_value)}`);
        });
        if (!has_failed) {
            console.error(`${replace_line_above}\x1b[1;32mFinished\x1b[0m test '${test_name}'`);
        }
    }
} else if (Deno.args[0] === 'create') {
    if (Deno.args.length !== 3) { error('Invalid arg count'); Deno.exit(1); }

    const url = new URL(Deno.args[1]);
    const importer = await find_importer(url);
    const recipe = await fetch_recipe(importer, url);

    const hostname = url.hostname.startsWith('www.') ? url.hostname.slice(4) : url.hostname;
    const test_name = `${hostname}-${Deno.args[2]}`;
    Deno.writeTextFileSync(
        `./test-${test_name}.json`,
        JSON.stringify({ url: url, ...recipe }, undefined, 4),
        { createNew: true }
    );

    console.error(`\x1b[1;32mCreated\x1b[0m test '${test_name}'`);
} else {
    error(`Invalid arg '${Deno.args[0]}'`);
    Deno.exit(1);
}
