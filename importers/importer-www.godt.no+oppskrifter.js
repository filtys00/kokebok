export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_contents }) {
    return query_contents(page, 'a[variant="tag"]');
}
export function note(page, { query_content }) {
    return query_content(page, ':has(> h1) p', { multiline: true });
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'figure img');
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
    return [...page.querySelectorAll('article button + span')].map(el => {
        const text = extract_content(el, { multiline: true });
        return { text, title: null, tip: null, image_url: null };
    });
}