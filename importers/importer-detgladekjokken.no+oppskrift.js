export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_contents }) {
    return query_contents(page, 'mark, [rel="tag"]');
}
export function note(page, { query_contents }) {
    return query_contents(page, '.entry-content > p').join('\n\n');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'figure > img, .recipe-card-image img');
}
export function ingredient_groups(page, { query_titled_contents }) {
    return query_titled_contents(page, '.ingredient-item-group-title, .ingredient-item-name', el => {
        return el.tagName === 'STRONG';
    })
    .map(({ title, contents }) => {
        return { group_name: title, ingredients: contents.join('\n') };
    })
}
export function steps(page, { query_contents }) {
    return query_contents(page, '.directions-list > li').map(text => {
        return { text, title: null, tip: null, image_url: null };
    });
}
