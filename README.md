# guillaume-allegre.com

Plain static HTML for GitHub Pages. No build step, no web fonts, no dependencies. The Baba benchmark article uses
small, isolated JavaScript files for charts, recorded replays and local video export.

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

1. Push the site to a public GitHub repository. A repository named `guillaume-allegre.github.io`
   serves the site from the root even before the custom domain is connected.
2. In the repository's **Settings → Pages**, choose **Deploy from a branch** and
   select **`main` → `/(root)`**. Keep `.nojekyll` and `CNAME` in the root.
   [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. In your GitHub account's **Settings → Pages**, verify `guillaume-allegre.com`
   using the TXT record GitHub provides. Then add `guillaume-allegre.com` in the
   repository's **Settings → Pages → Custom domain**.
   [GitHub domain verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
4. In Porkbun, turn off **Link in Bio** if it is still active for the domain. In
   **Domain Management → Details → DNS Records**, replace the current website
   records for the root domain and `www` with the records below. Preserve the
   domain's email forwarding records and GitHub's verification TXT record.
   [Porkbun Link in Bio settings](https://kb.porkbun.com/article/256-why-does-my-new-domain-redirect-to-a-l-ink-url)
   · [Porkbun DNS records](https://kb.porkbun.com/article/54-pointing-your-domain-to-hosting-with-a-records)
5. After GitHub passes the DNS check, enable **Enforce HTTPS**. Check the root
   domain, the `www` redirect, and the benchmark replay and download links.
   [GitHub custom domain settings](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

| Type | Host in Porkbun | Answer |
| --- | --- | --- |
| A | *(leave blank)* | `185.199.108.153` |
| A | *(leave blank)* | `185.199.109.153` |
| A | *(leave blank)* | `185.199.110.153` |
| A | *(leave blank)* | `185.199.111.153` |
| CNAME | `www` | `guillaume-allegre.github.io` |

## Baba benchmark article

`writing/baba-is-benchmark/` contains the article, all 1,575 recorded attempts,
75 reference solutions and the 45-run completion register. It works with ordinary
static hosting, including GitHub Pages; no Python/game server is needed by visitors.
Files are fetched on demand. Replay data is gzip-compressed and decoded using the
browser Compression Streams API. The rest of the website remains plain HTML/CSS.

The public viewer draws recorded states with original schematic tiles and labels.
The files under `data/` are the benchmark's public evidence, including replay
states, decision logs, reference solutions, and configurations.
Video export records a canvas in the browser (MP4 where supported, otherwise WebM).

The export distinguishes checked recorded snapshots from fresh native
re-execution of discarded undo branches and references. See
`writing/baba-is-benchmark/data/static-export.json` for counts and provenance.

Serve the site root, then visit `/writing/baba-is-benchmark/`. To refresh the
data, run `tools/export_static_report.py` and `tools/prepare_website_report.py`
from the sibling Baba benchmark project in a clean staging checkout. Copy the
refreshed evidence after review. Keep this site's schematic renderer and cover
when refreshing the article. The installed-art export belongs in local storage.

## Failure analysis

The article includes an exhaustive command-pattern census of the fixed cohort’s
1,037 unsuccessful attempts and a separate, stratified review of 63 cases.
Reported explanations are kept distinct from observed commands and board states.
The JSON, CSV, codebook, exact quotations, and standalone analysis script are
linked from the article’s evidence section. No additional model calls are used.

To refresh the analysis in the sibling Baba project, run
`tools/analyze_trace_failures.py`, then `tools/render_failure_analysis.py`,
then `tools/prepare_website_report.py` against the staging website.

## Learning and recovery audit

The offline extension reconciles all command traces with explicit game-tool calls,
examines 369 committed notebook versions (including three after campaign completion),
and checks experiment/recovery examples against saved states. Three assistant
reviewers propose teaching tags for all 75 levels; tags are reader annotations,
never player input. The article distinguishes observations from causal claims.

Refresh with `tools/analyze_learning_traces.py`, `tools/build_level_concepts.py`,
`tools/build_learning_evidence.py`, `tools/render_failure_analysis.py`,
`tools/render_learning_analysis.py`, then `tools/prepare_website_report.py`.
All analysis is offline; historical prompts, notes and replays remain unchanged.
