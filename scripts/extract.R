# Recover plotted observations from the R Markdown archive, not the raw issue files.
# The original traces supply dates and grosses. The lookup adds film titles only.
extract_archive <- function(directory = "docs") {
  archive <- readLines(file.path(directory, "report.html"), warn = FALSE, encoding = "UTF-8")
  widgets <- grep('^<script type="application/json" data-for=', archive, value = TRUE)
  stopifnot(length(widgets) == 3L)

  traces <- function(widget) {
    payload <- sub("</script>$", "", sub("^<script[^>]+>", "", widget))
    series <- jsonlite::fromJSON(payload, simplifyVector = FALSE)$x$data
    frames <- lapply(series, function(s) {
      if (is.null(s$name)) return(NULL)
      stopifnot(length(s$x) == length(s$y))
      data.frame(date = unlist(s$x), character = sub("^Hulk Franchise$", "Hulk", s$name),
                 value = unlist(s$y))
    })
    do.call(rbind, frames)
  }
  movies <- traces(widgets[1])
  revenue <- traces(widgets[2])
  units <- traces(widgets[3])
  keys <- c("date", "character")
  stopifnot(identical(revenue[keys], units[keys]), !anyDuplicated(revenue[keys]))

  sales <- data.frame(month = substr(revenue$date, 1, 7), character = revenue$character,
                      revenue_usd = sprintf("%.2f", revenue$value),
                      estimated_units = as.integer(units$value))
  sales <- sales[order(sales$month, match(sales$character, unique(sales$character))), ]
  lookup <- read.csv("R/film-titles.csv", colClasses = "character")
  movies <- movies[order(movies$date), ]
  stopifnot(identical(lookup$date, movies$date),
            identical(lookup$character, movies$character), nrow(lookup) == 25L)
  films <- transform(lookup, gross = sprintf("%.0f", movies$value))
  stopifnot(nrow(sales) == 1365L, !anyNA(sales), !anyNA(films))
  for (file in c("comic-sales.csv", "films.csv")) {
    data <- if (file == "films.csv") films else sales
    stopifnot(!any(grepl(",", unlist(data))))
    write.csv(data, file.path(directory, file), quote = FALSE, row.names = FALSE)
  }

  # Return the archive’s series colors for comparison with the website key.
  raw <- sub("</script>$", "", sub("^<script[^>]+>", "", widgets[2]))
  traces <- jsonlite::fromJSON(raw, simplifyVector = FALSE)$x$data
  named <- Filter(function(x) !is.null(x$name), traces)
  colors <- vapply(named, function(x) {
    channels <- as.numeric(strsplit(gsub("[^0-9,]", "", x$line$color), ",")[[1]])
    rgb(channels[1], channels[2], channels[3], maxColorValue = 255)
  }, character(1))
  names(colors) <- sub("^Hulk Franchise$", "Hulk", vapply(named, function(x) x$name, character(1)))
  colors
}
