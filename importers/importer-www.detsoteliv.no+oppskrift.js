export function name(page, { query_content }) {
    return query_content(page, '.node-title-details');
}
export function tags(page, { query_contents }) {
    return query_contents(page, '.bottom * + .field__item');
}
export function note(page, { query_content }) {
    return query_content(page, '.field--name-field-tips > .field__item', { multiline: true })
        ?.replaceAll(/^♥[  ]/ugm, '');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '.details img');
}
export function ingredient_groups(page, { extract_content }) {
    return [...page.querySelectorAll('.field--name-field-ingredients > .field__item > p')].map(el => {
        const lines = extract_content(el, { multiline: true }).split('\n');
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
        let text = extract_content(el, { multiline: true });
        if (title) { text = text.split('\n').slice(1).join('\n'); }
        return { title, text, tip: null, image_url: null };
    });
}