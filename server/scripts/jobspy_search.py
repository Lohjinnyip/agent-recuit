"""Run one JobSpy search and print the results as JSON on stdout.

Called by server/src/services/jobspy.js through `uv run --with python-jobspy`.
Usage: python jobspy_search.py '{"search_term": "...", "location": "...", ...}'
"""
import json
import sys

from jobspy import scrape_jobs

args = json.loads(sys.argv[1])

jobs = scrape_jobs(
    site_name=args.get("sites", ["linkedin", "indeed"]),
    search_term=args["search_term"],
    location=args.get("location", "Kuala Lumpur, Malaysia"),
    country_indeed=args.get("country_indeed", "malaysia"),
    results_wanted=args.get("results_wanted", 15),
    hours_old=args.get("hours_old", 24 * 14),
    linkedin_fetch_description=True,
    description_format="markdown",
    verbose=0,
)

# to_json handles NaN / dates; parse back so we emit one clean JSON document.
print(json.dumps(json.loads(jobs.to_json(orient="records", date_format="iso"))))
