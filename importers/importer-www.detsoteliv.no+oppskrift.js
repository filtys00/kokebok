export function name(page, { extract_content }) {
    const el = page.querySelector('.node-title-details');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('.bottom * + .field__item');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const el = page.querySelector('.field--name-field-tips > .field__item');
    return el ? extract_content(el, true).replaceAll(/^♥[  ]/ugm, '') : null;
}

export function image_urls(page, { extract_src }) {
    const els = page.querySelectorAll('.details img');
    return [...els].map(el => extract_src(el));
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('.field--name-field-ingredients > .field__item > p');
    return [...els].map(el => {
        const lines = extract_content(el, true).split('\n');
        const group_name = lines.at(0).endsWith(':') ? lines.at(0).slice(0, -1) : null;
        const ingredients = group_name ? lines.slice(1).join('\n') : lines.join('\n');
        return { group_name, ingredients: ingredients.replaceAll(/^♥[  ]/ugm, '') };
    });
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('.field--name-field-instructions > .field__item > p');
    return [...els].map(el => {
        const title = el.children.length > 0 && el.children[0].tagName === 'EM'
            ? extract_content(el.children[0]).slice(0, -1)
            : null;
        let text = extract_content(el, true);
        if (title) { text = text.split('\n').slice(1).join('\n'); }
        return { title, text, tip: null, image_url: null };
    });
}
