export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_contents }) {
    return query_contents(page, '#suitable-pairings-content > li');
}
export function note(page, { query_content }) {
    return query_content(page, 'h1 + *');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'header + div img');
}
export function ingredient_groups(page, { extract_content, query_content }) {
    return [...page.querySelectorAll('aside [class$="__group"]')].map(el => {
        let ingredients = '';
        for (const piece_el of el.querySelector('[class$="__ingredientList"]').children) {
            const piece_class = piece_el.getAttribute('class');
            if (piece_class.endsWith('__amount')) {
                if (ingredients) { ingredients += '\n'; }
                const amount = extract_content(piece_el);
                if (amount) { ingredients += amount + ' '; }
            } else if (piece_class.endsWith('__ingredientLink') || piece_class.endsWith('__ingredientName')) {
                ingredients += extract_content(piece_el).toLowerCase();
                if (ingredients.endsWith('*')) { ingredients = ingredients.slice(0, -1).trimEnd(); }
            }
        }

        const group_name = query_content(el, '[class$="__groupTitle"]')?.slice(0, -1);
        return { group_name, ingredients };
    });
}
export function steps(page, { query_contents, query_content }) {
    const steps = query_contents(page,
        '[class$="__desktopOnly"] [class$="__listStepItem"]',
        { nbsp: false }
    ).map(text => {
        text = text.match(/^\d+\. (.*)/)[1];
        return { text, title: null, tip: null, image_url: null };
    });
    const tip = query_content(page, '[class$="__desktopOnly"] aside p');
    if (tip && steps.length) { steps.at(-1).tip = tip; }
    return steps;
}