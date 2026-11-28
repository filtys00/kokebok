function capitalize(name) {
    if (!name) { return name; }
    if (name.length <= 1) { return name.toUpperCase(); }
    name = name.toLowerCase();
    return name[0].toUpperCase() + name.slice(1);
}

export function name(page, { query_content }) {
    return capitalize(query_content(page, '.page-header h2'));
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('.single-recipe__meta__value')
    const tags = [];
    for (const el of els) {
        const tag = extract_content(el);
        if (el.children[0]?.tagName === 'A' && !el.children[0]?.href?.includes('trinesmatblogg.no')) { continue; }
        if (/ca\.|- \d+ \+/i.test(tag)) { continue; }
        tags.push(capitalize(tag));
    }
    return tags;
}

export function note(page, { query_content }) {
    return query_content(page, '.single-content__description', true);
}

export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'header > img');
}

export function ingredient_groups(page, { extract_content, query_contents }) {
    return [...page.querySelectorAll('.ingredients-group')].map(el => {
        return {
            group_name: el.children[0]?.tagName === 'H4' ? extract_content(el.children[0]) : null,
            ingredients: query_contents(el, '.ingredient').join('\n'),
        };
    });
}

export function steps(page, { extract_content, query_src }) {
    const steps = [];
    const container_el = page.querySelector('.single-recipe__instructions');
    for (const el of container_el.children) {
        const text = extract_content(el).replaceAll('\u00a0', ' ');
        const image_url = query_src(el, 'img');
        if (text) {
            steps.push({ text, image_url: null, title: null, tip: null });
        } else if (steps.length && image_url) {
            steps.at(-1).image_url = image_url;
        }
    }
    return steps;
}
