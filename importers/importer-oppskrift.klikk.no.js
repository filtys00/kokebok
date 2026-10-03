export function name(page, { extract_content }) {
    const el = page.querySelector('h1');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe_attributes a');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const el = page.querySelector('.recipe_chef');
    return el ? extract_content(el).replace(':', '') : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('.recipe_image img');
    return [...els].map(el => decodeURIComponent(extract_src(el).slice('/_next/image?url='.length)));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe_ingredients_table > *');
    const ingredient_groups = [];
    let group_name = null;
    let ingredients = "";
    for (const el of els) {
        if (el.tagName === 'H3') {
            if (ingredients.length !== 0) { ingredient_groups.push({ group_name, ingredients }); }
            group_name = extract_content(el).slice(0, -1);
            ingredients = "";
            continue;
        }
        if (ingredients.length !== 0) { ingredients += '\n'; }
        ingredients += extract_content(el);
    }
    if (ingredients.length !== 0) { ingredient_groups.push({ group_name, ingredients }); }
    return ingredient_groups;
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe_approach_table > div > div');
    const steps = [];
    for (const el of els) {
        steps.push({
            text: extract_content(el),
            title: null,
            tip: null,
            image_url: null,
        });
    }
    return steps;
}
