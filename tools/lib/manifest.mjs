// Manifest + template loading and rendering. Used by sync-licenses.mjs.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Closed set. A repo carries exactly one of these; `unresolved` is a declared
// pending decision, not a license, and never renders files.
export const LicenseKind = Object.freeze({
  Platform: "platform",
  Apache: "apache",
  Unresolved: "unresolved",
});

export const LICENSE_KINDS = Object.freeze(Object.values(LicenseKind));

// The `templates/<dir>` each license kind renders from. Single source: both
// expectedFiles() and the header-template assertions read this map, so a kind
// can never be looked up under two different directory names.
export const TEMPLATE_DIR = Object.freeze({
  [LicenseKind.Platform]: "platform",
  [LicenseKind.Apache]: "apache-2.0",
});

// Not a repo license kind: the license of the packages a biome author installs,
// named per package in a repo entry's `developer_packages`.
export const DEVELOPER_PACKAGE_TEMPLATE_DIR = "developer-package";

// The comment-syntax variants of the per-file license header. Not rendered into
// any repo by these tools today, but they carry {{ORG}} and are stamped into
// source files by hand, so they are held to the same rendering assertions.
export const HEADER_TEMPLATES = Object.freeze(["headers/hash.txt", "headers/doubleslash.txt"]);

// Closed set. Where a repository's public releases happen, and therefore where
// the authoritative first-public-release timestamp is read from. See
// CHANGE-DATES.md.
export const ReleaseChannelKind = Object.freeze({
  Npm: "npm",
  Oci: "oci",
  GitTag: "git_tag",
  None: "none",
});

export const RELEASE_CHANNEL_KINDS = Object.freeze(Object.values(ReleaseChannelKind));

export const MANIFEST_JSON = "repos.manifest.json";
export const CHANGE_DATES_DOC = "CHANGE-DATES.md";

export async function loadManifest(baseDir) {
  const manifest = JSON.parse(await readFile(join(baseDir, MANIFEST_JSON), "utf8"));
  if (!Array.isArray(manifest.repos) || manifest.repos.length === 0) {
    throw new Error(`${MANIFEST_JSON} declares no repos — refusing to report coverage over an empty fleet.`);
  }
  if (!Array.isArray(manifest.scan_roots) || manifest.scan_roots.length === 0) {
    throw new Error(`${MANIFEST_JSON} declares no scan_roots — coverage of the tree cannot be verified.`);
  }
  return manifest;
}

export async function loadTemplate(baseDir, licenseKind, filename) {
  return readFile(join(baseDir, "templates", licenseKind, filename), "utf8");
}

export function render(template, vars) {
  return template
    .replaceAll("{{ORG}}", vars.organization)
    .replaceAll("{{LICENSOR}}", vars.licensor)
    .replaceAll("{{YEAR}}", String(vars.year))
    .replaceAll("{{CONTACT}}", vars.contact)
    .replaceAll("{{REPO_NAME}}", vars.repoName);
}

export function varsForRepo(manifest, repo) {
  if (!manifest.licensor) {
    throw new Error(`${MANIFEST_JSON} declares no licensor`);
  }
  return {
    licensor: manifest.licensor,
    organization: manifest.organization,
    year: manifest.copyright_year,
    contact: manifest.contact,
    repoName: repo.name,
  };
}

// The LICENSE/NOTICE a repo must contain, keyed by filename, plus the LICENSE of
// each of its developer packages. Returns null only for `unresolved`, which
// callers must treat as a failure — never as a skip.
export async function expectedFiles(baseDir, repo, vars) {
  if (repo.license === LicenseKind.Unresolved) {
    return null;
  }

  const dir = TEMPLATE_DIR[repo.license];
  if (!dir) {
    throw new Error(
      `Unknown license kind '${repo.license}' for repo '${repo.name}' (expected one of ${LICENSE_KINDS.join(", ")})`,
    );
  }

  const licenseFile = repo.license === LicenseKind.Apache ? "LICENSE" : "LICENSE.tmpl";
  const files = {
    LICENSE: render(await loadTemplate(baseDir, dir, licenseFile), vars),
    NOTICE: render(await loadTemplate(baseDir, dir, "NOTICE.tmpl"), vars),
  };

  const packages = repo.developer_packages ?? [];
  if (packages.length > 0) {
    const license = render(await loadTemplate(baseDir, DEVELOPER_PACKAGE_TEMPLATE_DIR, "LICENSE.tmpl"), vars);
    for (const pkg of packages) {
      if (!pkg.name || !pkg.path) {
        throw new Error(`Invalid developer package in '${repo.name}': ${JSON.stringify(pkg)}`);
      }
      files[`${pkg.path}/LICENSE`] = license;
    }
  }
  return files;
}

// An unresolved repo has no license decision, so it has no LICENSE to check and
// no rights are reserved or granted on disk. Rendered as a failure, never a skip.
export function describeUnresolved(repo) {
  const u = repo.unresolved;
  if (!u || typeof u.question !== "string" || u.question.trim().length === 0) {
    return (
      `${repo.name}: license=unresolved but the entry carries no 'unresolved.question'. ` +
      `An unresolved license must state the decision it is waiting on.`
    );
  }
  const options = Array.isArray(u.options) ? u.options : [];
  const lines = [
    `${repo.name}: license is UNRESOLVED — no license decision exists for ${repo.path}.`,
    `    raised:   ${u.raised ?? "(not recorded)"}`,
    `    question: ${u.question}`,
  ];
  if (u.evidence) {
    lines.push(`    evidence: ${u.evidence}`);
  }
  for (const option of options) {
    lines.push(`    option:   ${option}`);
  }
  if (u.blocking) {
    lines.push(`    blocking: ${u.blocking}`);
  }
  return lines.join("\n");
}
