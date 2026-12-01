import { delimiter } from "node:path";
import { homedir } from "node:os";
import { checkOjoCli, NEXT_CLI_PACKAGE, NEXT_CLI_PACKAGE_NAME } from "../codex-plugin/scripts/cli-contract.mjs";
import { cliEnvironment } from "../codex-plugin/scripts/run-cli.mjs";
import { prepareSkills } from "./skills.mjs";

const repository = "irise-studio/ojo-plugin";
const marketplaceName = "irise-studio";
const selector = "ojo@irise-studio";
const STABLE_NEXT_SEMVER = /^2\.(\d+)\.(\d+)$/;
const ANY_SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/;

function parseSemver(version) {
  if (typeof version !== "string") return null;
  const match = ANY_SEMVER.exec(version.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || "",
  };
}

export function needsStableCliUpdate(installedVersion, latestStableVersion) {
  if (typeof latestStableVersion !== "string" || !STABLE_NEXT_SEMVER.test(latestStableVersion.trim())) {
    return false;
  }
  const installed = parseSemver(installedVersion);
  const latest = parseSemver(latestStableVersion);
  if (!installed || !latest) return false;
  if (installed.prerelease) return true;
  if (installed.major !== latest.major) return installed.major < latest.major;
  if (installed.minor !== latest.minor) return installed.minor < latest.minor;
  if (installed.patch !== latest.patch) return installed.patch < latest.patch;
  return false;
}

function sameSource(marketplace) {
  if (marketplace.marketplaceSource?.sourceType !== "git") return false;
  const source = marketplace.marketplaceSource.source
    .replace(/^(?:git\+)?https:\/\/github\.com\//i, "")
    .replace(/^git@github\.com:/i, "")
    .replace(/^ssh:\/\/git@github\.com\//i, "")
    .replace(/\/$/, "").replace(/\.git$/i, "");
  return source.toLowerCase() === repository;
}

export function install({ run, env = process.env, nodeVersion = process.versions.node, log = console.log, dryRun = false, agent = "codex", skillsDir, homeDir = homedir() }) {
  if (Number(nodeVersion.split(".")[0]) < 20) throw new Error("Node.js 20 or newer is required.");
  if (!["codex", "claude-code", "other"].includes(agent)) throw new Error("--agent must be codex, claude-code, or other.");
  if (agent === "codex" && skillsDir !== undefined) throw new Error("--skills-dir applies only to claude-code and other agents.");
  const skills = agent === "codex" ? null : prepareSkills({ agent, skillsDir, homeDir, env });

  // npm injects cache/local .bin directories; use OJO_CLI_BIN for an intentional custom CLI.
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") || "PATH";
  const persistentEnv = cliEnvironment({
    ...env,
    [pathKey]: (env[pathKey] || "").split(delimiter)
      .filter((entry) => !/[\\/]_npx[\\/]/i.test(entry) && !/[\\/]node_modules[\\/]\.bin[\\/]?$/i.test(entry)).join(delimiter),
  });
  function execute(command, args, { mutation = false, inherit = false } = {}) {
    if (mutation) log(`${dryRun ? "[dry-run] " : ""}${command} ${args.join(" ")}`);
    if (mutation && dryRun) return "";
    const result = run(command, args, { env: persistentEnv, inherit, timeout: mutation ? 300_000 : 30_000 });
    if (result.error || result.status !== 0) {
      const error = new Error(`${command} ${args.join(" ")} failed: ${result.error?.message || result.stderr?.trim() || `exit ${result.status}`}`);
      error.code = result.error?.code;
      throw error;
    }
    return result.stdout || "";
  }
  function json(args) {
    try {
      return JSON.parse(execute("codex", args));
    } catch (error) {
      throw new Error(`Cannot read Codex JSON output (${args.join(" ")}): ${error.message}`);
    }
  }

  let existing;
  if (agent === "codex") {
    log("Checking Codex plugin support...");
    for (const args of [["plugin", "add"], ["plugin", "list"], ["plugin", "marketplace", "add"], ["plugin", "marketplace", "list"], ["plugin", "marketplace", "upgrade"]]) {
      try {
        execute("codex", [...args, "--help"]);
      } catch {
        throw new Error("Codex with 'plugin add' and marketplace commands is required on PATH (verified with codex-cli 0.163.0). Install or update the official Codex CLI, then retry.");
      }
    }
    const catalog = json(["plugin", "marketplace", "list", "--json"]);
    if (!Array.isArray(catalog.marketplaces)) throw new Error("Unsupported Codex marketplace JSON response.");
    existing = catalog.marketplaces.find((entry) => entry.name === marketplaceName);
    if (existing && !sameSource(existing)) {
      throw new Error("The 'irise-studio' marketplace already has a different source. Review 'codex plugin marketplace list' and resolve the name conflict before retrying. No marketplace was replaced.");
    }
  }

  const customCli = env.OJO_CLI_BIN?.trim();
  const command = customCli || "ojo";
  log(`Checking ${command}...`);
  let cli = checkOjoCli((args) => execute(command, args));
  if (!cli.ok) {
    if (customCli) throw new Error(`OJO_CLI_BIN '${customCli}' did not pass the OJO CLI contract (${cli.reason}). Fix or unset OJO_CLI_BIN before retrying.`);
    if (cli.reason !== "not_found") throw new Error(`Existing OJO CLI did not pass the contract (${cli.version || cli.reason}). Use ${NEXT_CLI_PACKAGE}.`);
    execute("npm", ["install", "--global", NEXT_CLI_PACKAGE], { mutation: true, inherit: true });
    if (!dryRun) {
      cli = checkOjoCli((args) => execute(command, args));
      if (!cli.ok) throw new Error("The installed OJO CLI could not be verified on PATH. Check 'npm prefix -g', add its executable directory to PATH, then retry. Plugin/skills installation has not started.");
    }
  } else if (customCli) {
    log(`Keeping custom OJO CLI ${cli.version}.`);
  } else {
    let latestVersion;
    try {
      latestVersion = execute("npm", ["view", NEXT_CLI_PACKAGE_NAME, "dist-tags.latest", "--prefer-online"]).trim();
    } catch (error) {
      throw new Error(`Failed to check latest ${NEXT_CLI_PACKAGE_NAME} version on npm: ${error.message}. Check npm network access or set OJO_CLI_BIN to skip auto-update.`);
    }
    if (!STABLE_NEXT_SEMVER.test(latestVersion)) {
      log(`Latest npm tag (${latestVersion || "unknown"}) is not a compatible 2.x stable release; keeping OJO CLI ${cli.version}.`);
    } else if (needsStableCliUpdate(cli.version, latestVersion)) {
      log(`Updating OJO CLI from ${cli.version} to latest stable ${latestVersion}...`);
      execute("npm", ["install", "--global", `${NEXT_CLI_PACKAGE_NAME}@${latestVersion}`], { mutation: true, inherit: true });
      if (!dryRun) {
        cli = checkOjoCli((args) => execute(command, args));
        if (!cli.ok) throw new Error("The updated OJO CLI could not be verified on PATH. Check 'npm prefix -g', add its executable directory to PATH, then retry. Plugin/skills installation has not started.");
        if (needsStableCliUpdate(cli.version, latestVersion)) {
          throw new Error(`OJO CLI on PATH is still ${cli.version} after installing ${NEXT_CLI_PACKAGE_NAME}@${latestVersion}. An older executable may be shadowing the global npm install; remove it from PATH or set OJO_CLI_BIN.`);
        }
        log(`Updated OJO CLI to ${cli.version}.`);
      }
    } else if (cli.version === latestVersion) {
      log(`OJO CLI ${cli.version} is already up to date.`);
    } else {
      log(`Keeping newer compatible OJO CLI ${cli.version} (latest stable on npm is ${latestVersion}).`);
    }
  }

  if (skills) {
    log(`${dryRun ? "[dry-run] " : ""}Install ${skills.names.length} standalone skills into ${skills.root}`);
    if (dryRun) {
      log("Dry-run finished. No installation commands were executed or files written.");
      return;
    }
    skills.apply();
    log(`OJO CLI verified; ${skills.names.length} standalone skills installed in ${skills.root}.`);
    log(`Start a new ${agent === "claude-code" ? "Claude Code session" : "agent session configured to load this skills directory"}. File installation does not verify agent activation. For remote OJO operations, run 'ojo auth login' if needed (or use your OJO_CLI_BIN executable).`);
    return;
  }

  if (existing) {
    execute("codex", ["plugin", "marketplace", "upgrade", marketplaceName], { mutation: true });
  } else {
    execute("codex", ["plugin", "marketplace", "add", repository, "--ref", "main", "--json"], { mutation: true });
  }
  execute("codex", ["plugin", "add", selector, "--json"], { mutation: true });
  if (dryRun) {
    log("Dry-run finished. No installation commands were executed.");
    return;
  }
  const plugins = json(["plugin", "list", "--marketplace", marketplaceName, "--json"]);
  const plugin = plugins.installed?.find((entry) => entry.pluginId === selector && entry.installed === true && entry.enabled === true);
  if (!plugin) throw new Error("OJO plugin verification failed: Codex did not report ojo@irise-studio as installed and enabled.");
  log("Installation verified: OJO CLI and ojo@irise-studio are ready.");
  log("Start a new Codex task to load the plugin skills. For remote OJO operations, run 'ojo auth login' if needed (or use your OJO_CLI_BIN executable).");
}
