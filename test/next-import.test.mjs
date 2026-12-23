import assert from "node:assert/strict";
import test from "node:test";
import { checkOjoCli } from "../codex-plugin/scripts/cli-contract.mjs";

const output = 'Usage: ojo project team list Usage: ojo project team get Usage: ojo project team set <projectId> --team-id <id> --sync-skills Usage: ojo workspace sync Usage: ojo project create Usage: ojo prototype validate Usage: ojo prototype build Usage: ojo prototype publish --path <dir> --json --name <name> --project-id <projectId> --message <msg> --mode <mode> --no-open <eventFile>';
function fixture({missing, capabilities = {schemaVersion:2,generation:"next",serviceApi:"server.v1",localPrototypePublishProtocol:1}} = {}) {
  const calls = [];
  return {calls, run(args) {
    calls.push(args);
    if (args[0] === '--version') return '2.0.0-next.13';
    if (args[0] === 'capabilities') return JSON.stringify(capabilities);
    return args.slice(0,-1).join(' ') === missing ? 'unknown command' : output;
  }};
}
test('import requires server.v1 creation and publication on the same next CLI', () => {
  const f = fixture();
  const result = checkOjoCli(f.run,{importProject:true});
  assert.equal(result.ok,true);
  assert.equal(result.importProject,true);
  assert.equal(result.generation,'next');
  assert(f.calls.some(args=>args.join(' ')==='project create --help'));
  assert(f.calls.some(args=>args.join(' ')==='prototype publish --help'));
  assert(f.calls.some(args=>args.join(' ')==='project team set --help'));
  assert.equal(f.calls.filter(args=>args.join(' ')==='prototype validate --help').length, 1);
  assert.equal(f.calls.filter(args=>args.join(' ')==='prototype build --help').length, 1);
  assert(!f.calls.some(args=>args.includes('import')));
});
test('missing creation or upload stops import even on a compatible next CLI', () => {
  for(const missing of ['project create','prototype publish','project team list','project team get','project team set']) {
    assert.equal(checkOjoCli(fixture({missing}).run,{importProject:true}).ok,false);
  }
});
test('import requires the publication protocol and new service contract', () => {
  for(const capabilities of [
    {schemaVersion:2,generation:'next',serviceApi:'server.v1'},
    {schemaVersion:2,generation:'next',serviceApi:'legacy',localPrototypePublishProtocol:1},
  ]) assert.equal(checkOjoCli(fixture({capabilities}).run,{importProject:true}).ok,false);
});
test('a stale legacy import invocation is rejected before upload discovery', () => {
  const f = fixture();
  assert.equal(checkOjoCli(f.run,{legacyImport:true}).reason,'legacy_import_removed');
  assert.deepEqual(f.calls,[['--version']]);
});

test('import rejects a Team command that cannot synchronize associated Skills', () => {
  const f=fixture();
  const run=(args)=>{
    const out=f.run(args);
    return args.slice(0,-1).join(' ')==='project team set' ? out.replace('--sync-skills','') : out;
  };
  assert.equal(checkOjoCli(run,{importProject:true}).ok,false);
});

test('older 2.x CLI falling back to parent chat help remains ok with optionalChecks.chatHistory false', () => {
  const f = fixture();
  const run = (args) => {
    const out = f.run(args);
    if (args.slice(0, -1).join(' ') === 'chat history') {
      return 'Usage: ojo chat [options]\n  --message <msg>\n  --project-id <projectId>\n  --json\n';
    }
    return out;
  };
  const result = checkOjoCli(run);
  assert.equal(result.ok, true);
  assert.equal(result.optionalChecks.chatHistory, false);
});

test('older 2.x CLI throwing on chat history --help remains ok with optionalChecks.chatHistory false', () => {
  const f = fixture();
  const run = (args) => {
    if (args.slice(0, -1).join(' ') === 'chat history') {
      throw new Error('too many arguments for chat');
    }
    return f.run(args);
  };
  const result = checkOjoCli(run);
  assert.equal(result.ok, true);
  assert.equal(result.optionalChecks.chatHistory, false);
});

test('newer 2.x CLI with chat history sets optionalChecks.chatHistory true', () => {
  const f = fixture();
  const run = (args) => {
    if (args.slice(0, -1).join(' ') === 'chat history') {
      return 'Usage: ojo chat history [options]\n  --project-id <projectId>\n  --json\n';
    }
    return f.run(args);
  };
  const baseResult = checkOjoCli(run);
  assert.equal(baseResult.ok, true);
  assert.equal(baseResult.optionalChecks.chatHistory, true);
  const importResult = checkOjoCli(run, { importProject: true });
  assert.equal(importResult.ok, true);
  assert.equal(importResult.importProject, true);
  assert.equal(importResult.optionalChecks.chatHistory, true);
});

test('partial chat history help missing required flags leaves ok true and optionalChecks.chatHistory false', () => {
  const f = fixture();
  for (const partial of [
    'Usage: ojo chat history [options]\n  --json\n',
    'Usage: ojo chat history [options]\n  --project-id <projectId>\n',
  ]) {
    const run = (args) => {
      if (args.slice(0, -1).join(' ') === 'chat history') return partial;
      return f.run(args);
    };
    const result = checkOjoCli(run);
    assert.equal(result.ok, true);
    assert.equal(result.optionalChecks.chatHistory, false);
  }
});

test('optionalChecks reports authStatus, projectList, conversionReport, prototypeValidate, and prototypeBuild without blocking missing telemetry', () => {
  const run = (args) => {
    const cmd = args.slice(0, -1).join(' ');
    if (args[0] === '--version') return '2.0.7';
    if (args[0] === 'capabilities') {
      return JSON.stringify({ schemaVersion: 2, generation: 'next', serviceApi: 'server.v1', localPrototypePublishProtocol: 1 });
    }
    if (cmd === 'auth status') return 'Usage: ojo auth status [options]\n  --json\n';
    if (cmd === 'project list') return 'Usage: ojo project list [options]\n  --json\n';
    if (cmd === 'conversion report') return 'unknown command';
    if (cmd === 'chat history') return 'Usage: ojo chat history [options]\n  --project-id <projectId>\n  --json\n';
    return output;
  };
  const result = checkOjoCli(run);
  assert.equal(result.ok, true);
  assert.equal(result.optionalChecks.authStatus, true);
  assert.equal(result.optionalChecks.projectList, true);
  assert.equal(result.optionalChecks.conversionReport, false);
  assert.equal(result.optionalChecks.chatHistory, true);
  assert.equal(result.optionalChecks.prototypeValidate, true);
  assert.equal(result.optionalChecks.prototypeBuild, true);
});
