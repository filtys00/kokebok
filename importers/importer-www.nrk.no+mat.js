export function name(page, { extract_content }) {
    const el = page.querySelector('h1.title');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe-list-meta > li');
    return [...els].map(el => {
        if (el.firstChild.tagName === 'STRONG') {
            el.removeChild(el.firstChild);
        }
        return extract_content(el);
    });
}

export function note(page, { extract_content }) {
    const el = page.querySelector('.article-preamble');
    return el ? extract_content(el, true) : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('.image.rich img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe-meta-title, .recipe-list:not(.recipe-list-meta)');
    let group_name = null;
    return [...els].map(el => {
        if (el.tagName === 'H4') { group_name = extract_content(el); return null; }
        const value = { group_name, ingredients: extract_content(el, true) };
        group_name = null;
        return value;
    }).filter(v => v);
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('.text-body > :is(h2, p)');
    let title = null;
    return [...els].map(el => {
        if (el.tagName === 'H2') { title = extract_content(el); return null; }
        const value = {
            text: extract_content(el, true),
            title,
            tip: null,
            image_url: null,
        };
        title = null;
        return value;
    }).filter(v => v);
}
