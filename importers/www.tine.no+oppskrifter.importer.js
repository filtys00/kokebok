export function is_disabled() { return false; }

export function name(page, { extract_content }) {
    const el = page.querySelector('section h1');
    return el ? extract_content(el) : null;
}

export function tags(page, { extract_content }) {
    const els = page.querySelectorAll('#main-content > section:nth-of-type(2) > div:nth-of-type(3) a');
    return [...els].map(el => extract_content(el));
}

export function note(page, { extract_content }) {
    const el = page.querySelector('section h1 ~ p');
    return el ? extract_content(el, true) : null;
}

export function image_urls(page) {
    const el = page.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(el.innerHTML);
    return [data.image[0].url];
}

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('.origin-top > div:nth-child(3) > div');
    return [...els].map(el => {
        const group_name = el.children[0].tagName === 'H3'
            ? extract_content(el.children[0])
            : null;
        const ingredients = [...el.children].slice(group_name ? 1 : 0)
            .map(el => extract_content(el).replaceAll('  ', ' '))
            .join('\n');
        return { group_name, ingredients };
    });
}

export function steps(page, { extract_content }) {
    const steps = []
    const main_el = page.querySelector('#main-content > section:nth-of-type(2) > div:nth-child(2)');
    for (const titled_el of main_el.children) {
        const title_el = titled_el.querySelector('h3');
        const title = titled_el.children.length > 1 && title_el ? extract_content(title_el) : null;

        let first = true;
        for (const step_el of titled_el.querySelector('ol').children) {
            const tip_el = step_el.querySelector('article h3 + *');
            const tip = tip_el ? extract_content(tip_el, true) : null;
            const text_el = step_el.querySelector('label p');
            const text = extract_content(text_el, true).replace(/^\d+\. /, '');
            steps.push({ text, title: first ? title : null, tip, image_url: null });
            if (first) { first = false; }
        }
    };
    return steps;
}
