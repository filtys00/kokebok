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
export function ingredient_groups(page, { query_content }) {
    return [...page.querySelectorAll('article section > :first-child > :last-child > div')].map(el => {
        const group_name = query_content(el, 'h3');
        const ingredients = [...el.querySelectorAll('label')]
            .map(el => el.childNodes[0].textContent)
            .reduce((acc, text, i) => acc + (text === '' ? '' : i % 2 === 0 ? '\n' : ' ') + text);
        return { group_name, ingredients };
    });
}
export function steps(page, { query_content }) {
    return [...page.querySelectorAll('ol > li')].map(el => {
        const title = query_content(el, 'strong')?.replaceAll('\u00a0', ' ') ?? null;
        const text = query_content(el, 'div > div:last-child > div').replaceAll('\u00a0', ' ');
        return { text, title, tip: null, image_url: null };
    });
}