/**
 * @typedef Importer
 * @prop {(document: Document, functions: any) => string|null} name
 * @prop {(document: Document, functions: any) => string[]} tags
 * @prop {(document: Document, functions: any) => string|null} note
 * @prop {(document: Document, functions: any) => string[]} image_urls
 * @prop {(document: Document, functions: any) => { group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {(document: Document, functions: any) => { text: string, title: string|null, tip: string|null, image_url: string|null }[]} steps
 *
 * @typedef Recipe
 * @prop {string|null} name
 * @prop {string[]} tags
 * @prop {string|null} note
 * @prop {File[]} images
 * @prop {{ group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {{ text: string, title: string|null, tip: string|null, image: File|null }[]} steps
 */

function capitalize(name) {
    if (!name) { return name; }
    if (name.length === 1) { return name.toUpperCase(); }
    name = name.toLowerCase();
    return name[0].toUpperCase() + name.slice(1);
}

function extract_content(el, multiline) {
    return el.textContent
        .split('\n')
        .map(line => line.trim())
        .filter(line => line !== '')
        .join(multiline ? '\n' : ' ');
}

function extract_src(el) {
    if (el.srcset) {
        const src = el.srcset
            .split('w,')
            .map(p => p.trim())
            .map(src => {
                const parts = src.split(' ');
                if (parts.length === 1) { return { size: '', src }; }
                return { size: parts.at(-1), src: parts.slice(0, -1).join(' ') };
            })
            .toSorted((a, b) => a.size.localeCompare(b.size, 'en', { numeric: true }))
            .at(-1)
            .src;
        return src;
    } else if (el.src) {
        return el.src;
    } else {
        return null;
    }
}

function query_content(page, query, multiline) {
    const el = page.querySelector(query);
    if (!el) { return null; }
    return extract_content(el, multiline);
}

function query_contents(page, query) {
    const els = page.querySelectorAll(query);
    return [...els].map(el => extract_content(el));
}

function query_src(page, query) {
    const el = page.querySelector(query);
    if (!el) { return null; }
    return extract_src(el);
}

function query_srcs(page, query) {
    const els = page.querySelectorAll(query);
    return [...els].map(el => extract_src(el));
}

function query_titled_contents(page, query, multiline_or_is_title, maybe_is_title) {
    const multiline = maybe_is_title ? multiline_or_is_title : undefined;
    const is_title = maybe_is_title ?? multiline_or_is_title;

    const els = page.querySelectorAll(query);
    const groups = [];
    let current_title = null;
    let contents = [];
    for (const el of els) {
        if (is_title(el)) {
            if (contents.length > 0) { groups.push({ title: current_title, contents }); }
            current_title = extract_content(el, multiline);
            contents = [];
            continue;
        }
        contents.push(extract_content(el, multiline));
    }
    if (contents.length > 0) { groups.push({ title: current_title, contents }); }

    return groups;
}

/** Returns a list of websites that can be imported from.
 * @returns {string[]} list of primary parts of the URL hostname */
async function supported_websites() {
    const response = await fetch('/api/importers');
    /** @type {string[]} */
    const response_json = await response.json();
    response_json.sort();
    return response_json;
}

/** Fetch a recipe from another website.
 * @param {URL} url
 * @returns {Recipe|null} the recipe or `null` if the url is not supported */
async function fetch_recipe(url) {
    /** @type {Importer} */
    let importer;
    try { importer = await import('/api/importer/' + url.href); } catch (_) { return null; }

    const response = await fetch('/api/reverseproxy/' + url.href);
    const response_text = await response.text();
    const page = Document.parseHTMLUnsafe(response_text);

    const fetch_file = async url => {
        const response = await fetch('/api/reverseproxy/' + url);
        return new File([await response.blob()], url.split('/').at(-1));
    }

    const args = [page, {
        capitalize,
        extract_content, extract_src,
        query_content, query_contents,
        query_src, query_srcs,
        query_titled_contents,
    }];

    return {
        name: importer.name(...args),
        tags: importer.tags(...args),
        note: importer.note(...args),
        images: await Promise.all(importer.image_urls(...args).map(fetch_file)),
        ingredient_groups: importer.ingredient_groups(...args),
        steps: await Promise.all(importer.steps(...args).map(async step => {
            step.image = step.image_url ? await fetch_file(step.image_url) : null;
            delete step.image_url;
            return step;
        })),
    };
}

export { fetch_recipe, supported_websites };
