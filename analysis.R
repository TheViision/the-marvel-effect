# The Marvel Effect | Rebuild from the two published CSV tables.
# Source this script from the RStudio project, or next to the CSVs.
## ---- packages ----
library(dplyr)
library(tidyr)
library(ggplot2)

## ---- read-data ----
data_dir <- if (file.exists("docs/comic-sales.csv")) "docs" else "."
comics <- read.csv(file.path(data_dir, "comic-sales.csv")) |>
  mutate(month = as.Date(paste0(month, "-01"))) |>
  arrange(month)
films <- read.csv(file.path(data_dir, "films.csv")) |>
  mutate(date = as.Date(date), release = as.Date(format(date, "%Y-%m-01")))

calendar <- seq(min(comics$month), max(comics$month), by = "month")
missing_months <- calendar[!calendar %in% comics$month]
stopifnot(nrow(comics) == 1365L, nrow(films) == 25L,
          !anyDuplicated(comics[c("month", "character")]),
          !anyNA(comics), all(table(comics$character) == 91L),
          identical(missing_months, as.Date("2017-03-01")))

## ---- palette ----
# Colors in trace order from the original R/Plotly report. For traces 11-15
# Plotly reused 1-5, so those five use distinct shades of the original hue.
inks <- c(
  "Ant-Man" = "#FF7F0E",         "Black Panther" = "#2CA02C",
  "Spider-Man" = "#D62728",      "Captain Marvel" = "#9467BD",
  "Iron Man" = "#8C564B",        "Captain America" = "#E377C2",
  "Hulk" = "#7F7F7F",            "Avengers" = "#BCBD22",
  "Thor" = "#17BECF",            "Doctor Strange" = "#1F77B4",
  "Venom" = "#B84D00",          "Hawkeye" = "#006951",
  "Sentry" = "#871442",         "Nova" = "#49319A",
  "Silver Surfer" = "#BB9482"
)
stopifnot(!anyDuplicated(inks), setequal(names(inks), comics$character),
          all(films$character %in% names(inks)))

## ---- leaders ----
observations <- comics |>
  rename(revenue = revenue_usd, units = estimated_units) |>
  pivot_longer(c(revenue, units), names_to = "metric", values_to = "amount")

leaders <- observations |>
  group_by(metric, month) |>
  slice_max(amount, n = 1, with_ties = TRUE) |>
  ungroup()
# No ties in these data. Do not silently break future ties.
stopifnot(nrow(leaders) == 2 * n_distinct(comics$month))

rankings <- observations |>
  group_by(metric, character) |>
  summarise(total = sum(amount), peak = max(amount),
            peak_month = month[which.max(amount)], .groups = "drop") |>
  arrange(metric, desc(total))

## ---- calendar-plot ----
monthly_winners <- leaders |>
  filter(metric == "revenue") |>
  complete(month = calendar) |>
  mutate(year = format(month, "%Y"),
         month_name = factor(format(month, "%m"), sprintf("%02d", 1:12),
                             labels = month.abb))

leader_plot <- ggplot(monthly_winners, aes(month_name, year)) +
  geom_point(aes(colour = character), size = 5, na.rm = TRUE) +
  scale_colour_manual(values = inks, na.value = "#E0E0E0",
                      na.translate = FALSE) +
  geom_point(data = filter(monthly_winners, is.na(character)),
             shape = 1, size = 5, colour = "grey55") +
  scale_y_discrete(limits = rev(unique(monthly_winners$year))) +
  labs(x = NULL, y = NULL, colour = NULL,
       caption = "The empty circle marks March 2017. Records end in August 2019.") +
  theme_minimal(base_size = 12) +
  theme(panel.grid = element_blank(), legend.position = "bottom")

## ---- trajectories ----
# Complete the calendar before drawing. NA creates a break; zero stays on the axis.
series <- observations |>
  complete(character, metric, month = calendar) |>
  arrange(metric, character, month)
trends_plot <- ggplot(filter(series, metric == "revenue"),
                      aes(month, amount, colour = character)) +
  geom_line(linewidth = 0.65, na.rm = TRUE) +
  facet_wrap(~character, ncol = 3, scales = "free_y") +
  scale_colour_manual(values = inks, guide = "none") +
  scale_y_continuous(labels = scales::label_dollar(scale_cut = scales::cut_short_scale()),
                     limits = c(0, NA), n.breaks = 3) +
  scale_x_date(date_breaks = "3 years", date_labels = "%Y") +
  labs(x = NULL, y = "Monthly comic revenue (USD)") +
  theme_minimal(base_size = 11) +
  theme(panel.grid.minor = element_blank(), panel.grid.major.x = element_blank(),
        strip.text = element_text(face = "bold", hjust = 0),
        panel.spacing = grid::unit(1.2, "lines"))

## ---- windows ----
# Set the calendar month containing the premiere to zero.
cases <- films |>
  filter(release %in% as.Date(c("2015-05-01", "2017-07-01", "2019-04-01"))) |>
  arrange(date)
month_number <- function(x) {
  12L * as.integer(format(x, "%Y")) + as.integer(format(x, "%m"))
}
events <- inner_join(cases, comics, by = "character", relationship = "many-to-many") |>
  mutate(offset = month_number(month) - month_number(release))

compare_periods <- function(width) {
  events |>
    filter(offset >= -width, offset < width) |>
    group_by(date, character, title) |>
    summarise(before = mean(revenue_usd[offset < 0]),
              after = mean(revenue_usd[offset >= 0]),
              start = min(month), last_before = max(month[offset < 0]),
              first_after = min(month[offset >= 0]), end = max(month),
              n_before = sum(offset < 0), n_after = sum(offset >= 0),
              .groups = "drop") |>
    mutate(window = width, delta = after - before, change = delta / before)
}
windows <- bind_rows(lapply(c(1, 3, Inf), compare_periods))
stopifnot(all(with(filter(windows, is.finite(window)),
                   n_before == window & n_after == window)))

## ---- windows-plot ----
comparisons <- windows |>
  mutate(period = factor(window, levels = c(1, 3, Inf),
                         labels = c("One month", "Three months", "Full study")),
         film = factor(sub(".*: ", "", title), levels = c("Endgame", "Homecoming", "Age of Ultron")))
arrows_plot <- ggplot(comparisons, aes(y = film)) +
  geom_vline(xintercept = 0, colour = "grey55") +
  geom_segment(aes(x = 0, xend = delta, yend = film, colour = character),
               linewidth = 1.1, arrow = grid::arrow(length = grid::unit(1.8, "mm"), type = "closed")) +
  scale_colour_manual(values = inks, guide = "none") +
  scale_x_continuous(labels = scales::label_dollar(scale = 1e-6, suffix = "M", accuracy = 0.1),
                     breaks = c(-1e6, 0, 0.5e6), limits = c(-1.5e6, 0.8e6)) +
  facet_wrap(~period, nrow = 1) +
  labs(x = "Change in average monthly comic revenue", y = NULL) +
  theme_minimal(base_size = 11) +
  theme(panel.grid.minor = element_blank(), panel.grid.major.y = element_blank())

## ---- regression ----
# Each fitted interaction compares the featured group with the other 14 pooled.
# Restricting to positive revenue reproduces the archived model tables.
fit_release <- function(subject, cutoff) {
  model_data <- comics |>
    filter(revenue_usd > 0) |>
    mutate(featured = as.integer(character == subject),
           post = as.integer(month >= cutoff))
  lm(revenue_usd ~ featured * post, data = model_data)
}
fits <- Map(fit_release, cases$character, cases$release)
names(fits) <- cases$title

## ---- estimates ----
model_summary <- function(fit) {
  coefficients <- coef(summary(fit))
  effect <- coefficients["featured:post", ]
  cells <- with(model.frame(fit), tapply(revenue_usd, list(featured, post), mean))
  interval <- confint(fit, "featured:post", level = 0.95)
  stopifnot(abs((cells[2,2] - cells[2,1]) - (cells[1,2] - cells[1,1]) - effect[1]) < 1e-6)
  tibble(n = nobs(fit), estimate = unname(effect[1]), se = unname(effect[2]),
         lower = interval[1], upper = interval[2], r2 = summary(fit)$r.squared,
         before = cells[2,1], after = cells[2,2],
         comparisonBefore = cells[1,1], comparisonAfter = cells[1,2])
}
estimates <- bind_cols(select(cases, date, title, character), bind_rows(lapply(fits, model_summary)))
stopifnot(all(estimates$n == 929L),
          all(abs(estimates$estimate - c(-1244180, 571372.5, -700816)) < 0.51),
          all(abs(estimates$se - c(104372.5, 112998.6, 241406.6)) < 0.051),
          all(round(estimates$r2, 3) == c(.326, .327, .221)))

## ---- estimates-plot ----
model_plot <- ggplot(estimates, aes(x = estimate, y = reorder(title, -as.numeric(date)),
                                    colour = character)) +
  geom_vline(xintercept = 0, colour = "grey55") +
  geom_segment(aes(x = lower, xend = upper, yend = reorder(title, -as.numeric(date))),
               linewidth = 1.1) +
  geom_point(size = 3.8) +
  scale_colour_manual(values = inks, guide = "none") +
  scale_x_continuous(labels = scales::label_dollar(scale = 1e-6, suffix = "M", accuracy = 0.1)) +
  labs(x = "Relative change per month, with 95% confidence intervals", y = NULL) +
  theme_minimal(base_size = 11) +
  theme(panel.grid.minor = element_blank(), panel.grid.major.y = element_blank())

## ---- films-plot ----
box_office_plot <- ggplot(films, aes(gross, reorder(title, gross), fill = character)) +
  geom_col(width = 0.64) +
  scale_fill_manual(values = inks, guide = "none") +
  scale_x_continuous(labels = scales::label_dollar(scale = 1e-9, suffix = "B"),
                     expand = expansion(mult = c(0, 0.03))) +
  labs(x = "Worldwide box office (USD)", y = NULL) +
  theme_minimal(base_size = 10) +
  theme(panel.grid.major.y = element_blank(), panel.grid.minor = element_blank())

## ---- display ----
if (interactive()) {
  print(leader_plot)
  print(trends_plot)
  print(arrows_plot)
  print(model_plot)
  print(box_office_plot)
}
