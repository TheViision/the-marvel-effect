# The Marvel Effect

**Do Marvel movies sell more comics?**

Jihad Jammal · Undergraduate research, March 2023 · R, ggplot2, dplyr and R Markdown

I tested whether monthly comic revenue rose after a character’s Marvel Cinematic Universe film opened. Spider-Man comics gained ground relative to other characters after *Homecoming*. Avengers comics lost ground after *Age of Ultron* and *Endgame*.

[R analysis](analysis.R) · [R Markdown notebook](analysis.Rmd) · [Site template](index.Rhtml) · [Original 2023 report](docs/report.html)

## How I used R

* **Data preparation** — Recover the 1,365 character-month records and 25 film entries from Plotly, check the date keys, reshape revenue and units with tidyr, and preserve the missing month.
* **Analysis** — Use dplyr to calculate rankings and compare different release windows. Fit three difference-in-differences models with `lm()` and compute 95% confidence intervals with `confint()`.
* **Visualization** — Create five ggplot2 figures, including a monthly leader calendar and 15 individual revenue panels. Each of the 15 series has a fixed named color. The original R report cycled through ten colors. The build verifies the first ten against the archive and gives the five repeats distinct shades.
* **Publishing** — Use knitr to build the article, render the notebook and supply R-generated chart paths, tables and results to the interactive controls.

![All 15 character series in the monthly sales explorer](preview.png)

## Explore the data

Open `docs/index.html` in a modern browser. The site works offline and requires no build step. The repository’s `docs` folder is also ready to serve as a static site.

* The calendar shows one dot for every recorded month. Switch between revenue and estimated units, then tap, hover or use the arrow keys to see individual months. The empty ring represents missing data.
* In Premieres, compare the release month with the preceding month, compare the first three months from release with the previous three months, or use all available months on either side. The table gives the precise windows and rounded dollar values. Changes use unrounded means.
* View all 15 series together, select any subset or expand the individual ggplot2 panels. Tap or use the arrow keys to read monthly values.
* Switch between the full timeline and a single year. Film markers show releases associated with the selected characters.
* Explore the character rankings and select a row to see that series in detail.
* Select a film estimate to review the group means and compare changes.
* Sort the box office chart by gross or release date. Underlined titles open the corresponding comic sales year.

## What the time window changes

Spider-Man led the sample in comic revenue in 19 of the 24 observed months immediately before *Homecoming*. Revenue fell 47.3% from June to July 2017, the release month. Comparing three months on each side gives a decline of 14.9%. Across the full sample, the 26 months from release onward averaged 40.7% more than the 65 earlier months. The film release does not explain this pattern on its own.

![Average monthly revenue changes over the full study](release-comparison.png)

The arrows compare one character’s sales over time, including zeroes. The model below also accounts for the change in the comparison group, using the positive-revenue sample. The two calculations answer different questions.

## Results

Spider-Man and the Avengers accounted for 57.9% of summed revenue across the 15 character series. This share describes the sample. A title featuring several characters could count toward more than one series.

| Film | Release month | Relative change in monthly revenue | Standard error | R² |
| --- | --- | ---: | ---: | ---: |
| Avengers: Age of Ultron | May 2015 | −$1,244,180 | $104,372 | 0.326 |
| Spider-Man: Homecoming | July 2017 | +$571,373 | $112,999 | 0.327 |
| Avengers: Endgame | April 2019 | −$700,816 | $241,407 | 0.221 |

Each difference-in-differences model compares average monthly revenue for one character or team before and after release, then subtracts the corresponding change across the other 14 characters pooled together. The post-release period starts in the month the film opened. Dollar values above round the reconstructed estimates to the nearest dollar.

For example, Spider-Man’s monthly average rose by about $508,000 after *Homecoming*. The comparison group’s average fell by roughly $63,000 over the same period. The difference between those changes was about $571,000.

These associations have limits. The groups may have followed different underlying trends. Other releases, comic relaunches, prices, marketing and the short five-month post-release window for *Endgame* complicate causal interpretation. The 95% intervals use the original models’ conventional standard errors and the t distribution with 925 residual degrees of freedom. Correlation across months could make those intervals too narrow.

## Sources and coverage

| File | Coverage | Fields |
| --- | --- | --- |
| [Comic sales](docs/comic-sales.csv) | 1,365 records across 15 character groups and 91 months | Month, character, estimated revenue in USD, estimated units |
| [Films](docs/films.csv) | 25 releases in 10 franchises from 2008 to 2022 | Release date, film title, character group, worldwide gross in USD |

The original study used [Comichron monthly sales](https://www.comichron.com/monthlycomicssales.html) and [The Numbers’ MCU film data](https://www.the-numbers.com/movies/franchise/Marvel-Cinematic-Universe#tab=summary). The sales series run from January 2012 through August 2019. March 2017 is missing and appears as a gap. The site preserves zeroes in the source charts.

The film chart contains a selection of MCU titles. Sixteen releases fall within the comic timeline. The dates and grosses preserve the original study’s snapshot, including any partial totals. Film labels were matched by franchise and release order using The Numbers. “Hulk Franchise” is shortened to “Hulk.”

## Reproduce the analysis

The original R report contains Plotly traces, R code and regression tables. The raw inputs and separate cleaning script were absent from the repository. The archived [report](docs/report.html) preserves the original HTML byte for byte.

Open [The-Marvel-Effect.Rproj](The-Marvel-Effect.Rproj) in RStudio. The build was tested with R 4.5.3 and Pandoc 3.14. Use dplyr 1.1.1 or newer and ggplot2 3.5.0 or newer. Install packages once in the R console.

```r
install.packages(c("dplyr", "tidyr", "ggplot2", "scales", "knitr",
                   "rmarkdown", "jsonlite", "htmltools", "svglite"))
```

Run `source("analysis.R")` for just the models and plots. To rebuild the project, run `source("build.R")` in RStudio or use the command below from the project root with Pandoc on the path.

```sh
Rscript build.R
```

1. [scripts/extract.R](scripts/extract.R) reads the original Plotly series. [R/film-titles.csv](R/film-titles.csv) supplies film labels matched by date and franchise. The importer regenerates both CSVs.
2. [analysis.R](analysis.R) checks coverage, builds the plots and verifies the models against all three original tables. The 929 positive-revenue observations reproduce the results. The other 436 rows remain in the descriptive charts.
3. [R/site.R](R/site.R) and [index.Rhtml](index.Rhtml) generate the story, chart data, rankings, confidence intervals and film rows. [analysis.Rmd](analysis.Rmd) reads the analysis script directly so the displayed code stays in sync.
4. Open [docs/index.html](docs/index.html) or [docs/analysis.html](docs/analysis.html) locally. The site uses JavaScript for resizing, selection, tooltips and animation. It needs no R server.

The original 2023 study used R and Plotly. The new R scripts reconstruct the study from the archived report. Source Serif 4 and Inter are bundled with their [licenses](docs/assets/fonts).
