export function name(page, { query_content }) {
    return query_content(page, '#main-content h1')
}
export function tags(page, { query_content }) {
    return [query_content(page, '#main-content span:has(~ h1)')];
}
export function note(page) {
    const el = page.querySelector('article script[type="application/ld+json"]');
    const data = JSON.parse(el.innerHTML);
    return data.description;
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '#main-content > :first-child img');
}
export function ingredient_groups(page, { query_contents }) {
    const ingredients = query_contents(page, '.ingredients-list > li').join('\n');
    return [{ group_name: null, ingredients}];
}
export function steps(page, { query_contents }) {
    return query_contents(page, '.instructions-list > li').map(text => {
        return { text, title: null, tip: null, image_url: null };
    });
}