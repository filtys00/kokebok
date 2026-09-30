export function name(page, { extract_content }) {
    const el = page.querySelector('h1');
    return el ? extract_content(el) : null;
}

export function tags() { return []; }

export function note(page, { extract_content }) {
    const el = page.querySelector('header p');
    return el ? extract_content(el, true) : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('header img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page) {
    const el = page.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(el.innerHTML);
    return [{ group_name: null, ingredients: data.recipeIngredient.join('\n') }];
}

export function steps(page, { extract_content, extract_src }) {
    const step_els = page.querySelectorAll('h2 + ol > li > ol > li');
    return [...step_els].map(step_el => {
        const text_el = step_el.querySelector('div > span');
        let text = extract_content(text_el, true);
        let title = null;
        if (text_el.children.length > 0 && text_el.children[0].tagName === 'STRONG' && text_el.children[0].textContent.endsWith(':')) {
            title = extract_content(text_el.children[0]).slice(0, -1);
            text = text.slice(title.length + 2);
        }
        const img_el = step_el.querySelector('picture img');
        const tip_el = step_el.querySelector('strong + p');
        return { text, title,
            tip: tip_el ? extract_content(tip_el, true) : null,
            image_url: img_el ? extract_src(img_el) : null,
        };
    });
}
