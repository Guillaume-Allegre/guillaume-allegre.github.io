# Personal website — Guillaume Allegre

Four static pages in the style of gregorygundersen.com. No build step, no
JavaScript, no web fonts, no images.

```
index.html         Name, then Writing / Work / Contact
writing.html       Posts: title + date
work.html          Projects: title + one line
contact.html       Email, GitHub, LinkedIn
assets/css/style.css
_previous/         Earlier versions (four-page site; accordion/ single page)
```

## Run locally

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

## Deploy

Any static host: GitHub Pages, Netlify, `railway up`.

## What to replace

The copy is placeholder text, not verified fact. Search for `EDIT:`.

- [ ] GitHub / LinkedIn URLs in `contact.html`
- [ ] Real posts in `writing.html`, each linking to a post page
- [ ] Real projects in `work.html`
- [ ] A favicon
