export function name(page, { extract_content }) {
    const el = page.querySelector('h1');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('mark, [rel="tag"]');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const els = page.querySelectorAll('.entry-content > p');
    return [...els].map(el => extract_content(el)).join('\n\n');
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('figure > img, .recipe-card-image img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('.ingredient-item-group-title, .ingredient-item-name');
    const groups = [];
    let group_name = null;
    let ingredients = "";
    for (const el of els) {
        if (el.tagName === 'STRONG') {
            if (ingredients !== '') { groups.push({ group_name, ingredients }); }
            group_name = extract_content(el);
            ingredients = "";
            continue;
        }
        if (ingredients !== '') { ingredients += '\n'; }
        ingredients += extract_content(el);
    }
    if (ingredients !== '') { groups.push({ group_name, ingredients }); }
    return groups;
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('.directions-list > li');
    return [...els].map(el => {
        return { text: extract_content(el), title: null, tip: null, image_url: null };
    });
}
