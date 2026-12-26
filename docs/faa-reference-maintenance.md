# FAA Reference Inventory and Review

## Where to Update a Reference

- `src/app/official-references.ts` holds shared publication editions and official link builders. `src/app/reference-library.ts` adds descriptions, audiences, and related links; it also owns references used only in the library. `reference-library-regulations.ts` owns the library’s eCFR section list. Keep one canonical metadata record per edition and use the shared record for titles, identifiers, and links.
- An issue date or a link on a downloads page does **not** establish an effective date. Retain the precision the issuer provides: year, month, or exact day. A verification entry records the review date and exact official evidence. Leave it unset if the source or its content could not be checked. A date on a PDF cover verifies the edition or date shown, not whether that edition is still current.
- The three airplane guides use links to the specific applicable ACS editions. The Reference Library links separately to the Flight Instructor Instrument PTS. The guides cover ASEL and AMEL pathways as applicable; a task reference is not proof a task applies to every class, rating, or applicant. Check the test tables, task applicability and abbreviations in the actual standard. A PTS is not an alternate edition of an ACS.
- eCFR regulation, ACS/PTS certification standard, AC/handbook guidance, Chief Counsel interpretation, and examiner commentary serve different purposes. Do not promote guidance, illustrative examples, or DPERyan.com scheduling policies to regulatory requirements.

## What Each Date Means

| Date | Where to maintain it | When to update it |
| --- | --- | --- |
| Publication issue or effective date | `issuedDate` and `effectiveDate` on the publication record | When authoritative evidence establishes the specific edition’s issue or applicable effective date. Do not substitute an issue date for an unknown effective date. |
| Individual reference verification | `verification.date`, `source`, and optional `status` on the publication record | After checking the official source for that edition. This is not a review of any website requirements. |
| Targeted provision or passage check | `targetedReferenceChecks` in `src/app/official-references.ts` | After checking the specified provisions or passages. Include the current reference link, the actual source consulted, and the exact scope. Checking the text in an annual CFR edition does not verify the live eCFR. |
| Website content revision | `revisedOn` in `src/app/reference-review.ts` | When the website content is revised; this can change without any new source verification. The existing shared guide edition date is also used in print and feedback. |
| Requirements last verified | `requirementsReview.verifiedOn` and `evidence` in `guideReviews` or `checklistReviews` | After all substantive requirements and pathways for that specific guide or checklist have been cross-checked. Record the sources, scope, and findings in the cited audit. Use the service ID for a standalone checklist or `foreign`, `foreign-canada`, and `foreign-easa` for the three separately reviewed foreign pathways. If a substantive edit invalidates a previous verification, remove the displayed verification until it is rechecked. |
| Library audit / comprehensive review | `libraryReview` in `src/app/reference-review.ts` | Record a partial audit with its scope and limitations. Set `comprehensiveReview` only after the Library’s in-scope references have been reviewed against authoritative sources and exceptions have been resolved. |

The December 26, 2026 audit was partial. It does not establish a comprehensive Library review or comprehensive verification of a guide or checklist. Builds, deploys, refreshes, and broken-link checks never change any of these records.

See the [consolidated baseline audit](faa-baseline-audit.md) for source comparisons, limitations, and recommendations, and the [targeted correction record](faa-targeted-corrections.md) for changes applied afterward. The public Library displays the latest recorded Library review date as “References Last Reviewed,” with a note that selected references are reviewed. The underlying audit and verification metadata still distinguish targeted checks, partial audits, and comprehensive reviews.

## Update Workflow

1. Identify the affected ID and run the impact report. It lists the actual guide section anchors, administrative checklists and steps, Digest observations, Library entries, and page/source locations. Use the JSON output for an exportable review list.

   ```sh
   node scripts/reference-inventory.cjs ac-61-65
   node scripts/reference-inventory.cjs section-61-43 section-61-49
   node scripts/reference-inventory.cjs --json > /tmp/dperyan-faa-inventory.json
   node scripts/reference-inventory.cjs --check-links ac-61-65 private-pilot-acs
   node scripts/reference-inventory.cjs --check-links
   node scripts/reference-inventory.cjs --validate
   ```

   The report reads the same structured data as the site. It associates direct links, PDF and chapter links, and recognized plain-text citations, and adds explicit dependencies for unlinked process copy. Treat text and numeric matches as **review candidates**. This is not a legal dependency analyzer: when adding prose that relies on a publication without citing it, add an editorial dependency to the report. Review shared modules, applicant emails, and booking copy when a procedural change reaches them.

2. Open the official landing page *and* the actual edition. Record its title, identifier/revision, publication date, separately stated effective date, applicability, and official evidence for status. Check amendments, corrections, change pages, addenda and cancellation notices. For legal interpretations, verify the facts and the underlying regulation’s current text; a reachable letter does not establish that its conclusion still applies. For ACs, check the active/cancelled listing. For Orders and Notices, confirm the current DRS version and relevant paragraph, not just a working DRS shell. For regulations, check the current eCFR text and applicable effective-date or transition provisions.
3. If a replacement is future-effective, keep the existing edition linked from the guides until the applicable effective date **and** the content review are complete. Record the replacement under a distinct edition key if needed; mark it future-effective only with evidence. Do not repoint quoted Appendix A examples, specific ACS element IDs, or page-numbered PDF links until those references have been checked against the replacement. Do not rewrite requirements based on a link change alone.
4. Review each affected section with Ryan. Confirm cross-references, scope, pathway logic, exact quotations, and applicant implications. Apply agreed substantive corrections separately and preserve guide and checklist IDs, stored progress, and the existing appointment workflow. Record unresolved cases rather than guessing.
5. Run `--validate`, the Reference Library and Digest regression scripts, TypeScript, and the production build. The web-delivery regression checks that each prerendered guide links to its own airplane ACS and the shared endorsement edition. Only publish after review and approval.

The link checker uses HTTPS requests to official domains, follows redirects, and reports unavailable or access-blocked results separately from HTTP 404/410. It never updates verification records. A reachable URL can still be a portal shell, serve a different edition, or contain superseded guidance; manually inspect the content.

## Audit Findings — December 26, 2026

### Checked Against Official Sources

| Publication | Finding and affected content |
| --- | --- |
| Airplane ACS | The [FAA ACS directory](https://www.faa.gov/training_testing/testing/acs) and the corresponding PDFs identify **FAA-S-ACS-6C** (Private), **7B** (Commercial), **8C** (Instrument Rating – Airplane), and **25** (Flight Instructor – Airplane), issued November 2023 and effective May 31, 2024. The military competence entry is **FAA-S-ACS-12**, effective September 15, 2018. Impacts: the rating guides, Digest task citations, military checklist, and Library. |
| Instructor Instrument PTS | The [FAA PTS directory](https://www.faa.gov/training_testing/testing/test_standards) and PDF identify **FAA-S-8081-9E** for Flight Instructor Instrument – Airplane and Helicopter, effective May 31, 2024. It is distinct from FAA-S-ACS-8C. The Library now provides the direct PTS link. |
| Selected Digest ACS citations | Sampled Private taxi planning/markings, ground effect and navigation; Instrument holding, loss of communications and one-engine-inoperative approach; and Commercial power-off 180° against the PDFs. The sampled elements match the cited subjects. This is not a validation of every Digest task, element, or class tag. |
| Endorsements and inoperative equipment | FAA lists **AC 61-65K** (November 14, 2025) and **AC 91-67A** (October 16, 2023) as active. Spot-checked Appendix A, including A.1, A.44 and A.86. Confirmed that PDF page 24 of AC 91-67A contains paragraph 4.2.2 (Deactivation); review paragraph 4.2.3 separately for placarding. |
| Foreign conversion and test authorization | Opened **AC 61-135A Change 1** (November 12, 2024), the **FAA–EASA TIP-L** copy with May 18, 2021 entry into force, and the **FAA Airman Knowledge Testing Matrix** dated September 25, 2026. The matrix lists PFB and IFB for the specified bilateral test pathways. This does not establish that either test authorizes every conversion or that the DRS procedure and these PDF copies are the latest in force. |
| Handbooks | The FAA handbook directory lists the cataloged PHAK, AFH, IFH, IPH, Aviation Instructor’s Handbook, Risk Management Handbook, and **Aviation Weather Handbook FAA-H-8083-28B** editions. The Instrument Guide and Digest now use the same FAA directory link for the weather handbook as the Reference Library. Check addenda separately before revising derived content. |

### Substantive Items for Ryan to Review

| Priority | Issue and proposed next step | Sections to review |
| --- | --- | --- |
| Addressed in targeted follow-up | **FAQ FOI authorization was too narrow.** The FAQ now separates initial FOI authorization options, exemptions under § 61.183(e), initial FIA authorization, and retests. | FAQ endorsements reference; Ground Instructor checklist. |
| High | **Instrument preparation dates can be confused.** AC 61-65K A.44 uses a test-date formulation, while sample A.1 uses the month of application. The Instrument Guide flags this difference. Verify the current text of § 61.39(a)(6) and the separate recent instrument training requirement under § 61.65 before editing the caution or any sample wording. | Instrument Guide endorsements and eligibility; shared samples; FAQ endorsements. |
| High | **Foreign-pilot conversion details depend on the current authority and pathway.** Validate DRS 8900.1 Vol. 5, Ch. 2, Sec. 23 paragraphs, Annex 3, any newer bilateral change, application form/IACRA split, and acceptance of alternate knowledge test reports or an IRA within the stated time window. The DRS link responded, but the current paragraph text and supersession history were not verified. | Canadian and EU conversion checklists; § 61.75 checklist; Library links for the matrix, form, and foreign verification. |
| High | **Remote Technology eligibility was not independently confirmed.** The site already limits RT to selected services and requires IACRA and FAA eligibility. Confirm the active FAA authority, individual authorization, documentation, and service-specific exceptions before adjusting eligibility or describing it as generally available. | Homepage service labels and administrative checklists, scheduling, FAQ and applicant communications. |
| Review | **Aeronautical experience, retests, and aircraft airworthiness.** Confirm § 61.43(f) credit versus § 61.49 retest prerequisites, day/month measuring points for training windows, applicable § 61.109/61.65/61.129 and Part 141 pathways, and maintenance authority/recordkeeping under Parts 43 and 91. Verify commercial instrument training and solo versus duties-of-PIC interpretations against the current rule and facts. The eCFR access redirect prevented direct verification in this environment. No eligibility, credit, aircraft, or retest wording was substantively changed. | All three guides, retest FAQ and intake, administrative limitation removals, Airworthiness Library and Digest observations. |

Use the inventory by ID to expand each row to individual sections. Individual legal interpretations, active DRS orders/notices, current eCFR content, the current AIM edition, additional ACs and service-specific IACRA instructions were not comprehensively verified. Do not infer their status from an HTTP response. The broad link pass found no confirmed HTTP 404/410 among the then-inventoried official links; many responses were inconclusive, including eCFR access interstitials and restricted registry/NOTAM endpoints.
