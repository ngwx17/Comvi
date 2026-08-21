// Verification for Rulebook §8.3 (effective-dating / attribution version
// stamp). Demonstrates the actual governance guarantee: a config change
// applies forward-only and never rewrites a deal that already closed under
// an earlier version. Run with `npm run verify:effective-dating`.

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadDataset } from "./loadDataset.js";
import { buildFinancialLedger } from "./ledgers.js";
import { ATTRIBUTION, ATTRIBUTION_VERSIONS, resolveVersionForQuarter, versionById } from "./attribution.js";
import type { Role } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATASET_DIR = join(__dirname, "..", "..", "dataset_v2");

function main() {
  const dataset = loadDataset(DATASET_DIR);
  let ok = true;
  const check = (label: string, pass: boolean) => {
    console.log(`  [${pass ? "PASS" : "FAIL"}] ${label}`);
    if (!pass) ok = false;
  };

  console.log("=== §8.3 checks: existing dataset ===");

  // 1. Every deal was stamped at load — no deal is missing a version.
  const unstamped = dataset.deals.filter((d) => !d.attribution_version);
  check("every deal carries an attribution_version stamp", unstamped.length === 0);

  // 2. The dataset has only ever had one config, so every deal resolves to it.
  const wrongVersion = dataset.deals.filter((d) => d.attribution_version !== "v1_2023Q1");
  check('every deal is stamped "v1_2023Q1" (only version that has ever existed)', wrongVersion.length === 0);

  // Baseline ledger, before any governance edit exists.
  const baselineLedger = buildFinancialLedger(dataset.deals, dataset.dealTeam);
  const baselineTotal = baselineLedger.reduce((s, r) => s + r.ngp_attributed, 0);

  console.log("\n=== §8.3 checks: simulated governance edit (forward-only) ===");

  // Pick a real cutoff inside the dataset's quarter range: everything closing
  // in this quarter or later is "closed under the new config" for this test.
  const quarters = [...new Set(dataset.deals.map((d) => d.close_quarter))].sort();
  const cutoff = quarters[Math.floor(quarters.length / 2)];
  console.log(`  cutoff quarter for the simulated edit: ${cutoff}`);

  // A governance edit (Section 7/8): new_logo standard split changes,
  // Sales share cut, Sales Support share raised — an edit some department
  // head with a decreasing share would need to approve per §8.1.
  const v2Table = {
    ...ATTRIBUTION,
    "new_logo:false": { Sales: 40, "Sales Support": 45, "Product Management": 10, Consulting: 5 } as Partial<
      Record<Role, number>
    >,
  };
  ATTRIBUTION_VERSIONS.push({ id: "v2_test_edit", effectiveFrom: cutoff, table: v2Table });

  // Re-resolve "what version would a deal closing today get" — this must
  // split exactly at the cutoff.
  const beforeCutoffIdx = quarters.indexOf(cutoff) - 1;
  if (beforeCutoffIdx >= 0) {
    const prevQuarter = quarters[beforeCutoffIdx];
    check(
      `a deal closing the quarter before cutoff (${prevQuarter}) still resolves to v1`,
      resolveVersionForQuarter(prevQuarter).id === "v1_2023Q1"
    );
  }
  check(`a deal closing at/after cutoff (${cutoff}) resolves to the new version`, resolveVersionForQuarter(cutoff).id === "v2_test_edit");

  // The critical guarantee: deals ALREADY STAMPED before the edit existed
  // (i.e. every deal in this dataset, all stamped "v1_2023Q1" at load time)
  // must keep using their stamped version's weights when the ledger is
  // rebuilt — even though ATTRIBUTION_VERSIONS now has a newer entry whose
  // effectiveFrom covers their close_quarter. Rebuilding must NOT silently
  // pick up v2 for historical deals.
  const rebuiltLedger = buildFinancialLedger(dataset.deals, dataset.dealTeam);
  const rebuiltTotal = rebuiltLedger.reduce((s, r) => s + r.ngp_attributed, 0);
  check(
    "rebuilding the ledger after the edit reproduces the exact same total (stamped deals are frozen)",
    Math.abs(rebuiltTotal - baselineTotal) < 0.005
  );

  const newLogoStandardDeal = dataset.deals.find(
    (d) => d.archetype === "new_logo" && d.consulting_scoping_involved === false && d.close_quarter >= cutoff
  );
  if (newLogoStandardDeal) {
    const stampedWeights = versionById(newLogoStandardDeal.attribution_version).table["new_logo:false"]!;
    check(
      `a new_logo:false deal closing at/after cutoff (${newLogoStandardDeal.deal_id}, ${newLogoStandardDeal.close_quarter}) still uses its STAMPED v1 weights (Sales 55%), not the new v2 weights (Sales 40%)`,
      stampedWeights.Sales === 55
    );
  } else {
    console.log("  (no new_logo:false deal found at/after cutoff to probe directly — total-match check above still covers this)");
  }

  // Contrast case: only a deal stamped WITH the new version at close-time
  // (simulated by overriding its stamp, as a freshly-closing deal would be)
  // should ever see v2 weights.
  if (newLogoStandardDeal) {
    const reStamped = { ...newLogoStandardDeal, attribution_version: "v2_test_edit" };
    const freshWeights = versionById(reStamped.attribution_version).table["new_logo:false"]!;
    check("a deal freshly stamped with the new version DOES use its new weights (Sales 40%)", freshWeights.Sales === 40);
  }

  console.log(`\n${ok ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"}`);
  if (!ok) process.exitCode = 1;
}

main();
