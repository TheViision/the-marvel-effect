#!/usr/bin/env Rscript
# Run from the project root with Rscript build.R or Build All in RStudio.
packages <- c("dplyr","tidyr","ggplot2","scales","knitr","rmarkdown","jsonlite",
              "htmltools","svglite")
missing <- packages[!vapply(packages, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing)) stop("Install the following packages first: ", paste(missing, collapse = ", "))
if (!rmarkdown::pandoc_available()) stop("Use RStudio's bundled Pandoc or put Pandoc on PATH.")

source("scripts/extract.R")
archive_inks <- extract_archive()
source("analysis.R", encoding = "UTF-8")
# The historical palette repeats after ten entries. Verify every first use.
first_use <- !duplicated(archive_inks)
stopifnot(length(archive_inks) == 15L, sum(first_use) == 10L,
          all(inks[names(archive_inks)[first_use]] == archive_inks[first_use]))
source("R/site.R", encoding = "UTF-8")
# Publish the real ggplot2 output as vector graphics alongside the interactive view.
ggsave("docs/character-trends.svg", trends_plot, width = 10, height = 9.5,
       device = svglite::svglite, bg = "white")
mobile_trends <- trends_plot + facet_wrap(~character, ncol = 1, scales = "free_y", axes = "all_x")
ggsave("docs/character-trends-mobile.svg", mobile_trends, width = 4, height = 26,
       device = svglite::svglite, bg = "white")
invisible(export_story())
stopifnot(file.copy("analysis.R", "docs/analysis.R", overwrite = TRUE))

rmarkdown::render("analysis.Rmd", output_dir = "docs", quiet = TRUE,
                  envir = new.env(parent = globalenv()))
message("Built docs/index.html and docs/analysis.html")
print(select(estimates, title, n, estimate, se, r2))
