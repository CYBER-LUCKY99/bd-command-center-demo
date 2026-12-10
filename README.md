# BD Command Center · public demo

**Live demo:** https://cyber-lucky99.github.io/bd-command-center-demo  
**Slides:** https://cyber-lucky99.github.io/bd-command-center-demo/deck (arrow keys to move)  
**30-second tour:** [docs/demo-tour.mp4](docs/demo-tour.mp4)


https://github.com/user-attachments/assets/f6a1c62d-0d77-4ee1-94f9-d878a2d181e2



A business-development command center I built during my Fall 2026 internship at RoboForce, rebuilt here on sample data so anyone can click around. Every company, person, deal and number in this repo is invented.

## What the real one did

At RoboForce the BD team worked from one page with seven tabs:

| Tab | What it showed | Where the data came from |
|---|---|---|
| Highlights | Top robotics news and why it matters, competitor moves, upcoming events, pipeline at a glance | AI research agent (twice a week) + live CRM |
| Pipeline | Funnel, value and count by stage, open pipeline by vertical, every deal with its latest note | Live SQL queries on HubSpot through MCP |
| Events | Trade shows and meetups scored 0–100 on fit, with team RSVPs | Weekly research agent + rows saved on the page |
| News & congrats | Per-account news, flagged risks and a drafted congrats note | Weekly research agent |
| Competitors | Every company competing on the same work, by threat level | Weekly research agent |
| ICP | Target accounts in three tiers, checked live against the CRM | Morning refresh agent + live CRM |
| ROI | A customer ROI model across 14 use cases, sized for every open deal | Hand-built model + CRM fields |

Behind it, scheduled AI agents ran every morning before anyone logged in: sync the team tracker with HubSpot both ways, research events, news, competitors and ICP accounts, size every open deal, and enrich empty CRM fields without ever overwriting what a person typed. A daily health check flagged any job that failed.

## What this demo is

- One static page: `index.html`, `app.js`, `data.js`, `setup.js`. No build step, no framework, no dependencies.
- Opens with a setup flow: load a HubSpot deals export (CSV), paste a table, or keep the sample data; name your company; add your competitors. Everything stays in your browser.
- `data.js` holds the sample dataset in the same shape the live queries returned.
- Everything interactive works: stage and vertical filters, sortable and searchable deal table, account cards, the ROI calculator, dark mode.

The live version is not open-sourceable (it ran on a private CRM), so this is a faithful rebuild of the front end on fake data.

## Run it locally

Open `index.html` in a browser. That's it.

## Deploy your own

Fork, then Settings → Pages → Deploy from branch → `main` / root.

## Skills this project used

HubSpot CRM administration and migration · SQL on CRM data · MCP connectors · scheduled AI agents · JavaScript and CSS without a framework · financial modeling (ROI and opportunity sizing) · competitive and ICP research · buy-vs-build evaluation of five sales-tech vendors.

---

Sujas Nahar · [LinkedIn](https://www.linkedin.com/in/sujasnahar18) · sujasnahar09@gmail.com
