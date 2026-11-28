# kasramalih.github.io

GitHub Pages builds the homepage with Jekyll. Edit the section files listed in
`index.html` to update its content. Run `jekyll serve` from the repository root
to rebuild after edits, and open the address it prints.

In VS Code, open this repository and choose **Open with Live Server** on the
root `index.html`. The workspace setting serves Jekyll’s rendered `_site/`
folder. Run `jekyll build` to refresh it after source edits, or use
`jekyll serve` to rebuild automatically. You can also open the current offline
preview at `_site/index.html`.

## Adding a blog post

Add a dated Markdown file to `_posts/` using the docking post’s front matter.
The Blog section lists posts newest first and uses each post’s title, description,
and cover image. Put figures under `assets/blog/<post-name>/` and use that
path in the article. Its `permalink` sets the standalone page address.

## Updating the CV

Edit the CV in its private Overleaf project. The `Sync CV from Overleaf`
workflow checks for changes every six hours and updates
`assets/Kasra_Malihi_CV.pdf` after a successful build. To publish sooner,
open **Actions → Sync CV from Overleaf → Run workflow** on `main`.

In **Settings → Secrets and variables → Actions**, configure these repository secrets:

- `OVERLEAF_PROJECT_ID` — the last component of the URL in Overleaf’s **Integrations → Git** dialog.
- `OVERLEAF_GIT_TOKEN` — a Git authentication token generated in Overleaf.

The default compiler is pdfLaTeX. The workflow uses `main.tex` if present,
or finds the single `.tex` file declaring a document class. For another
configuration, set the Actions **variables** `OVERLEAF_MAIN_FILE` (a path
relative to the project root) and/or `OVERLEAF_ENGINE` (`pdflatex`,
`xelatex`, or `lualatex`) to match the Overleaf project.

The private checkout and compiler log stay on the temporary runner. The
workflow publishes the PDF at its existing URL and checks the served file.
