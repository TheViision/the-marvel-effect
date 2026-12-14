# Presentation helpers. The browser can resize these vector paths and inspect
# their values without having to refit models or calculate summary statistics.
keys <- c("revenue", "units")
by_key <- function(fun) setNames(lapply(keys, fun), keys)
join_markup <- function(x) paste(x, collapse = "\n")
escape_html <- function(x) as.character(htmltools::htmlEscape(x))
month_label <- function(x) format(x, "%b %Y")
dollars <- function(x) paste0("$", formatC(abs(x), 0, format = "f", big.mark = ","))
signed_usd <- function(x) paste0(ifelse(x < 0, "−", "+"), dollars(x))

# Emit one move after every missing month. View transforms provide the axes,
# so a line can also be used in a small sparkline without resampling.
path_d <- function(amount) {
  keep <- !is.na(amount)
  cmd <- ifelse(c(FALSE, head(keep, -1)), "L", "M")
  paste0(cmd[keep], which(keep) - 1L, ",", sprintf("%.2f", amount[keep]), collapse = "")
}

traces <- lapply(split(series, series$character), function(group) {
  by_key(function(key) {
    df <- filter(group, metric == key)
    years <- split(df$amount, format(df$month, "%Y"))
    c(list(all = path_d(df$amount)), lapply(years, path_d))
  })
})
values <- lapply(split(comics, comics$character), function(df) {
  list(revenue = df$revenue_usd, units = df$estimated_units)
})
month_leaders <- by_key(function(key) {
  df <- filter(leaders, metric == key) |> arrange(month)
  counts <- count(df, character, sort = TRUE)
  list(names = df$character, tally = counts)
})

calendar_html <- function() {
  dates <- format(sort(unique(comics$month)), "%Y-%m")
  by_year <- split(seq_along(calendar), format(calendar, "%Y"))
  join_markup(vapply(names(by_year), function(y) {
    i <- by_year[[y]]
    leaders_here <- month_leaders$revenue$names[match(format(calendar[i], "%Y-%m"), dates)]
    labels <- ifelse(is.na(leaders_here), "No data", leaders_here)
    dots <- sprintf('<button class="month%s" style="--dot:%s" tabindex="%d" aria-label="%s, %s"></button>',
                    ifelse(is.na(leaders_here), " missing", ""),
                    ifelse(is.na(leaders_here), "transparent", inks[leaders_here]),
                    ifelse(i == 1L, 0L, -1L), month_label(calendar[i]), labels)
    sprintf('<div class="leader-year"><span aria-hidden="true">%s</span>%s</div>',
            y, paste(dots, collapse = ""))
  }, character(1)))
}

window_stats <- lapply(split(windows, windows$window), function(rows) {
  lapply(seq_len(nrow(rows)), function(i) {
    r <- rows[i, ]
    period <- function(a, b, n, value) {
      range <- if (a == b) month_label(a) else paste(month_label(a), "–", month_label(b))
      list(mean = value, count = n, period = range)
    }
    list(before = period(r$start, r$last_before, r$n_before, r$before),
         after = period(r$first_after, r$end, r$n_after, r$after),
         delta = r$delta, change = r$change)
  })
})
names(window_stats)[names(window_stats) == "Inf"] <- "0"

legend_html <- function() {
  labels <- filter(rankings, metric == "revenue")$character
  join_markup(sprintf(paste0('<button data-series="%s" style="--color:%s" ',
                            'aria-pressed="true">%s</button>'), labels, inks[labels], labels))
}
rank_html <- function(key) {
  r <- filter(rankings, metric == key)
  paths <- vapply(r$character, function(s) traces[[s]][[key]]$all, character(1))
  labels <- if (key == "revenue") dollars(r$total) else format(r$total, big.mark = ",", trim = TRUE)
  short <- paste0(if (key == "revenue") "$" else "",
                  ifelse(r$total >= 1e6, sprintf("%.2fM", r$total/1e6), sprintf("%.0fK", r$total/1e3)))
  join_markup(sprintf(paste0(
    '<li data-rank="%s"><button style="--color:%s;--size:%.4f%%" data-character="%s" ',
    'title="%s · %s" aria-label="Explore %s, %s"><span><em>%d</em>%s</span>',
    '<svg viewBox="0 0 180 37" preserveAspectRatio="none" aria-hidden="true">',
    '<path d="%s" transform="translate(0 34) scale(%.8f %.12f)" vector-effect="non-scaling-stroke"/>',
    '</svg><span class="bar"></span><b>%s</b></button></li>'),
    key, inks[r$character], 100*r$total/max(r$total), r$character, r$character, labels,
    r$character, labels, seq_len(nrow(r)), r$character, paths, 180/(length(calendar)-1),
    -30/r$peak, short))
}

effect_html <- function() {
  ticks <- seq(-1.5e6, 1e6, 5e5)
  pos <- function(x) 100*(x + 1.6e6)/2.6e6
  stopifnot(all(pos(estimates$lower) > 0), all(pos(estimates$upper) < 100))
  guides <- sprintf('<i class="guide %s" style="left:%.5f%%"><span>%s</span></i>',
                    ifelse(ticks == 0, "zero", ""), pos(ticks),
                    c("−$1.5M","−$1M","−$500K","$0","$500K","$1M"))
  buttons <- with(estimates, sprintf(paste0(
    '<button class="effect" style="--color:%s" aria-controls="detail" ',
    'aria-label="%s, %s, 95%% interval %s to %s"><span>%s<small>%s</small></span>',
    '<span class="track"><span class="interval" style="left:%.5f%%;width:%.5f%%"></span></span>',
    '<b>%s</b></button>'), inks[character], title, signed_usd(estimate), signed_usd(lower),
    signed_usd(upper), title, month_label(date), pos(lower), pos(upper)-pos(lower), signed_usd(estimate)))
  join_markup(c('<div class="effect-axis" aria-hidden="true">', guides, '</div>', buttons))
}

film_html <- function() {
  df <- arrange(films, desc(gross))
  labels <- escape_html(df$title)
  content <- ifelse(df$release %in% calendar,
    sprintf('<button data-date="%s">%s</button>', df$date, labels),
    sprintf('<span>%s</span>', labels))
  join_markup(sprintf(paste0(
    '<li class="film-row" data-franchise="%s" data-rank-gross="%d" data-order="%s" ',
    'style="--color:%s;--size:%.4f%%" title="%s · %s">%s<time datetime="%s">%s</time>',
    '<span class="bar"></span><b>%s</b></li>'),
    df$character, seq_len(nrow(df)), df$date, inks[df$character], 100*df$gross/max(df$gross),
    labels, dollars(df$gross), content, df$date, format(df$date,"%Y"),
    ifelse(df$gross >= 1e9, sprintf("$%.2fB",df$gross/1e9), sprintf("$%.1fM",df$gross/1e6))))
}

export_story <- function() {
  chart_data <- list(
    months = format(sort(unique(comics$month)), "%Y-%m"), sales = values,
    films = select(films, -release), models = estimates, colors = as.list(inks),
    paths = traces, winners = month_leaders, windows = window_stats
  )
  payload <- jsonlite::toJSON(chart_data, auto_unbox = TRUE, digits = 12, na = "null")
  writeLines(c("// Generated by build.R. Edit analysis.R and R/site.R instead.",
               paste0("const projectData = ", payload, ";")), "docs/data.js", useBytes = TRUE)
  # Emit raw markup for the R-generated controls and figures.
  knitr::opts_knit$set(out.format = "html")
  knitr::knit_patterns$set(knitr::all_patterns$html)
  knitr::knit_hooks$set(inline = function(x) as.character(x))
  on.exit({
    knitr::knit_patterns$restore()
    knitr::knit_hooks$restore()
    knitr::opts_knit$restore()
  })
  page <- knitr::knit(text = readLines("index.Rhtml", encoding = "UTF-8"),
                      quiet = TRUE, envir = environment())
  writeLines(page, "docs/index.html", useBytes = TRUE)
}
