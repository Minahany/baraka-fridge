# Arbiter Hacks V1 — submission text (Theme Track: Rethinking Waste)

This file holds the text submitted with the entry, so the description lives with the code it describes.
Track: **Theme Track, Rethinking Waste**. Repo: https://github.com/Minahany/baraka-fridge · Live: https://minahany.github.io/baraka-fridge/

## Title

Baraka × Fridge — you can't cut food waste you never measured

The Arabic tagline on the site is **«الأكل نعمة.. خلّيها تدوم»**, which means *"Food is a blessing — keep it going."* The English name keeps the × from the Arabic (بركة × تلاجة): a blessing multiplied by a fridge.

## Description

Baraka × Fridge is a plain HTML/CSS/JS web app (Arabic and English, light and dark) that helps a household stop throwing food away. You log what is in your fridge with its weight and expiry date, the app sorts it by what spoils first, and every decision you make ("used it", "threw it", "donated it") is recorded with its weight, food group and price.

**The problem.** Households are the biggest single source of food waste, and most people have no idea how much they throw away or what it costs them. Generic advice does not change behaviour, because there is nothing to see.

**What we built for this hackathon.** Two connected features on top of the existing fridge tracker:

1. **A waste measurement dashboard.** It compares the last four weeks of logged decisions with the four weeks immediately before them (a rolling baseline window), and reports kilograms thrown away, the money that food was worth (the price you typed, otherwise the market price per kilogram, shown with ≈), the CO2e embodied in it (per-kg factors from Poore & Nemecek via Our World in Data), a breakdown per food group, and an eight-week series. Every number is computed from your own decision log; nothing is hard-coded. The number of throw decisions is shown next to every figure, because a lower logged weight on its own is not proof of less waste. If there is not enough history yet, the dashboard says the comparison is preliminary instead of pretending it is finished.
2. **A donate-instead flow.** When an item is about to be thrown away, the app pre-fills a message and offers three routes: a well-known food charity (Egypt and Saudi Arabia lists), a nearby charity found through OpenStreetMap, or a neighbour on WhatsApp (local numbers converted to international format, message pre-written). Confirming the handover removes the item and logs the rescued kilograms, which the dashboard counts as rescued, not wasted.

**How success is measured.** Success is the delta on the dashboard: kilograms thrown away in the last four weeks compared with the user's own baseline, in total and per food group, plus the kilograms rescued through the donate flow. The app shows that delta as a percentage on every headline number.

**What existed before this hackathon window.** The fridge tracker with expiry sorting and used/threw decisions, a 250-recipe library matched to the fridge, a charity directory with OpenStreetMap lookup, an impact page, a waste forecast, and a Gemini recipe assistant behind a Cloudflare Worker. Those were built before 19 December 2026 and are not claimed as hackathon work.

**What was added on 19 December 2026** (the commits are dated accordingly): the measurement dashboard (`js/pages/measure.js`, `css/measure.css`), the donate-instead flow (`js/rescue.js`), the donate button in the fridge, the two tabs on the impact page, a `?lang=en` link, social preview metadata, a "before / after" section on the About page, honest wording about estimates and about what leaves the device, and the tests (`tests/measure-rescue.mjs`).

**Built with.** Vanilla JavaScript, HTML, CSS (no framework, no build step, no dependencies), localStorage for data, OpenStreetMap Overpass API for nearby charities, GitHub Pages for hosting. Optional AI assistant: Gemini via a Cloudflare Worker, with a fallback when the model is busy.

**Limits we are honest about.** Market prices and CO2 factors are published averages, not measurements of your own food, and the app labels them as estimates. Per-piece weights and the meal conversion are our own estimates. The 1.05 billion tonne UNEP figure includes inedible parts, and about 60% of food waste is household while the rest is food service and retail. A sample dataset can be switched on to demonstrate the dashboard; it is generated in memory, labelled on screen, and never mixed with the user's log. There is no real-user data yet. Data stays in the browser, with one exception: the recipe assistant sends the names of the food in your fridge through the project's Cloudflare Worker to Gemini, and the footer says so.

## Theme paragraph (Rethinking Waste)

Household food waste is one of the few environmental problems where the cheapest fix is information: most of the 1.05 billion tonnes of food wasted in 2022 (UNEP Food Waste Index 2024) was bought, carried home, and then quietly thrown away by people who never saw the cost. Baraka × Fridge attacks that blindness directly. It turns every day-to-day decision about a fridge item into a recorded event with a weight, a food group and a price, then reports it back as a baseline-versus-now comparison: kilograms, money and CO2, overall and per food group, with the number of logged decisions shown so the comparison cannot flatter itself. Waste becomes a number a household can watch fall, and the same log powers the alternative to throwing food away: a one-tap donate flow to a charity, a nearby organisation or a neighbour that counts the rescued kilograms instead of the lost ones. We measure success as the reduction against each user's own baseline plus the kilograms rescued, not as engagement: the target is a smaller number every four weeks.

## Built-with tags

HTML · CSS · JavaScript · GitHub Pages · OpenStreetMap · Gemini API (optional assistant, disclosed)

## Disclosure line

> The fridge tracker, recipe library, charity directory, impact page, waste forecast and the Gemini assistant were built before this hackathon. The measurement dashboard, the donate-instead flow and the improvements listed above are new work from 19 December 2026, committed with that date.
