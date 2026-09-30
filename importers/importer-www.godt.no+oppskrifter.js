export function is_disabled() { return false; }

export function name(page, { extract_content }) {
    const el = page.querySelector('h1');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('a[variant="tag"]');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const el = page.querySelector(':has(> h1) p');
    return el ? extract_content(el, true) : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('figure img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('div:has(> #addIngredients) :is(h3, ul)');
    let title = null;
    return [...els].map(el => {
        if (el.tagName === 'H3') { title = extract_content(el); return null; }
        const ingredients = [...el.children].map(el => extract_content(el)).join('\n');
        const value = { group_name: title, ingredients };
        title = null;
        return value;
    }).filter(v => v);
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('article button + span');
    return [...els].map(el => {
        return { text: extract_content(el, true), title: null, tip: null, image_url: null };
    });
}
