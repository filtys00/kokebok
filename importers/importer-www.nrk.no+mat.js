export function name(page, { query_content }) {
    return query_content(page, 'h1.title');
}
export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('.recipe-list-meta > li');
    return [...els].map(el => {
        if (el.firstChild.tagName === 'STRONG') {
            el.removeChild(el.firstChild);
        }
        return extract_content(el);
    });
}
export function note(page, { query_content }) {
    return query_content(page, '.article-preamble', { multiline: true });
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '.image.rich img');
}
export function ingredient_groups(page, { query_titled_contents }) {
    return query_titled_contents(page,
        '.recipe-meta-title, .recipe-meta-title + .recipe-list',
        el => el.tagName === 'H4',
        { multiline: true },
    )
    .map(({ title, contents }) => {
        return { group_name: title, ingredients: contents.join('\n') };
    });
}
export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('.text-body > :is(h2, p)');
    let title = null;
    return [...els].map(el => {
        if (el.tagName === 'H2') { title = extract_content(el); return null; }
        const value = {
            text: extract_content(el, { multiline: true }),
            title,
            tip: null,
            image_url: null,
        };
        title = null;
        return value;
    }).filter(v => v);
}