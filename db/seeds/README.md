# Seed files

| File | Loaded by | Owns |
| --- | --- | --- |
| `catalogue.json` | `npm run db:seed` | `skill_catalogue`, `target_roles`, `role_requirements` |
| `certification_catalogue.csv` | `npm run db:seed:certifications` | `certification_catalogue` |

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
