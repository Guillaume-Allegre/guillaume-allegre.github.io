# guillaume-allegre.com

Plain static HTML, served by GitHub Pages. No build step, no JavaScript, no web
fonts, no dependencies.

```
index.html              Name, then Writing / Work / Contact
writing/index.html      List of posts
work/index.html         List of projects and papers
contact/index.html      Email and links
assets/css/style.css    The only stylesheet
CNAME                   Custom domain for GitHub Pages
.nojekyll               Serve files as-is (no Jekyll processing)
```

Every page links with root-absolute paths (`/writing/`, `/assets/css/style.css`),
so the site must be served from the domain root.

## Run locally

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

## Add a post

1. Create `writing/<slug>/index.html` from the template below.
2. Add a line to the top of the list in `writing/index.html`.

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Post title — Guillaume Allegre</title>
<link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<nav class="nav">
  <a class="home" href="/">Guillaume Allegre</a>
  <a href="/writing/" aria-current="page">Writing</a>
  <a href="/work/">Work</a>
  <a href="/contact/">Contact</a>
</nav>
<main class="page post">
  <h1>Post title</h1>
  <time datetime="YYYY-MM-DD">D Month YYYY</time>
  <p>…</p>
</main>
</body>
</html>
```

Work entries and contact links are a single `<li>` each; the format is in a
comment inside each page. Empty lists show "Nothing here yet."

## Deploy

GitHub Pages from the `main` branch, root folder. DNS at Porkbun:
four `A` records on `@` (185.199.108.153, .109.153, .110.153, .111.153) and a
`CNAME` on `www` → `guillaume-allegre.github.io`.
