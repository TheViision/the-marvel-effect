# The Marvel Effect

**Do Marvel movies sell more comics?**

Jihad Jammal · Undergraduate research, March 2023 · R, Python, JavaScript and SVG

I tested whether monthly comic revenue rose after a character’s Marvel Cinematic Universe film opened. Across three releases, the results went in different directions. Spider-Man comics gained ground relative to other characters after *Homecoming*. Avengers comics lost ground after *Age of Ultron* and *Endgame*.

[View source](docs/index.html) · [Original R report](docs/report.html) · [Monthly sales](docs/comic-sales.csv) · [Film data](docs/films.csv)

![Monthly revenue for Spider-Man and Avengers comics from 2012 through 2019, with movie releases marked on the timeline](preview.png)

## Explore the data

Open `docs/index.html` in a modern browser. The site works offline and requires no build step. The repository’s `docs` folder is also ready to serve as a static site.

* Compare up to five characters by revenue or estimated units sold. Hover, tap or use the arrow keys to read monthly values.
* Switch between the full timeline and a single year. Film markers show releases associated with the selected characters.
* Explore the character rankings and select a row to see that series in detail.
* Select a film estimate to review the group means and compare changes.
* Sort the box office chart by gross or release date. Underlined titles open the corresponding comic sales year.

## Results

Spider-Man and the Avengers accounted for 57.9% of summed revenue across the 15 character series. This share describes the sample. A title featuring several characters could count toward more than one series.

| Film | Release month | Relative change in monthly revenue | Standard error | R² |
| --- | --- | ---: | ---: | ---: |
| Avengers: Age of Ultron | May 2015 | −$1,244,180 | $104,372 | 0.326 |
| Spider-Man: Homecoming | July 2017 | +$571,373 | $112,999 | 0.327 |
| Avengers: Endgame | April 2019 | −$700,816 | $241,407 | 0.221 |

Each difference-in-differences model compares average monthly revenue for one character or team before and after release, then subtracts the corresponding change across the other 14 characters pooled together. The post-release period starts in the month the film opened. Dollar values above round the reconstructed estimates to the nearest dollar.

For example, Spider-Man’s monthly average rose by about $508,000 after *Homecoming*. The comparison group’s average fell by roughly $63,000 over the same period. The difference between those changes was about $571,000.

These associations have limits. The groups may have followed different underlying trends. Other releases, comic relaunches, prices, marketing and the short five-month post-release window for *Endgame* complicate causal interpretation. The approximate 95% intervals use the original model’s conventional standard errors. Correlation across months could make those intervals too narrow.

## Sources and coverage

| File | Coverage | Fields |
| --- | --- | --- |
| [Comic sales](docs/comic-sales.csv) | 1,365 records across 15 character groups and 91 months | Month, character, estimated revenue in USD, estimated units |
| [Films](docs/films.csv) | 25 releases in 10 franchises from 2008 to 2022 | Release date, film title, character group, worldwide gross in USD |

The original study used [Comichron monthly sales](https://www.comichron.com/monthlycomicssales.html) and [The Numbers’ MCU film data](https://www.the-numbers.com/movies/franchise/Marvel-Cinematic-Universe#tab=summary). The sales series run from January 2012 through August 2019. March 2017 is missing and appears as a gap. The site preserves zeroes in the source charts.

The film chart contains a selection of MCU titles. Sixteen releases fall within the comic timeline. The dates and grosses preserve the original study’s snapshot, including any partial totals. Film labels were matched by franchise and release order using The Numbers. “Hulk Franchise” is shortened to “Hulk.”

## Reproduce the analysis

The original R report contains Plotly traces, R code and regression tables. The raw inputs and separate cleaning script were absent from the repository. The archived [report](docs/report.html) preserves the original HTML byte for byte.

Run the following command from the repository root with Python 3.9 or later.

```sh
python3 scripts/extract.py
```

[The extraction script](scripts/extract.py) uses the Python standard library. It recovers the three sets of Plotly traces, checks the monthly dates and counts, reconstructs the four cell means for each regression and checks the estimates, standard errors and R² against the published tables. Keeping the 929 positive-revenue rows reproduces all three results. The other 436 rows remain available for descriptive analysis.

The script regenerates both CSV files and [data.js](docs/data.js). The interactive version uses semantic HTML, CSS and JavaScript with responsive SVG charts. Source Serif 4 and Inter are bundled locally with their [font licenses](docs/assets/fonts).
