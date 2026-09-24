/**
 * @typedef Source
 * @prop {() => string|null} name
 * @prop {() => string[]} tags
 * @prop {() => string|null} note
 * @prop {() => string[]} image_urls
 * @prop {() => { group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {() => { text: string, title: string|null, tip: string|null, image_url: string|null }[]} steps
 *
 * @typedef Recipe
 * @prop {string|null} name
 * @prop {string[]} tags
 * @prop {string|null} note
 * @prop {File[]} images
 * @prop {{ group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {{ text: string, title: string|null, tip: string|null, image: File|null }[]} steps
 */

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
            .split(', ')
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
    /** @type {Source} */
    let source;
    try { source = await import('/api/importer/' + url.href); } catch (_) { return null; }

    const response = await fetch('/api/reverseproxy/' + url.href);
    const response_text = await response.text();
    const page = Document.parseHTMLUnsafe(response_text);

    const fetch_file = async url => {
        const response = await fetch('/api/reverseproxy/' + url);
        return new File([await response.blob()], url.split('/').at(-1));
    }

    const args = [page, { extract_content, extract_src }];

    return {
        name: source.name(...args),
        tags: source.tags(...args),
        note: source.note(...args),
        images: await Promise.all(source.image_urls(...args).map(fetch_file)),
        ingredient_groups: source.ingredient_groups(...args),
        steps: await Promise.all(source.steps(...args).map(async step => {
            step.image = step.image_url ? await fetch_file(step.image_url) : null;
            delete step.image_url;
            return step;
        })),
    };
}

export { fetch_recipe, supported_websites };
