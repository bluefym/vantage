# Seed files

| File | Loaded by | Owns |
| --- | --- | --- |
| `catalogue.json` | `npm run db:seed` | `skill_catalogue`, `target_roles`, `role_requirements` |
| `certification_catalogue.csv` | `npm run db:seed:certifications` | `certification_catalogue` |
| `project_catalogue.csv` | `npm run db:seed:projects` | `project_catalogue`, `project_catalogue_skills` |

## Course and certification catalogue

Every course or certification a student sees is a row in `certification_catalogue.csv`. Nothing is generated at run time, and Lyra never chooses or names an entry. A person on the Vantage team reviews the file before it is loaded.

### Review

`certification_catalogue.review.json` records who reviewed the file and when:

```json
{ "reviewed": true, "reviewed_by": "Name", "reviewed_on": "YYYY-MM-DD" }
```

The seeder refuses the file until all three are set. The reviewer opens each link and confirms the provider, title, price, certificate type, level and hours. Set `reviewed` back to `false` whenever rows change, until someone has checked them.

For local development only, `npm run db:seed:certifications -- --allow-unreviewed` skips this check.

### Columns

| Column | Meaning |
| --- | --- |
| `skill` | Skill slug from `catalogue.json` |
| `provider`, `title` | As the provider writes them. Together with `skill`, they identify the row. |
| `url` | The provider's own page, starting with `https://` |
| `pricing` | `free`, `paid`, or `freemium` (free to start, with a paid part) |
| `price_text` | `Free`, or the price as stated. When a price varies or is not published, say so. |
| `certificate_type` | `none`, `completion`, `verified` or `accredited`. Use `accredited` only when the provider names the accrediting body. |
| `level` | `beginner`, `intermediate` or `advanced` |
| `estimated_hours` | Whole hours as stated by the provider. Leave blank if none are stated. |
| `last_verified_at` | The date the link and details were last checked (YYYY-MM-DD) |
| `is_active` | `true` or `false` |

### Add an entry

1. Open the page and check that it loads and that the course is still offered.
2. Add a row with today's date in `last_verified_at`.
3. Have it reviewed, then update the review file.
4. Run `npm run db:seed:certifications` in `server/`.

### Retire an entry

Set `is_active` to `false`, or delete the row, then run the seeder. The database row is kept but no longer recommended. Students already enrolled still see it in their learning list, without a link. Changing a title or provider retires the old entry and adds a new one.

### Links

Use plain provider links. The seeder refuses affiliate, referral and tracking parameters. If a provider can only be reached through an affiliate link, do not add it; list it below.

Providers left out because they need an affiliate link: none.

### To do

Skills without a reviewed option: none. All 40 skills have at least one free and one paid option.

For the reviewer, from the link check on 2026-12-18:

- Certificate type: the pages checked for Kaggle and Cisco Networking Academy did not state it. `completion` still needs confirming on those rows.
- Prices: exam prices for CompTIA, PCAP, AWS, Terraform, PortSwigger and Salesforce were not found on the pages checked, so `price_text` points to the provider. Coursera prices vary by region.
- Incident response: the only free option is a NIST publication, not a course.

## Project catalogue

Every project a student is recommended is a row in `project_catalogue.csv`. Nothing is generated at run time, and Lyra never chooses, names or describes a project. Projects that students add themselves stay in their own list and never enter this file.

### Review

`project_catalogue.review.json` works like the course review file. A person on the Vantage team sets `reviewed`, `reviewed_by` and `reviewed_on`, and the seeder refuses the file until all three are set. The same reviewer is responsible for the licence terms. For each row they:

1. Open the link, and confirm the title, source and summary.
2. Read the source's licence, and confirm that `licence_note` matches it and allows linking to the brief.
3. Confirm the level, hours and skill weights.

Set `reviewed` back to `false` whenever rows change, until someone has checked them. For local development only, `npm run db:seed:projects -- --allow-unreviewed` skips this check.

### Columns

| Column | Meaning |
| --- | --- |
| `title`, `source` | As the source writes them. Together they identify the row. `source` is shown beside the link. |
| `summary` | One or two sentences in our own words. Do not copy the brief. |
| `level` | `beginner`, `intermediate` or `advanced` |
| `estimated_hours` | Whole hours. Use the source's figure if it states one, otherwise an estimate. |
| `url` | The brief, starting with `https://`. May be blank. No affiliate, referral or tracking links. |
| `licence_note` | The licence, and what it allows |
| `skills` | Skill names from `catalogue.json`, separated by semicolons, each with a weight from 0 to 1 for how much of the project practises it: `SQL:1;Git:0.3` |
| `last_verified_at` | The date the link and licence were last checked (YYYY-MM-DD) |

### Add a project

1. Choose a publicly available brief whose licence allows it to be reused or linked to.
2. Add a row with the licence and today's date.
3. Have it reviewed, then update the review file.
4. Run `npm run db:seed:projects` in `server/`.

### Retire a project

Delete the row and run the seeder. The database row is kept with `is_active = 0` and is no longer recommended. Students who already have it keep it in My projects, with its evidence. Changing a title or source retires the old project and adds a new one.

### To do

TODO: no reviewed project with clear reuse terms was found for these skills. Their sections show an empty state until one is added.

- Experiment design
- MongoDB
- Tableau

For the reviewer, from the link check on 2026-12-19:

- Hours: most sources state none, so nearly all `estimated_hours` values are estimates. MITRE states about 4 hours for its training.
- Skill weights and some levels are editorial judgements.
- CISA: the page does not state reuse terms. The note treats it as a US government publication.
- HashiCorp: the tutorial repository uses the Business Source License, so the row only links to the tutorial.
- The Odin Project, Beej's guide and The Missing Semester use non-commercial licences. The rows only link to them.
- Inventory Application uses PostgreSQL in its brief.
- roadmap.sh projects were left out because its licence limits use to personal use and sharing links.
