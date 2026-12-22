# Builds Claude Code's --settings JSON for the Builder from build-policy.json (phase 4a D16).
# A domain must be a plain host name ("registry.npmjs.org" or "*.example.com"); anything else,
# such as "*", stops the build. The orchestrator's tests run this filter on fixtures.
def host: type == "string" and test("^(\\*\\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$");
(.sandbox.allowedDomains // []) as $d
| if ($d | type) != "array" or ($d | all(host) | not)
  then error("build-policy.json: sandbox.allowedDomains must be a list of host names")
  else {
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      autoAllowBashIfSandboxed: false,
      filesystem: { allowWrite: ["~/.npm"] },
      credentials: { envVars: [{ name: "ANTHROPIC_API_KEY", mode: "deny" }] },
      network: { allowedDomains: $d }
    }
  }
  end
