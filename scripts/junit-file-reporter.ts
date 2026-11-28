import fs from 'node:fs';
import type { Reporter } from '@playwright/test/reporter';

// Playwright's JUnit reporter names each <testsuite> after its spec file (relative to testDir) but writes no
// file path. Flakeprint's "Propose fix" needs it, so after every reporter has finished (onExit runs after all
// onEnd calls) add file="tests/<spec>" to each suite. Flakeprint reads a suite's `file` for its test cases.
export default class JUnitFileReporter implements Reporter {
  constructor(private options: { outputFile: string; testDir: string }) {}
  printsToStdio() {
    return false;
  }
  async onExit() {
    const { outputFile, testDir } = this.options;
    if (!fs.existsSync(outputFile)) return;
    const xml = fs.readFileSync(outputFile, 'utf8');
    fs.writeFileSync(outputFile, xml.replace(/<testsuite name="([^"]*)"(?! file=)/g, `<testsuite name="$1" file="${testDir}/$1"`));
  }
}
