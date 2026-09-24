export function is_disabled() { return false; }

export function name(page, { extract_content }) {
    const el = page.querySelector('h1');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('a.caption--S');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const el = page.querySelector('h1 ~ div p');
    return el ? extract_content(el, true) : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll(':has(> h1) + div img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('#ingredients li:has(> ul)');
    return [...els].map(el => {
        const group_name = el.children[0].tagName === 'H3'
            ? extract_content(el.children[0]).slice(0, -1)
            : null;
        const ingredients = [...el.children[el.children.length - 1].children]
            .map(el => extract_content(el))
            .join('\n');
        return { group_name, ingredients };
    });
}

export function steps(page, { extract_content }) {
    const el = page.querySelector('#instructions ol');
    return [...el.children].map(el => {
        const text_el = el.querySelector('label > span:last-child > span:last-child');
        const tip_el = el.querySelector('label + div');
        return {
            text: extract_content(text_el, true),
            title: null,
            tip: tip_el ? extract_content(tip_el, true) : null,
            image_url: null,
        };
    });
}
