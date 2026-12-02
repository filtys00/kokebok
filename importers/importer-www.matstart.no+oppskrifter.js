export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { capitalize, query_content }) {
    return [
        capitalize(query_content(page, '.category')),
        capitalize(query_content(page, '#main .difficulty > :last-child')),
    ];
}
export function note(page, { query_content }) {
    return query_content(page, '.long-desc');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '.image img');
}
export function ingredient_groups(page, { capitalize, join, query_contents }) {
    const ingredient_snippets = query_contents(page, '.recipe-list-item :is(.name, .ingredient-qty)')
        .map(snippet => snippet.endsWith(':') ? capitalize(snippet.slice(0, -1)) : snippet);
    const tools = query_contents(page, '.utensils-list-item .name');
    return [
        { group_name: null,     ingredients: join(ingredient_snippets, ['\n', ', ']) },
        { group_name: 'Utstyr', ingredients: tools.join('\n') }
    ];
}
export function steps(page, { query_content, query_src }) {
    return [...page.querySelectorAll('.recipe-step')].map(el => {
        return {
            text: query_content(el, '.main-description, .reminder-message, .cleanup-message', { nbsp: false }),
            title: null,
            tip: query_content(el, '.trivia-content', { multiline: true }),
            image_url: query_src(el, 'img'),
        };
    });
}