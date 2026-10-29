export function name(page, { query_content })  { return  query_content(page, 'h1'); }
export function tags(page, { query_contents }) { return query_contents(page, '.recipe_attributes a'); }
export function note(page, { query_content })
    { return query_content(page, '.recipe_chef')?.replace(':', ''); }

export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '.recipe_image img')
        .map(url => decodeURIComponent(url.slice('/_next/image?url='.length)));
}

export function ingredient_groups(page, { query_titled_contents }) {
    return query_titled_contents(page, '.recipe_ingredients_table > *', el => el.tagName === 'H3')
        .map(({ title, contents }) => {
            return { group_name: title?.slice(0, -1) ?? null, ingredients: contents.join('\n') };
        });
}

export function steps(page, { query_contents }) {
    return query_contents(page, '.recipe_approach_table > div > div').map(text => {
        return { text, title: null, tip: null, image_url: null }
    });
}
