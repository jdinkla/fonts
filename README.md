# Fonts for jdinkla.github.io

Copies of the Google Fonts that the sites under `jdinkla.github.io` use. The sites load them from
`https://jdinkla.github.io/fonts/`, so visitors' browsers do not contact Google.

## Use a font in a site

1. Add an entry to `fonts.json`: a name, usually that of the site, and the address of the Google
   Fonts stylesheet.
2. Run `just update`, then `just check`.
3. Commit and push. GitHub Pages publishes the `main` branch.
4. Link the stylesheet in the site, without `preconnect` lines:

```html
<link rel="stylesheet" href="https://jdinkla.github.io/fonts/css/homer.css">
```

The full address also works in local previews and in standalone files.

To switch an existing site, run `node switch-site.mjs <path to its checkout>`. It replaces every Google
Fonts link in tracked files and fails if one is left over, for example because the fonts are not in
`fonts.json` yet. The entry must match the address in the site exactly.

## Rules

- **Never rename or delete a published stylesheet or font file.** Sites depend on them.
- To change the fonts of a site, add an entry with a new name and link that one.
- `just update` only adds what is missing. It never replaces a published file.

## Layout

| Path | Content |
|---|---|
| `fonts.json` | Name and Google Fonts address of each stylesheet |
| `css/` | The stylesheets, as served by Google, with local font addresses |
| `files/` | The font files. Stylesheets share them, so each exists once |
| `licences/` | The licence of each font family |

The fonts belong to their authors. Most are under the SIL Open Font License, and Special Elite and the
Material Symbols are under the Apache License 2.0.
