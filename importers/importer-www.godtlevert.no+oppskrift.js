export function name(page) {
    const h1 = page.querySelector('h1');
    return h1.childNodes[0].textContent;
}
export function tags() {
    return [];
}
export function note(page, { query_content }) {
    return query_content(page, 'h1 + *');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'article img').map(path => 'https://www.godtlevert.no' + path);
}
export function ingredient_groups(page, { join, extract_content, query_content }) {
    return [...page.querySelectorAll('article section > :first-child > :last-child > div')].map(el => {
        const group_name = query_content(el, 'h3');
        const ingredient_snippets = [...el.querySelectorAll('label')]
            .map(el => extract_content(el.childNodes[0]));
        return { group_name, ingredients: join(ingredient_snippets, ['\n', ' ']) };
    });
}
export function steps(page, { query_content }) {
    return [...page.querySelectorAll('ol > li')].map(el => {
        const title = query_content(el, 'strong', { nbsp: false });
        const text = query_content(el, 'div > div:last-child > div', { nbsp: false });
        return { text, title, tip: null, image_url: null };
    });
}