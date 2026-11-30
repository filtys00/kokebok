export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags() {
    return [];
}
export function note(page, { query_content }) {
    return query_content(page, 'header p', true);
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'header img');
}
export function ingredient_groups(page) {
    const el = page.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(el.innerHTML);
    return [{ group_name: null, ingredients: data.recipeIngredient.join('\n') }];
}
export function steps(page, { extract_content, query_content, query_src }) {
    const step_els = page.querySelectorAll('h2 + ol > li > ol > li');
    return [...step_els].map(step_el => {
        const text_el = step_el.querySelector('div > span');
        let text = extract_content(text_el, true);
        let title = null;
        if (text_el.children.length > 0 && text_el.children[0].tagName === 'STRONG' && text_el.children[0].textContent.endsWith(':')) {
            title = extract_content(text_el.children[0]).slice(0, -1);
            text = text.slice(title.length + 2);
        }

        return {
            text, title,
            tip: query_content(step_el, 'strong + p', true),
            image_url: query_src(step_el, 'picture img'),
        };
    });
}